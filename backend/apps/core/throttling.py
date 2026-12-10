"""DRF throttles keyed on the real client IP (see apps.core.net), not the proxy's.

Page renders from the frontend container are not throttled: they all share one
address, so counting them would let busy traffic fail pages with 429s. Visitors are
still limited where they reach the API through Traefik.
"""

from rest_framework import throttling

from .net import client_ip, is_internal_render


class ClientIpMixin:
    def allow_request(self, request, view):
        if is_internal_render(request):
            return True
        return super().allow_request(request, view)

    def get_ident(self, request):
        return client_ip(request) or super().get_ident(request)


class AnonRateThrottle(ClientIpMixin, throttling.AnonRateThrottle):
    pass


class UserRateThrottle(ClientIpMixin, throttling.UserRateThrottle):
    pass


class ScopedRateThrottle(ClientIpMixin, throttling.ScopedRateThrottle):
    pass
