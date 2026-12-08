"""Participants' side of registration: register, edit the abstract, pay, upload the paper."""

import re
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.http import FileResponse, Http404, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.phone import normalize_phone
from apps.core.countries import COUNTRIES
from apps.submissions.files import _content_matches

from . import calendar
from . import registrations as flow
from .models import Conference, FeeCategory, PaymentMethod, Registration, lines

S = Registration.Status
EDITABLE = {S.REVIEW, S.REVISION}
# Who attends (and so the total) can change until the receipt is sent.
ATTENDANCE_STATUSES = {S.REVIEW, S.REVISION, S.PAYMENT_DUE}
PAPER_STATUSES = {S.PAYMENT_DUE, S.PAYMENT_REVIEW, S.CONFIRMED}


def word_count(text: str) -> int:
    return len(re.findall(r"\S+", text or ""))


def visible_conference(request, slug) -> Conference:
    qs = Conference.objects.all()
    if not request.user.is_staff:  # staff can try registration on a draft
        qs = qs.filter(status=Conference.Status.PUBLISHED)
    return get_object_or_404(qs, slug=slug)


def method_data(m: PaymentMethod) -> dict:
    return {
        "id": m.pk,
        "name": m.name,
        "qr": Path(m.qr.name).name if m.qr else "",
        "details": lines(m.account_details),
        "instructions": m.instructions,
    }


def fee_data(f: FeeCategory) -> dict:
    return {
        "id": f.pk,
        "name": f.name,
        "description": f.description,
        "amount": str(f.amount),
        "currency": f.currency,
        "price": f.price,
        "presentsPaper": f.presents_paper,
        # Paper registrations: the fee is charged for each attending author.
        "perPerson": f.presents_paper,
    }


def deadline_passed(c: Conference) -> bool:
    return bool(c.abstract_deadline and timezone.localdate() > c.abstract_deadline)


class RegistrationInfoView(APIView):
    """What the registration form needs, and the user's registration if any."""

    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        c = visible_conference(request, slug)
        mine = None
        if request.user.is_authenticated:
            mine = (
                c.registrations.filter(user=request.user)
                .exclude(status=S.WITHDRAWN)
                .values_list("pk", flat=True)
                .first()
            )
        return Response(
            {
                "slug": c.slug,
                "short": c.short,
                "name": c.name,
                "dates": c.dates,
                "open": c.registration_open,
                "note": c.registration_note,
                "abstractDeadline": c.abstract_deadline,
                "abstractClosed": deadline_passed(c),
                "abstractWords": c.abstract_words,
                "fullPaper": c.full_paper,
                "topics": lines(c.topics),
                "fees": [fee_data(f) for f in c.fees.filter(is_active=True)],
                "mine": mine,
            }
        )


class AuthorInput(serializers.Serializer):
    name = serializers.CharField(max_length=150, allow_blank=True)
    affiliation = serializers.CharField(max_length=255, allow_blank=True)
    email = serializers.CharField(max_length=254, allow_blank=True)
    phone = serializers.CharField(max_length=40, required=False, allow_blank=True)
    presenter = serializers.BooleanField(required=False, default=False)
    attending = serializers.BooleanField(required=False, default=False)


class RegistrationInput(serializers.Serializer):
    category = serializers.IntegerField()
    phone = serializers.CharField(max_length=40)
    affiliation = serializers.CharField(max_length=255)
    designation = serializers.CharField(max_length=150, required=False, allow_blank=True)
    country = serializers.CharField(max_length=2)
    mode = serializers.ChoiceField(choices=Registration.Mode.choices)
    track = serializers.CharField(max_length=200, required=False, allow_blank=True)
    title = serializers.CharField(max_length=500, required=False, allow_blank=True)
    authorList = AuthorInput(many=True, required=False)  # noqa: N815 (the frontend's name)
    keywords = serializers.CharField(max_length=300, required=False, allow_blank=True)
    abstract = serializers.CharField(required=False, allow_blank=True)

    def validate_phone(self, v):
        try:
            return normalize_phone(v)
        except DjangoValidationError as e:
            raise serializers.ValidationError(e.messages) from e

    def validate_country(self, v):
        v = v.upper()
        if v not in COUNTRIES:
            raise serializers.ValidationError("Choose a country.")
        return v


PAPER_FIELDS = ["track", "title", "keywords", "abstract"]
MAX_AUTHORS = 15
PERSON_FIELDS = ["phone", "affiliation", "designation", "country", "mode"]


