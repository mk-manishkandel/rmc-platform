from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .files import validate_upload
from .models import Submission, SubmissionAuthor, SubmissionFile
from .serializers import (
    AuthorSerializer,
    FileSerializer,
    SubmissionListSerializer,
    SubmissionSerializer,
    upload_round,
)


def _problems(exc: services.WorkflowError):
    arg = exc.args[0] if exc.args else ""
    if isinstance(arg, list):
        return {"problems": [{"field": p.field, "message": p.message} for p in arg]}
    return {"detail": str(arg)}


class MySubmissionsMixin:
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            Submission.objects.filter(submitter=self.request.user)
            .select_related("venue", "edition", "article_type")
            .prefetch_related("authors", "keywords")
        )

    def get_submission(self, pk) -> Submission:
        return get_object_or_404(self.get_queryset(), pk=pk)

    def require_editable(self, sub: Submission):
        if not sub.is_author_editable:
            raise PermissionDenied("This submission can no longer be changed.")


class SubmissionListView(MySubmissionsMixin, generics.ListCreateAPIView):
    pagination_class = None

    def get_serializer_class(self):
        return SubmissionSerializer if self.request.method == "POST" else SubmissionListSerializer

    def create(self, request, *args, **kwargs):
        """Start a draft, or hand back an untouched one for the same call.

        Authors often click "Start submission", leave, and start again; reusing the
        empty draft stops abandoned copies from piling up.
        """
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        edition = ser.validated_data.get("edition")
        empty = (
            self.get_queryset()
            .filter(
                status=Submission.Status.DRAFT,
                venue=ser.validated_data["venue"],
                edition=edition,
                title="",
                abstract="",
                files__isnull=True,
            )
            .order_by("-updated_at")
            .first()
        )
        if empty:
            return Response(SubmissionSerializer(empty).data, status=status.HTTP_200_OK)
        ser.save()
        return Response(ser.data, status=status.HTTP_201_CREATED)


