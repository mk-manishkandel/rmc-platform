from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from rest_framework import generics, permissions, serializers
from rest_framework.response import Response

from . import services
from .models import Publication

PUBLIC_FIELDS = [
    "id",
    "kind",
    "kind_label",
    "title",
    "authors",
    "venue",
    "year",
    "volume",
    "issue",
    "pages",
    "doi",
    "url",
    "link",
    "indexed_in",
    "abstract",
    "keywords",
    "role",
    "role_label",
    "programme",
]
EDITABLE = [
    "kind",
    "title",
    "authors",
    "venue",
    "year",
    "volume",
    "issue",
    "pages",
    "doi",
    "url",
    "indexed_in",
    "abstract",
    "keywords",
    "role",
    "programme",
    "student_id",
    "student_email",
    "semester",
]


class PublicationSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    role_label = serializers.CharField(source="get_role_display", read_only=True)
    link = serializers.CharField(read_only=True)

    class Meta:
        model = Publication
        fields = PUBLIC_FIELDS
        read_only_fields = PUBLIC_FIELDS


class MyPublicationSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    role_label = serializers.CharField(source="get_role_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    link = serializers.CharField(read_only=True)

    class Meta:
        model = Publication
        fields = PUBLIC_FIELDS + [
            "student_id",
            "student_email",
            "semester",
            "status",
            "status_label",
            "admin_note",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            f
            for f in PUBLIC_FIELDS + ["status", "admin_note", "created_at", "updated_at"]
            if f not in EDITABLE
        ]

    def validate(self, attrs):
        current = {f: getattr(self.instance, f) for f in EDITABLE} if self.instance else {}
        trial = Publication(**{**current, **attrs})
        try:
            trial.clean()
        except DjangoValidationError as e:
            raise serializers.ValidationError(
                e.message_dict if hasattr(e, "error_dict") else {"doi": e.messages}
            ) from e
        attrs["doi"] = trial.doi
        for key in ("student_id", "student_email", "semester"):
            attrs[key] = getattr(trial, key)
        for key in ("title", "authors", "venue"):
            if key in attrs:
                attrs[key] = " ".join(attrs[key].split())
        return attrs


class PublicationList(generics.ListAPIView):
    """Approved publications, newest first. Filters: q, year, kind, role."""

    serializer_class = PublicationSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        qs = Publication.objects.filter(status=Publication.Status.APPROVED)
        p = self.request.query_params
        if q := p.get("q", "").strip():
            qs = qs.filter(
                Q(title__icontains=q)
                | Q(authors__icontains=q)
                | Q(venue__icontains=q)
                | Q(keywords__icontains=q)
            )
        if (year := p.get("year", "")).isdigit():
            qs = qs.filter(year=int(year))
        if (kind := p.get("kind")) in Publication.Kind.values:
            qs = qs.filter(kind=kind)
        if (role := p.get("role")) in Publication.Role.values:
            qs = qs.filter(role=role)
        return qs

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        approved = Publication.objects.filter(status=Publication.Status.APPROVED)
        response.data["years"] = sorted(set(approved.values_list("year", flat=True)), reverse=True)
        response.data["kinds"] = [{"value": v, "label": lbl} for v, lbl in Publication.Kind.choices]
        response.data["roles"] = [{"value": v, "label": lbl} for v, lbl in Publication.Role.choices]
        return response


class MyPublications(generics.ListCreateAPIView):
    serializer_class = MyPublicationSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        return Publication.objects.filter(submitted_by=self.request.user).order_by("-created_at")

    def perform_create(self, serializer):
        pub = serializer.save(submitted_by=self.request.user, status=Publication.Status.PENDING)
        services.submitted(pub)


class MyPublication(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = MyPublicationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Publication.objects.filter(submitted_by=self.request.user)

    def perform_update(self, serializer):
        before = {f: getattr(serializer.instance, f) for f in EDITABLE}
        pub = serializer.save()
        if any(getattr(pub, f) != v for f, v in before.items()):
            # Any change goes back to the RMC before it is public again.
            pub.status = Publication.Status.PENDING
            pub.reviewed_by = None
            pub.reviewed_at = None
            pub.save(update_fields=["status", "reviewed_by", "reviewed_at", "updated_at"])
            services.submitted(pub, changed=True)

    def update(self, request, *args, **kwargs):
        kwargs["partial"] = True
        super().update(request, *args, **kwargs)
        return Response(self.get_serializer(self.get_object()).data)