def clean_authors(people: list[dict]) -> list[dict]:
    """Check the author list; return it tidy. Exactly one author presents."""
    people = [{k: (v.strip() if isinstance(v, str) else v) for k, v in p.items()} for p in people]
    people = [p for p in people if any(p.get(k) for k in ("name", "affiliation", "email", "phone"))]
    if not people:
        raise ValidationError({"authorList": ["Add the authors of the paper."]})
    if len(people) > MAX_AUTHORS:
        raise ValidationError({"authorList": [f"At most {MAX_AUTHORS} authors."]})
    if sum(bool(p.get("presenter")) for p in people) != 1:
        raise ValidationError({"authorList": ["Mark one author as the presenter."]})
    email = serializers.EmailField()
    problems = []
    for i, p in enumerate(people, 1):
        need = [("name", "name"), ("affiliation", "institution"), ("email", "email")]
        if p.get("presenter"):
            need.append(("phone", "phone"))
        missing = [label for key, label in need if not p.get(key)]
        if missing:
            problems.append(f"Author {i}: enter the {', '.join(missing)}.")
            continue
        try:
            email.run_validation(p["email"])
        except serializers.ValidationError:
            problems.append(f"Author {i}: the email address is not valid.")
        if p.get("phone"):
            try:
                p["phone"] = normalize_phone(p["phone"])
            except DjangoValidationError as e:
                problems.append(f"Author {i}: {e.messages[0]}")
    if problems:
        raise ValidationError({"authorList": problems})
    return [
        {
            "name": p["name"],
            "affiliation": p["affiliation"],
            "email": p["email"].lower(),
            "phone": p.get("phone", ""),
            "presenter": bool(p.get("presenter")),
            "attending": bool(p.get("presenter") or p.get("attending")),
        }
        for p in people
    ]


def check_paper(data: dict, c: Conference) -> list[dict]:
    """Validate the paper fields; return the cleaned author list."""
    errors = {}
    for f, label in [("title", "the title"), ("abstract", "the abstract")]:
        if not (data.get(f) or "").strip():
            errors[f] = [f"Enter {label}."]
    n = word_count(data.get("abstract", ""))
    if n > c.abstract_words:
        errors["abstract"] = [f"The abstract has {n} words; the limit is {c.abstract_words}."]
    people = []
    try:
        people = clean_authors(data.get("authorList") or [])
    except ValidationError as e:
        errors |= e.detail
    if errors:
        raise ValidationError(errors)
    return people


def file_url(reg: Registration, kind: str) -> str:
    return f"/api/v1/registrations/{reg.pk}/files/{kind}"


def registration_data(reg: Registration) -> dict:
    c, cat = reg.conference, reg.category
    methods = [method_data(m) for m in cat.payment_methods.filter(is_active=True, staff_only=False)]
    return {
        "id": reg.pk,
        "reference": reg.reference,
        "status": reg.status,
        "statusLabel": reg.get_status_display(),
        "createdAt": reg.created_at,
        "conference": {
            "slug": c.slug,
            "short": c.short,
            "name": c.name,
            "dates": c.dates,
            "fullPaper": c.full_paper,
            "abstractWords": c.abstract_words,
            "topics": lines(c.topics),
        },
        "category": fee_data(cat),
        "price": reg.price,
        "priceDetail": reg.price_detail,
        "amount": str(reg.amount),
        "feeEach": str(reg.fee_each),
        "priceEach": reg.money(reg.fee_each) if reg.fee_each else "Free",
        "attendees": reg.attendees,
        "currency": reg.currency,
        "presentsPaper": cat.presents_paper,
        **{f: getattr(reg, f) for f in PERSON_FIELDS + PAPER_FIELDS},
        "presenter": reg.presenter,
        "authors": reg.authors,
        "authorList": reg.author_list,
        "paperId": reg.paper_id,
        "session": (
            {
                "number": reg.session.number,
                "title": reg.session.title,
                "when": reg.session.when,
                "room": reg.session.room,
                "online": reg.session.online,
            }
            if reg.session
            else None
        ),
        "note": reg.note,
        "methods": methods,
        "payment": {
            "method": reg.payment_method.name if reg.payment_method else "",
            "transactionId": reg.transaction_id,
            "receipt": reg.receipt_name,
            "receiptUrl": file_url(reg, "receipt") if reg.receipt else "",
            "paidAt": reg.paid_at,
            "confirmedAt": reg.confirmed_at,
        },
        "fullPaper": {
            "name": reg.full_paper_name,
            "url": file_url(reg, "paper") if reg.full_paper else "",
        },
        "calendar": calendar.links(reg) if reg.status == S.CONFIRMED else None,
        "canEdit": reg.status in EDITABLE,
        "canChangeAttendance": reg.presents and reg.status in ATTENDANCE_STATUSES,
        "canPay": reg.status == S.PAYMENT_DUE and bool(methods),
        "canUploadPaper": c.full_paper and reg.presents and reg.status in PAPER_STATUSES,
        "canWithdraw": reg.status not in {S.WITHDRAWN, S.REJECTED, S.CONFIRMED},
    }


