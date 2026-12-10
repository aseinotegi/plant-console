"""The rules the engine runs: read them, and send new ones (never in the showroom)."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from ..compartido.contexto import Contexto, answer
from ..compartido.http import enviar
from ..escaparate import no_en_escaparate


class RulesBody(BaseModel):
    rules: list[dict[str, Any]]


def crear_router(ctx: Contexto) -> APIRouter:
    router = APIRouter()
    settings, live = ctx.ajustes, ctx.live

    @router.get("/api/reglas")
    def leer_reglas() -> Any:
        entry = live.last(settings.rules_topic)
        if entry is None or not isinstance(entry.payload, dict):
            raise HTTPException(503, "el motor de reglas todavía no ha publicado sus reglas")
        p = entry.payload
        return {
            "estado": p.get("value"),
            "detalle": p.get("detail"),
            "reglas": p.get("rules", []),
            "ordenes": p.get("orders", []),
        }

    @router.put("/api/reglas")
    async def guardar_reglas(body: RulesBody) -> Any:
        no_en_escaparate(ctx, "Editar reglas")
        request = uuid.uuid4().hex
        enviar(
            ctx,
            f"{settings.rules_topic}/set",
            {"value": "aplicar", "source": "console", "request": request, "rules": body.rules},
        )
        result = await answer(live, settings.rules_topic, request, ctx.answer_timeout_s)
        if result is None:
            body = {"ok": False, "detail": "el motor de reglas no ha contestado"}
            return JSONResponse(body, status_code=504)
        if result.get("value") == "error":
            return JSONResponse({"ok": False, "detail": result.get("detail")}, status_code=422)
        return {"ok": True, "detail": result.get("detail")}

    return router
