"""Reading addresses and flags: who counts as a trusted proxy. Pure, no framework."""

from __future__ import annotations

import ipaddress


def truthy(value: str | None) -> bool:
    return (value or "").strip().lower() in ("1", "true", "yes", "si", "sí", "on")


Networks = tuple[ipaddress.IPv4Network | ipaddress.IPv6Network, ...]

# Where the tunnel's connector can be: loopback and private ranges (Docker networks).
DEFAULT_TRUSTED_PROXIES = "127.0.0.0/8,::1/128,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,fc00::/7"


def parse_networks(text: str) -> Networks:
    """Comma-separated addresses or CIDR ranges; an invalid entry is an error at startup."""
    return tuple(ipaddress.ip_network(item.strip(), strict=False) for item in text.split(",") if item.strip())


def is_trusted(host: str, trusted: Networks) -> bool:
    try:
        address = ipaddress.ip_address(host.strip())
    except ValueError:
        return False
    if address.version == 6 and address.ipv4_mapped is not None:
        address = address.ipv4_mapped
    return any(address in network for network in trusted if network.version == address.version)
