"""The namespace over HTTP: a snapshot, recent history and the live websocket."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..compartido.contexto import Contexto
from ..escaparate import quien


def crear_router(ctx: Contexto) -> APIRouter:
    router = APIRouter()
    settings, live, running, socket_owners = ctx.ajustes, ctx.live, ctx.running, ctx.socket_owners

    @router.get("/api/uns")
    def uns() -> dict[str, Any]:
        return live.snapshot()

    @router.get("/api/historia")
    def historia(topic: str, s: float = 300) -> dict[str, Any]:
        return {"topic": topic, "points": live.history(topic, min(s, live.history_s))}

    @router.websocket("/api/ws")
    async def ws(socket: WebSocket) -> None:
        if running["sockets"] >= settings.max_sockets:
            await socket.close(code=1013)  # try again later
            return
        owner = quien(ctx, socket)
        if settings.sockets_per_visitor and socket_owners.get(owner, 0) >= settings.sockets_per_visitor:
            await socket.close(code=1013)  # this visitor already has its share
            return
        await socket.accept()
        running["sockets"] += 1
        socket_owners[owner] = socket_owners.get(owner, 0) + 1
        queue = live.listen()
        try:
            await socket.send_json({"type": "snapshot", **live.snapshot()})
            while True:
                entry = await queue.get()
                event = not entry.retained and not live.is_stream(entry.topic)
                await socket.send_json({"type": "msg", **entry.as_dict(), "event": event})
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            running["sockets"] -= 1
            if socket_owners[owner] <= 1:
                del socket_owners[owner]
            else:
                socket_owners[owner] -= 1
            live.forget(queue)

    return router
