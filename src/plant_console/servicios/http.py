"""The health of the demo's containers over HTTP."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from ..compartido.contexto import Contexto
from .salud import check_all, load_services


def crear_router(ctx: Contexto) -> APIRouter:
    router = APIRouter()
    services = load_services(ctx.ajustes.services_file)

    @router.get("/api/servicios")
    async def servicios() -> Any:
        return {"servicios": await check_all(services, ctx.live)}

    return router