class MyRegistrations(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, slug=None):
        regs = Registration.objects.filter(user=request.user).select_related(
            "conference", "category"
        )
        return Response(
            [
                {
                    "id": r.pk,
                    "reference": r.reference,
                    "status": r.status,
                    "statusLabel": r.get_status_display(),
                    "conference": r.conference.short,
                    "conferenceSlug": r.conference.slug,
                    "active": r.status != S.WITHDRAWN,
                    "category": r.category.name,
                    "title": r.title,
                    "createdAt": r.created_at,
                }
                for r in regs
            ]
        )

    def post(self, request, slug):
        c = visible_conference(request, slug)
        if not c.registration_open:
            raise PermissionDenied("Registration for this conference is not open.")
        if c.registrations.filter(user=request.user).exclude(status=S.WITHDRAWN).exists():
            raise ValidationError({"detail": "You have already registered for this conference."})
        ser = RegistrationInput(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        cat = c.fees.filter(pk=data["category"], is_active=True).first()
        if not cat:
            raise ValidationError({"category": ["Choose a registration category."]})
        if cat.presents_paper:
            if deadline_passed(c):
                raise ValidationError({"detail": "The deadline for abstracts has passed."})
            people = check_paper(data, c)
        reg = Registration(conference=c, user=request.user, category=cat)
        for f in PERSON_FIELDS + (PAPER_FIELDS if cat.presents_paper else []):
            setattr(reg, f, (data.get(f) or "").strip() if f != "mode" else data[f])
        if cat.presents_paper:
            reg.set_authors(people)
        flow.create(reg)
        return Response(registration_data(reg), status=status.HTTP_201_CREATED)


class MyRegistrationMixin:
    permission_classes = [permissions.IsAuthenticated]

    def get_reg(self, request, pk) -> Registration:
        return get_object_or_404(
            Registration.objects.select_related(
                "conference", "category", "payment_method", "session"
            ),
            pk=pk,
            user=request.user,
        )


class RegistrationDetail(MyRegistrationMixin, APIView):
    def get(self, request, pk):
        return Response(registration_data(self.get_reg(request, pk)))

    def patch(self, request, pk):
        """Edit details and abstract while under review; a revised abstract goes back to review."""
        reg = self.get_reg(request, pk)
        if reg.status not in EDITABLE:
            raise PermissionDenied("This registration can no longer be changed.")
        ser = RegistrationInput(data={"category": reg.category_id, **request.data}, partial=True)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        fields = PERSON_FIELDS + (PAPER_FIELDS if reg.presents else [])
        for f in fields:
            if f in data:
                setattr(reg, f, data[f].strip() if isinstance(data[f], str) else data[f])
        if reg.presents:
            current = {f: getattr(reg, f) for f in PAPER_FIELDS}
            current["authorList"] = data.get("authorList", reg.author_list)
            reg.set_authors(check_paper(current, reg.conference))
        resubmitted = reg.status == S.REVISION
        if resubmitted:
            reg.status = S.REVIEW
        reg.save()
        if resubmitted:
            flow.notify_committee(reg, "Revised abstract")
        return Response(registration_data(reg))


class AttendanceView(MyRegistrationMixin, APIView):
    """Tick which authors attend; the total follows. Until the receipt is sent."""

    def post(self, request, pk):
        reg = self.get_reg(request, pk)
        if not reg.presents or reg.status not in ATTENDANCE_STATUSES:
            raise PermissionDenied("Attendance can no longer be changed.")
        attending = request.data.get("attending")
        if not isinstance(attending, list) or len(attending) != len(reg.author_list):
            raise ValidationError({"attending": ["Say for each author whether they attend."]})
        people = [
            {**a, "attending": bool(a.get("presenter") or flag)}
            for a, flag in zip(reg.author_list, attending, strict=True)
        ]
        reg.set_authors(people)
        reg.save()
        return Response(registration_data(reg))


RECEIPT_EXTS = {".pdf", ".png", ".jpg", ".jpeg"}
PAPER_EXTS = {".pdf", ".doc", ".docx"}
MIME = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


def check_file(upload, exts: set[str], limit_mb: int) -> None:
    if not upload:
        raise ValidationError({"file": ["Choose a file to upload."]})
    ext = Path(upload.name or "").suffix.lower()
    if ext not in exts:
        nice = ", ".join(sorted(e.lstrip(".").upper() for e in exts))
        raise ValidationError({"file": [f"This file type is not accepted. Use: {nice}."]})
    if upload.size > limit_mb * 1024 * 1024:
        raise ValidationError({"file": [f"The file is larger than {limit_mb} MB."]})
    upload.seek(0)
    head = upload.read(2048)
    upload.seek(0)
    if not upload.size or not _content_matches(ext, head):
        raise ValidationError({"file": ["The file is empty or does not match its type."]})


class PaymentView(MyRegistrationMixin, APIView):
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        reg = self.get_reg(request, pk)
        if reg.status != S.PAYMENT_DUE:
            raise PermissionDenied("Payment is not due for this registration.")
        method = reg.category.payment_methods.filter(
            is_active=True, staff_only=False, pk=request.data.get("method") or 0
        ).first()
        if not method:
            raise ValidationError({"method": ["Choose how you paid."]})
        txn = (request.data.get("transaction_id") or "").strip()[:100]
        if not txn:
            raise ValidationError(
                {"transaction_id": ["Enter the transaction ID from your receipt."]}
            )
        upload = request.FILES.get("file")
        check_file(upload, RECEIPT_EXTS, 10)
        with transaction.atomic():
            if reg.receipt:
                reg.receipt.delete(save=False)
            reg.receipt.save(upload.name, upload, save=False)
            reg.receipt_name = Path(upload.name).name[:255]
            reg.payment_method = method
            reg.transaction_id = txn
            reg.paid_at = timezone.now()
            reg.status = S.PAYMENT_REVIEW
            reg.save()
            transaction.on_commit(lambda: flow.notify_committee(reg, "Payment receipt"))
        return Response(registration_data(reg))


class PaperView(MyRegistrationMixin, APIView):
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, pk):
        reg = self.get_reg(request, pk)
        if not (reg.conference.full_paper and reg.presents and reg.status in PAPER_STATUSES):
            raise PermissionDenied("Full papers are not being collected for this registration.")
        upload = request.FILES.get("file")
        check_file(upload, PAPER_EXTS, settings.SUBMISSION_MAX_UPLOAD_MB)
        if reg.full_paper:
            reg.full_paper.delete(save=False)
        reg.full_paper.save(upload.name, upload, save=False)
        reg.full_paper_name = Path(upload.name).name[:255]
        reg.save()
        flow.notify_committee(reg, "Full paper")
        return Response(registration_data(reg))