class SubmissionDetailView(MySubmissionsMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = SubmissionSerializer

    def perform_update(self, serializer):
        self.require_editable(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        if instance.status != Submission.Status.DRAFT:
            raise PermissionDenied("Only drafts can be deleted. Withdraw the submission instead.")
        for f in instance.files.all():
            f.file.delete(save=False)
        instance.delete()


class AuthorsView(MySubmissionsMixin, APIView):
    """Replace the whole author list (order = list order)."""

    def put(self, request, pk):
        sub = self.get_submission(pk)
        self.require_editable(sub)
        if sub.status != Submission.Status.DRAFT and sub.status != Submission.Status.RETURNED:
            raise PermissionDenied("Authors can only be changed before review.")
        ser = AuthorSerializer(data=request.data, many=True)
        ser.is_valid(raise_exception=True)
        rows = ser.validated_data
        if not rows:
            raise ValidationError({"authors": "Add at least one author."})
        if sum(1 for r in rows if r.get("is_corresponding")) != 1:
            raise ValidationError({"authors": "Mark exactly one corresponding author."})
        emails = [r["email"].lower() for r in rows]
        if len(set(emails)) != len(emails):
            raise ValidationError({"authors": "Each author needs a different email address."})
        with transaction.atomic():
            sub.authors.all().delete()
            for i, r in enumerate(rows):
                user = request.user if r["email"].lower() == request.user.email.lower() else None
                SubmissionAuthor.objects.create(submission=sub, order=i, user=user, **r)
        return Response(AuthorSerializer(sub.authors.all(), many=True).data)


class FilesView(MySubmissionsMixin, APIView):
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        sub = self.get_submission(pk)
        self.require_editable(sub)
        upload = request.FILES.get("file")
        kind = request.data.get("kind", "")
        if kind not in SubmissionFile.Kind.values:
            raise ValidationError({"kind": "Choose what this file is."})
        if not upload:
            raise ValidationError({"file": "Choose a file to upload."})
        try:
            sha, mime = validate_upload(upload, kind)
        except DjangoValidationError as e:
            raise ValidationError({"file": e.messages}) from e
        rnd = upload_round(sub)
        single = kind != SubmissionFile.Kind.SUPPLEMENTARY
        with transaction.atomic():
            if single:  # one file per kind and round: replace the previous one
                for old in sub.files.filter(kind=kind, round=rnd):
                    old.file.delete(save=False)
                    old.delete()
            f = SubmissionFile(
                submission=sub,
                round=rnd,
                kind=kind,
                original_name=upload.name[:255],
                size_bytes=upload.size,
                sha256=sha,
                mime_type=mime,
                uploaded_by=request.user,
            )
            f.file.save(upload.name, upload, save=False)
            f.save()
        return Response(FileSerializer(f).data, status=status.HTTP_201_CREATED)


class FileDetailView(MySubmissionsMixin, APIView):
    def delete(self, request, pk, file_id):
        sub = self.get_submission(pk)
        self.require_editable(sub)
        f = get_object_or_404(sub.files, pk=file_id, round=upload_round(sub))
        f.file.delete(save=False)
        f.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class FileDownloadView(APIView):
    """Files are private: the submitter (or staff) downloads them through this view."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk, file_id):
        f = get_object_or_404(
            SubmissionFile.objects.select_related("submission"), pk=file_id, submission_id=pk
        )
        is_owner = f.submission.submitter_id == request.user.pk and f.visible_to_authors
        if not (is_owner or request.user.is_staff):
            raise Http404
        try:
            handle = f.file.open("rb")
        except FileNotFoundError as e:
            raise Http404 from e
        resp = FileResponse(handle, as_attachment=True, filename=f.original_name)
        resp["Content-Type"] = f.mime_type or "application/octet-stream"
        resp["X-Content-Type-Options"] = "nosniff"
        resp["Cache-Control"] = "private, no-store"
        return resp


class CheckView(MySubmissionsMixin, APIView):
    def get(self, request, pk):
        sub = self.get_submission(pk)
        if sub.status == Submission.Status.REVISION_REQUESTED:
            problems = services.check_revision_ready(sub)
        else:
            problems = services.check_ready(sub)
        return Response(
            {
                "ready": not problems,
                "problems": [{"field": p.field, "message": p.message} for p in problems],
            }
        )


class SubmitView(MySubmissionsMixin, APIView):
    def post(self, request, pk):
        sub = self.get_submission(pk)
        try:
            sub = services.submit(sub, request.user)
        except services.WorkflowError as e:
            return Response(_problems(e), status=status.HTTP_400_BAD_REQUEST)
        return Response(SubmissionSerializer(self.get_submission(sub.pk)).data)


class WithdrawView(MySubmissionsMixin, APIView):
    def post(self, request, pk):
        sub = self.get_submission(pk)
        reason = (request.data.get("reason") or "").strip()
        if len(reason) < 5:
            raise ValidationError({"reason": "Please give a short reason."})
        try:
            sub = services.withdraw(sub, request.user, reason)
        except services.WorkflowError as e:
            return Response(_problems(e), status=status.HTTP_400_BAD_REQUEST)
        return Response(SubmissionSerializer(self.get_submission(sub.pk)).data)


class MessageView(MySubmissionsMixin, APIView):
    def post(self, request, pk):
        sub = self.get_submission(pk)
        message = (request.data.get("message") or "").strip()
        if len(message) < 10:
            raise ValidationError({"message": "Please describe what you need changed."})
        if len(message) > services.AUTHOR_MESSAGE_MAX:
            raise ValidationError(
                {"message": f"Keep it under {services.AUTHOR_MESSAGE_MAX} characters."}
            )
        try:
            sub = services.author_message(sub, request.user, message)
        except services.WorkflowError as e:
            return Response(_problems(e), status=status.HTTP_400_BAD_REQUEST)
        return Response(SubmissionSerializer(self.get_submission(sub.pk)).data)
