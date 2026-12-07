"""Public contact form: saved for the admin and emailed to the RMC."""

from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import ContactMessage
from .tasks import send_contact_email


class ContactSerializer(serializers.ModelSerializer):
    # Honeypot: hidden in the form, so only bots fill it in.
    website = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = ContactMessage
        fields = ["name", "email", "phone", "topic", "subject", "message", "website"]
        extra_kwargs = {"phone": {"required": False, "allow_blank": True}}

    def validate_name(self, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 2:
            raise serializers.ValidationError("Please enter your name.")
        return v

    def validate_subject(self, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 3:
            raise serializers.ValidationError("Please add a short subject.")
        return v

    def validate_message(self, v: str) -> str:
        v = v.strip()
        if len(v) < 20:
            raise serializers.ValidationError("Please write at least 20 characters.")
        if len(v) > 5000:
            raise serializers.ValidationError("Please keep the message under 5,000 characters.")
        return v


def client_ip(request) -> str | None:
    """The address Traefik saw (last X-Forwarded-For entry), else the socket peer."""
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    ip = xff.split(",")[-1].strip() if xff else request.META.get("REMOTE_ADDR")
    return ip or None


class ContactView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "contact"

    def post(self, request):
        ser = ContactSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = dict(ser.validated_data)
        if data.pop("website", ""):
            # A bot filled the hidden field: pretend it worked, keep nothing.
            return Response({"ok": True}, status=status.HTTP_201_CREATED)
        user = request.user if request.user.is_authenticated else None
        msg = ContactMessage.objects.create(**data, user=user, ip_address=client_ip(request))
        send_contact_email.delay(msg.pk)
        return Response({"ok": True}, status=status.HTTP_201_CREATED)