class WithdrawView(MyRegistrationMixin, APIView):
    parser_classes = [JSONParser]

    def post(self, request, pk):
        reg = self.get_reg(request, pk)
        if reg.status in {S.WITHDRAWN, S.REJECTED, S.CONFIRMED}:
            raise PermissionDenied("This registration cannot be withdrawn here. Contact us.")
        flow.set_status(reg, S.WITHDRAWN)
        flow.notify_committee(reg, "Withdrawn")
        return Response(registration_data(reg))


class CalendarView(MyRegistrationMixin, APIView):
    """The conference as a calendar event (.ics), once the registration is confirmed."""

    def get(self, request, pk):
        reg = self.get_reg(request, pk)
        if reg.status != S.CONFIRMED:
            raise Http404
        resp = HttpResponse(calendar.ics(reg), content_type="text/calendar; charset=utf-8")
        resp["Content-Disposition"] = f'attachment; filename="{reg.conference.slug}.ics"'
        resp["Cache-Control"] = "private, no-store"
        return resp


class FileView(APIView):
    """Receipts and papers are private: the participant or staff open them here."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk, kind):
        reg = get_object_or_404(Registration, pk=pk)
        if reg.user_id != request.user.pk and not request.user.is_staff:
            raise Http404
        field, name = {
            "receipt": (reg.receipt, reg.receipt_name),
            "paper": (reg.full_paper, reg.full_paper_name),
        }.get(kind, (None, ""))
        if not field:
            raise Http404
        try:
            handle = field.open("rb")
        except FileNotFoundError as e:
            raise Http404 from e
        ext = Path(field.name).suffix.lower()
        inline = ext in {".pdf", ".png", ".jpg", ".jpeg"}
        resp = FileResponse(
            handle, as_attachment=not inline, filename=name or Path(field.name).name
        )
        resp["Content-Type"] = MIME.get(ext, "application/octet-stream")
        resp["X-Content-Type-Options"] = "nosniff"
        if ext != ".pdf":  # the header would break the browser's PDF viewer
            resp["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'"
        resp["Cache-Control"] = "private, no-store"
        return resp
