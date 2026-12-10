"""DRF throttles keyed on the real client IP (see apps.core.net), not the proxy's."""

from rest_framework import throttling

from .net import client_ip


class ClientIpMixin:
    def get_ident(self, request):
        return client_ip(request) or super().get_ident(request)


class AnonRateThrottle(ClientIpMixin, throttling.AnonRateThrottle):
    pass


class UserRateThrottle(ClientIpMixin, throttling.UserRateThrottle):
    pass


class ScopedRateThrottle(ClientIpMixin, throttling.ScopedRateThrottle):
    pass
