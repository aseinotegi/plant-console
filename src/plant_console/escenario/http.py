"""The simulator's scenario and the demo's disturbance button, through the UNS."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse

from ..compartido.contexto import Contexto, answer
from ..compartido.http import enviar
from ..escaparate import Limiter, racionar


def crear_router(ctx: Contexto) -> APIRouter:
    router = APIRouter()
    settings, live = ctx.ajustes, ctx.live
    disturb_limit = Limiter(settings.disturb_per_visitor, 3600, settings.disturb_cooldown_s)

    @router.get("/api/escenario")
    def escenario() -> Any:
        entry = live.last(f"{settings.site}/simulacion/escenario")
        if entry is None or not isinstance(entry.payload, dict):
            raise HTTPException(503, "el simulador todavía no ha publicado su escenario")
        p = entry.payload
        return {"fase_s": p.get("value"), **{k: v for k, v in p.items() if k not in ("value", "ts", "unit")}}

    @router.post("/api/escenario/perturbacion")
    async def perturbacion(http: Request) -> Any:
        if limited := racionar(ctx, (disturb_limit,), http, "La perturbación"):
            return limited
        request = uuid.uuid4().hex
        enviar(ctx, settings.disturb_topic, {"value": "provocar", "source": "console", "request": request})
        result = await answer(live, f"{settings.disturb_topic}/resultado", request, ctx.answer_timeout_s)
        if result is None:
            return JSONResponse({"ok": False, "estado": "sin-respuesta"}, status_code=504)
        started = result.get("value") == "en-marcha"
        body = {"ok": started, "estado": result.get("value")}
        return JSONResponse(body, status_code=200 if started else 409)

    return router
