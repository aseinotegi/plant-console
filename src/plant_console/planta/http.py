"""The plant's map and its photos (with their credits), from the robot's own server."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response

from ..compartido.contexto import Contexto
from ..compartido.http import robot
from .fotos import PHOTO_NAME


def crear_router(ctx: Contexto) -> APIRouter:
    router = APIRouter()

    @router.get("/api/planta")
    async def planta(request: Request) -> Any:
        if not hasattr(request.app.state, "plant"):
            response = await robot(request, "/planta")
            if response.status_code != 200:
                raise HTTPException(502, "el robot no da su mapa")
            request.app.state.plant = response.json()  # the map does not change while running
        return request.app.state.plant

    @router.get("/api/fotos")
    async def creditos(request: Request) -> Any:
        response = await robot(request, "/fotos")
        if response.status_code != 200:
            raise HTTPException(502, "el robot no da los créditos de las fotos")
        return response.json()

    @router.get("/api/fotos/{name}")
    async def foto(name: str, request: Request) -> Response:
        if not PHOTO_NAME.match(name):
            raise HTTPException(404)
        response = await robot(request, f"/fotos/{name}")
        if response.status_code != 200:
            raise HTTPException(response.status_code)
        return Response(
            response.content,
            media_type=response.headers.get("content-type", "image/jpeg"),
            headers={"Cache-Control": "max-age=3600"},  # a photo never changes
        )

    return router
