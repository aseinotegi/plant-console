"""HTTP adapters shared by the domains: publishing to the UNS and asking the robot."""

from __future__ import annotations

from typing import Any

import httpx
from fastapi import HTTPException, Request

from .contexto import Contexto


def enviar(ctx: Contexto, topic: str, payload: dict[str, Any]) -> None:
    if ctx.publicar is None:
        raise HTTPException(503, "sin conexión con el broker")
    ctx.publicar(topic, payload)


async def robot(request: Request, path: str) -> httpx.Response:
    try:
        return await request.app.state.robot.get(path)
    except httpx.HTTPError as exc:
        raise HTTPException(502, f"el robot no responde: {exc}") from exc
