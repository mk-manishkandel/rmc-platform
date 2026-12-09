from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from rest_framework import generics, permissions, serializers
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from . import lookup, services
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


# ---------------------------------------------------------------- Fill in and import


class LookupThrottle(UserRateThrottle):
    # Each call reaches Crossref or ORCID: keep one account from hammering them.
    rate = "60/hour"


ABOUT_YOU = ["role", "programme", "student_id", "student_email", "semester"]
MAX_IMPORT = 50


def _norm_title(t: str) -> str:
    return "".join(ch for ch in (t or "").casefold() if ch.isalnum())


def _already(user):
    """DOIs and titles of what this person has already added, to spot repeats."""
    mine = Publication.objects.filter(submitted_by=user).values_list("doi", "title")
    return {d.lower() for d, _ in mine if d}, {_norm_title(t) for _, t in mine}


class DoiLookup(APIView):
    """GET ?doi=… → the publication's details from Crossref, to fill in the form."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [LookupThrottle]

    def get(self, request):
        try:
            return Response(lookup.crossref(request.query_params.get("doi", "")))
        except lookup.LookupFailed as e:
            return Response({"detail": str(e)}, status=400)


class OrcidImport(APIView):
    """GET: the works on an ORCID record. POST: add the chosen ones, waiting for approval."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [LookupThrottle]

    def get(self, request):
        given = request.query_params.get("orcid", "") or request.user.orcid_id or ""
        if not given.strip():
            return Response({"orcid": "", "linked": "", "name": "", "works": []})
        try:
            data = lookup.orcid_works(given)
        except lookup.LookupFailed as e:
            return Response({"detail": str(e)}, status=400)
        dois, titles = _already(request.user)
        for w in data["works"]:
            w["added"] = bool(w["doi"] and w["doi"] in dois) or _norm_title(w["title"]) in titles
        data["linked"] = request.user.orcid_id or ""
        return Response(data)

    def post(self, request):
        body = request.data
        try:
            orcid = lookup.clean_orcid(str(body.get("orcid", "")))
        except lookup.LookupFailed as e:
            return Response({"orcid": [str(e)]}, status=400)
        codes = [c for c in body.get("put_codes") or [] if isinstance(c, int)]
        if not codes:
            return Response({"detail": "Tick at least one publication to import."}, status=400)
        if len(codes) > MAX_IMPORT:
            return Response(
                {"detail": f"Import at most {MAX_IMPORT} publications at a time."}, status=400
            )
        about = {k: body.get(k, "") for k in ABOUT_YOU}

        # Check the person's details once, with a stand-in paper, before any lookups.
        probe = MyPublicationSerializer(
            data={
                **about,
                "title": "x",
                "authors": "x",
                "venue": "x",
                "year": 2000,
                "doi": "10.1/x",
            }
        )
        if not probe.is_valid():
            errors = {k: v for k, v in probe.errors.items() if k in ABOUT_YOU}
            if errors:
                return Response(errors, status=400)

        # Fetch from ORCID again: only works really on that record can be imported.
        try:
            works = lookup.orcid_details(orcid, codes)
            name = lookup.orcid_works(orcid)["name"]
        except lookup.LookupFailed as e:
            return Response({"detail": str(e)}, status=400)

        dois, titles = _already(request.user)
        ready, skipped = [], []
        for code in codes:
            w = works.get(code)
            if not w:
                continue
            if w["doi"]:
                try:
                    found = lookup.crossref(w["doi"])
                    # Crossref is usually the fuller, more accurate record.
                    w = {**w, **{k: v for k, v in found.items() if v}}
                except lookup.LookupFailed:
                    pass
            if not w["authors"] and name:
                w["authors"] = name
            title = w["title"] or "(untitled)"
            if (w["doi"] and w["doi"] in dois) or _norm_title(title) in titles:
                skipped.append({"title": title, "reason": "You have already added it."})
                continue
            fields = {k: w.get(k) or "" for k in EDITABLE if k not in ABOUT_YOU}
            s = MyPublicationSerializer(data={**fields, **about})
            if not s.is_valid():
                missing = ", ".join(
                    {
                        "doi": "a DOI or link",
                        "venue": "where it was published",
                        "year": "the year",
                    }.get(k, k)
                    for k in s.errors
                )
                skipped.append({"title": title, "reason": f"ORCID does not give {missing}."})
                continue
            ready.append(s)
            dois.add(w["doi"])
            titles.add(_norm_title(title))

        with transaction.atomic():
            pubs = [
                s.save(submitted_by=request.user, status=Publication.Status.PENDING) for s in ready
            ]
            services.imported(pubs, orcid)
        return Response({"created": len(pubs), "skipped": skipped}, status=201 if pubs else 200)
