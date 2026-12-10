"""The visitor's real IP address, as the proxy chain in front of Django reports it.

Production runs Cloudflare -> Traefik -> Django. The last X-Forwarded-For entry is the
address Traefik saw. Behind Cloudflare that is an edge server shared by many visitors,
so when CLIENT_IP_HEADER is set (CF-Connecting-IP) and the request really arrived from a
Cloudflare edge, the header names the visitor. A request that reached Traefik some other
way keeps its own address: a forged header from outside Cloudflare is ignored.
"""

import ipaddress

from django.conf import settings

# https://www.cloudflare.com/ips-v4 and /ips-v6 (fetched 2026-12-10; they change rarely).
CLOUDFLARE_NETWORKS = tuple(
    ipaddress.ip_network(n)
    for n in (
        "173.245.48.0/20",
        "103.21.244.0/22",
        "103.22.200.0/22",
        "103.31.4.0/22",
        "141.101.64.0/18",
        "108.162.192.0/18",
        "190.93.240.0/20",
        "188.114.96.0/20",
        "197.234.240.0/22",
        "198.41.128.0/17",
        "162.158.0.0/15",
        "104.16.0.0/13",
        "104.24.0.0/14",
        "172.64.0.0/13",
        "131.0.72.0/22",
        "2400:cb00::/32",
        "2606:4700::/32",
        "2803:f800::/32",
        "2405:b500::/32",
        "2405:8100::/32",
        "2a06:98c0::/29",
        "2c0f:f248::/32",
    )
)


def _meta_key(header: str) -> str:
    return "HTTP_" + header.upper().replace("-", "_")


def _parse(ip: str):
    try:
        return ipaddress.ip_address(ip.strip())
    except ValueError:
        return None


def is_cloudflare(ip: str | None) -> bool:
    addr = _parse(ip or "")
    return bool(addr) and any(addr in net for net in CLOUDFLARE_NETWORKS)


def proxy_peer(request) -> str | None:
    """The address Traefik saw (last X-Forwarded-For entry), else the socket peer."""
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    ip = xff.split(",")[-1].strip() if xff else request.META.get("REMOTE_ADDR")
    return ip or None


def is_trusted_peer(ip: str | None) -> bool:
    """A Cloudflare edge, or a hop the deployment names in CLIENT_IP_TRUSTED_PEERS.

    The site's gateway rewrites the source address (Traefik sees 11.11.11.1, not the
    edge), so the server lists that gateway. Only list hops that carry Cloudflare
    traffic alone; anything else reaching them could choose its own IP.
    """
    if is_cloudflare(ip):
        return True
    return _in_networks(ip, getattr(settings, "CLIENT_IP_TRUSTED_PEERS", []))


def _in_networks(ip: str | None, networks) -> bool:
    addr = _parse(ip or "")
    return bool(addr) and any(addr in ipaddress.ip_network(n, strict=False) for n in networks)


def is_internal_render(request) -> bool:
    """A page render from the frontend container, straight over the Docker network.

    Server-side renders call http://api:8000 directly and send no X-Forwarded-For.
    Anything that came through Traefik always carries that header, so it never
    qualifies, even when Docker's NAT makes it look like a private address.
    """
    if request.META.get("HTTP_X_FORWARDED_FOR"):
        return False
    networks = getattr(settings, "THROTTLE_EXEMPT_NETWORKS", [])
    return _in_networks(request.META.get("REMOTE_ADDR"), networks)


def client_ip(request) -> str | None:
    peer = proxy_peer(request)
    header = getattr(settings, "CLIENT_IP_HEADER", "")
    if header and is_trusted_peer(peer):
        value = request.META.get(_meta_key(header), "").strip()
        if _parse(value):
            return value
    return peer
