"""Live security checks: they try what must fail, and say what happened."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from ..compartido.contexto import Contexto, answer
from ..compartido.http import enviar
from ..escaparate import no_en_escaparate


def crear_router(ctx: Contexto) -> APIRouter:
    router = APIRouter()
    settings, live = ctx.ajustes, ctx.live
    answer_timeout_s = ctx.answer_timeout_s

    @router.post("/api/ciber/orden-desde-consola")
    async def orden_desde_consola() -> Any:
        """Publishes an order to XV-104 with the console's own user. The broker's ACL must
        drop it: if it ever comes back to the console (which reads everything), it got through.
        The value is not an order the robot knows, so even then nothing would move."""
        no_en_escaparate(ctx, "Esta prueba")
        topic = f"{settings.site}/exterior/xv-104/orden"
        request = uuid.uuid4().hex
        enviar(ctx, topic, {"value": "prueba-acl", "source": "console", "request": request})
        leaked = await answer(live, topic, request, 2.0)
        return {
            "ok": leaked is None,
            "detalle": "el broker ha descartado la orden: la consola no puede mandar a la planta"
            if leaked is None
            else "LA ORDEN HA LLEGADO: revisa la ACL del broker",
        }

    @router.post("/api/ciber/regla-que-abre")
    async def regla_que_abre() -> Any:
        """Proposes a rule that would open XV-104, an order outside the whitelist. The engine
        must refuse it. Its condition can never hold, and if it were taken, it is undone."""
        no_en_escaparate(ctx, "Esta prueba")
        current = live.last(settings.rules_topic)
        rules = current.payload.get("rules", []) if current and isinstance(current.payload, dict) else []
        probe = {
            "id": "prueba-ciber-abrir-xv-104",
            "description": "Prueba de la consola: una regla que intenta abrir la válvula",
            "mode": "act",
            "when": [{"topic": f"{settings.site}/ciber/nunca", "above": 1e12}],
            "clear_when": [{"topic": f"{settings.site}/ciber/nunca", "below": 0}],
            "on_trigger": [{"topic": f"{settings.site}/exterior/xv-104/orden", "value": "abrir"}],
        }
        request = uuid.uuid4().hex
        enviar(
            ctx,
            f"{settings.rules_topic}/set",
            {"value": "aplicar", "source": "console", "request": request, "rules": [*rules, probe]},
        )
        result = await answer(live, settings.rules_topic, request, answer_timeout_s)
        if result is None:
            silent = {"ok": False, "detalle": "el motor de reglas no ha contestado"}
            return JSONResponse(silent, status_code=504)
        if result.get("value") == "error":
            return {"ok": True, "detalle": f"el motor la ha rechazado: {result.get('detail')}"}
        undo = uuid.uuid4().hex
        enviar(
            ctx,
            f"{settings.rules_topic}/set",
            {"value": "aplicar", "source": "console", "request": undo, "rules": rules},
        )
        await answer(live, settings.rules_topic, undo, answer_timeout_s)
        return {"ok": False, "detalle": "EL MOTOR LA HA ACEPTADO (ya deshecha): revisa RULES_ORDERS"}

    return router
