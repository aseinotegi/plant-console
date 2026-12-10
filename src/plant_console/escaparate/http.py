"""Showroom mode: the console open to anyone on the internet.

A visitor sees everything, but cannot change the plant's logic, and the few things
it can trigger are rationed so nobody can break the demo or spend its model quota:

* rules are read-only and the security probes are off;
* the disturbance button has a global cooldown and a limit per visitor;
* vision trials have a limit per visitor and a global one, run one at a time, and a
  catalog photo already analyzed is answered from memory; new images are off unless
  enabled;
* request bodies are capped, the API docs are off and the browser gets a strict CSP.

Visitors are told apart by the address Cloudflare reports (``CF-Connecting-IP``), an
IPv6 address by its /64 (one home gets a whole /64). That header is only believed when
the connection itself comes from a trusted proxy (``TRUSTED_PROXIES``, by default the
private networks the tunnel lives in); from anyone else the connection's own address
counts, so a client that reaches the console directly cannot choose who it is.
"""

from __future__ import annotations

import ipaddress
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.datastructures import MutableHeaders
from starlette.requests import HTTPConnection

from ..compartido.ajustes import MAX_IMAGE_BYTES, Settings
from ..compartido.contexto import Contexto
from ..compartido.red import Networks, is_trusted
from .limites import Limiter

MAX_BODY_BYTES = MAX_IMAGE_BYTES * 4 // 3 + 64 * 1024  # an image in base64, plus the JSON
SMALL_BODY_BYTES = 64 * 1024  # without uploads nothing needs more
TRIAL_PATH = "/api/vision/ensayos"


def visitor(request: HTTPConnection, trusted: Networks = ()) -> str:
    peer = request.client.host if request.client else "?"
    forwarded = request.headers.get("cf-connecting-ip")
    raw = forwarded if forwarded and is_trusted(peer, trusted) else peer
    try:
        address = ipaddress.ip_address(raw.strip())
    except ValueError:
        return raw
    if address.version == 6:
        if address.ipv4_mapped is not None:
            return str(address.ipv4_mapped)
        return str(ipaddress.ip_network(f"{address}/64", strict=False))
    return str(address)


def security_headers(grafana_url: str) -> dict[str, str]:
    """What the browser is told about the page: nothing from elsewhere but Grafana's
    frames, and only andersein.com may show the console inside its own pages."""
    frames = grafana_url.rstrip("/") if grafana_url.startswith("https://") else "'none'"
    csp = "; ".join(
        [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "font-src 'self' data:",
            "connect-src 'self'",
            f"frame-src {frames}",
            "frame-ancestors 'self' https://andersein.com https://www.andersein.com",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
        ]
    )
    return {
        "Content-Security-Policy": csp,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    }


def limites_de_ensayo(ajustes: Settings) -> tuple[Limiter, ...]:
    return (
        Limiter(ajustes.trials_per_visitor, 3600, overall=ajustes.trials_per_hour),
        Limiter(window_s=86400, overall=ajustes.trials_per_day),
    )


def quien(ctx: Contexto, connection: Any) -> str:
    return visitor(connection, ctx.ajustes.trusted_proxies)


def no_en_escaparate(ctx: Contexto, what: str) -> None:
    if ctx.ajustes.showroom:
        raise HTTPException(403, f"{what} no está disponible en la demo pública")


def racionar(
    ctx: Contexto, limiters: tuple[Limiter, ...], request: Request, what: str
) -> JSONResponse | None:
    owner = quien(ctx, request)
    wait = max(limiter.wait(owner, take=False) for limiter in limiters)
    if wait <= 0:
        for limiter in limiters:
            limiter.wait(owner)
        return None
    detail = f"{what} disponible de nuevo en {int(wait) + 1} s"
    body = {"ok": False, "detail": detail, "retry_after_s": wait}
    return JSONResponse(body, status_code=429, headers={"Retry-After": str(int(wait) + 1)})


