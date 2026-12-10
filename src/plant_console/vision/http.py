"""Vision trials: analyze a catalog photo or a new image in the isolated trial branch.
It never writes a plant value or order."""

from __future__ import annotations

import base64
import binascii
import re
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from ..compartido.ajustes import MAX_IMAGE_BYTES
from ..compartido.contexto import Contexto, answer
from ..compartido.http import enviar, robot
from ..escaparate import Limiter, Memo, racionar
from ..planta import PHOTO_NAME
from .imagenes import IMAGE_MIME, ImagenNoValida, validar_imagen


class VisionTrialBody(BaseModel):
    poi: str
    file: str | None = None
    image_b64: str | None = None
    mime: str | None = None
    request: str | None = None


def crear_router(ctx: Contexto, trial_limits: tuple[Limiter, ...]) -> APIRouter:
    router = APIRouter()
    settings, live, running = ctx.ajustes, ctx.live, ctx.running
    trial_answers = Memo(settings.trial_cache_s)

    @router.post("/api/vision/ensayos")
    async def vision_trial(body: VisionTrialBody, request: Request) -> Any:
        if bool(body.file) == bool(body.image_b64):
            raise HTTPException(400, "indica una foto del catálogo o una imagen nueva, no ambas")
        if body.image_b64 and not settings.uploads:
            raise HTTPException(403, "subir imágenes no está disponible en la demo pública")
        config_entry = live.last(f"{settings.site}/servicios/inspector/config")
        config = config_entry.payload if config_entry and isinstance(config_entry.payload, dict) else {}
        if body.poi not in config.get("pois", {}):
            raise HTTPException(400, "el inspector no tiene configurado ese punto de interés")

        if body.request and not re.fullmatch(r"[a-zA-Z0-9-]{8,64}", body.request):
            raise HTTPException(400, "el identificador de solicitud no es válido")
        request_id = body.request or uuid.uuid4().hex
        if body.file:
            if not PHOTO_NAME.match(body.file):
                raise HTTPException(400, "nombre de imagen no válido")
            credits_response = await robot(request, "/fotos")
            if credits_response.status_code != 200:
                raise HTTPException(502, "el robot no da los créditos de las fotos")
            credit = credits_response.json().get(body.file)
            if credit is None:
                raise HTTPException(404, "la foto no está en el catálogo")
            if credit.get("poi") != body.poi:
                raise HTTPException(400, "la foto no pertenece al punto de interés indicado")
            if (known := trial_answers.get((body.file, body.poi))) is not None:
                return {"ok": known.get("state") == "completada", "result": known, "cached": True}
            photo_response = await robot(request, f"/fotos/{body.file}")
            if photo_response.status_code != 200:
                raise HTTPException(502, "el robot no puede recuperar la foto")
            image = photo_response.content
            mime = photo_response.headers.get("content-type", "image/jpeg").split(";")[0]
            image_id = body.file
            image_file = body.file
        else:
            mime = body.mime or ""
            if mime not in IMAGE_MIME:
                raise HTTPException(415, "solo se admiten imágenes JPEG o PNG")
            assert body.image_b64 is not None
            if len(body.image_b64) > (MAX_IMAGE_BYTES * 4 // 3) + 4:
                raise HTTPException(413, "la imagen supera el límite de 8 MiB")
            try:
                image = base64.b64decode(body.image_b64, validate=True)
            except binascii.Error:
                raise HTTPException(400, "la imagen no es base64 válido") from None
            image_id = f"nueva-{request_id[:12]}"
            image_file = None

        try:
            validar_imagen(image, mime)
        except ImagenNoValida as exc:
            raise HTTPException(exc.status, exc.detail) from None
        if settings.trials_at_once and running["trials"] >= settings.trials_at_once:
            busy = {"ok": False, "detail": "El inspector está con otro análisis: prueba en unos segundos"}
            return JSONResponse(busy, status_code=429, headers={"Retry-After": "10"})
        if limited := racionar(ctx, trial_limits, request, "El análisis"):
            return limited

        captured = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        payload = {
            "value": image_id,
            "poi": body.poi,
            "image_b64": base64.b64encode(image).decode(),
            "mime": mime,
            "ts": captured,
            "captured_at": captured,
            "source": "console",
            "mode": "ensayo",
            "request": request_id,
        }
        if image_file:
            payload["image_file"] = image_file
        running["trials"] += 1
        try:
            enviar(ctx, f"{settings.vision_trial_topic}/foto", payload)
            topic = f"{settings.vision_trial_topic}/resultado"
            result = await answer(live, topic, request_id, ctx.vision_timeout_s)
        finally:
            running["trials"] -= 1
        if result is None:
            return JSONResponse(
                {"ok": False, "detail": "el inspector no ha contestado", "request": request_id},
                status_code=504,
            )
        if image_file and result.get("state") == "completada":
            trial_answers.put((image_file, body.poi), result)
        return {"ok": result.get("state") == "completada", "result": result}

    return router