class Guard:
    """Pure ASGI so the body can be refused before it is read and cut while it is read."""

    def __init__(self, inner: Any, ctx: Contexto, trial_limits: tuple[Limiter, ...]) -> None:
        self.inner = inner
        self.ctx = ctx
        self.trial_limits = trial_limits
        self.max_body = MAX_BODY_BYTES if ctx.ajustes.uploads else SMALL_BODY_BYTES
        self.headers = security_headers(ctx.ajustes.grafana_url) if ctx.ajustes.showroom else {}

    def refuse_big_upload(self, request: Request) -> JSONResponse | None:
        """429 for a big upload that would be refused anyway, or that does not fit now."""
        settings, running = self.ctx.ajustes, self.ctx.running
        retry = {"Retry-After": "10"}
        if settings.uploads_at_once and running["uploads"] >= settings.uploads_at_once:
            body = {"ok": False, "detail": "Hay otra subida en curso: prueba en unos segundos"}
            return JSONResponse(body, status_code=429, headers=retry)
        if settings.trials_at_once and running["trials"] >= settings.trials_at_once:
            body = {"ok": False, "detail": "El inspector está con otro análisis: prueba en unos segundos"}
            return JSONResponse(body, status_code=429, headers=retry)
        visitor_id = quien(self.ctx, request)
        wait = max(limiter.wait(visitor_id, take=False) for limiter in self.trial_limits)
        if wait > 0:
            detail = f"El análisis disponible de nuevo en {int(wait) + 1} s"
            body = {"ok": False, "detail": detail, "retry_after_s": wait}
            return JSONResponse(body, status_code=429, headers={"Retry-After": str(int(wait) + 1)})
        return None

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        if scope["type"] != "http":
            await self.inner(scope, receive, send)
            return
        headers, running = self.headers, self.ctx.running

        async def reply(response: JSONResponse) -> None:
            response.headers.update(headers)
            await response(scope, receive, send)

        async def add_headers(message: Any) -> None:
            if message["type"] == "http.response.start" and headers:
                out = MutableHeaders(scope=message)
                for key, value in headers.items():
                    out[key] = value
            await send(message)

        request = Request(scope)
        slot = False
        cap = self.max_body if request.url.path == TRIAL_PATH else SMALL_BODY_BYTES
        if request.method in ("POST", "PUT", "PATCH"):
            length = request.headers.get("content-length", "")
            if not length.isdigit() and "transfer-encoding" in request.headers:
                return await reply(JSONResponse({"detail": "falta Content-Length"}, status_code=411))
            if length.isdigit() and int(length) > cap:
                return await reply(
                    JSONResponse({"detail": "la petición es demasiado grande"}, status_code=413)
                )
            if length.isdigit() and int(length) > SMALL_BODY_BYTES:
                # A big body: say no before reading a byte of it.
                if refused := self.refuse_big_upload(request):
                    return await reply(refused)
                running["uploads"] += 1
                slot = True
        seen = 0

        async def bounded() -> Any:
            nonlocal seen
            message = await receive()
            if message["type"] == "http.request":
                seen += len(message.get("body", b""))
                if seen > cap:  # the header lied or was missing
                    raise HTTPException(413, "la petición es demasiado grande")
            return message

        try:
            await self.inner(scope, bounded, add_headers)
        finally:
            if slot:
                running["uploads"] -= 1


def crear_router(ctx: Contexto) -> APIRouter:
    router = APIRouter()
    settings, live = ctx.ajustes, ctx.live

    @router.get("/api/estado")
    def estado() -> dict[str, Any]:
        return {
            "broker": live.connected,
            "site": settings.site,
            "grafana_url": settings.grafana_url,
            "showroom": settings.showroom,
            "uploads": settings.uploads,
            "disturb_cooldown_s": settings.disturb_cooldown_s,
            "trials_per_visitor_hour": settings.trials_per_visitor,
        }

    return router
