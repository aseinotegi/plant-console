"""What every domain gets when the app is assembled: configuration, the live picture of
the plant, and the way to publish to the UNS. Pure: no framework here."""

from __future__ import annotations

import asyncio
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from .ajustes import Settings
from .vivo import Live

Publisher = Callable[[str, dict[str, Any]], None]


@dataclass
class Contexto:
    ajustes: Settings
    live: Live
    publicar: Publisher | None = None  # set once the broker connection exists
    running: dict[str, int] = field(default_factory=lambda: {"trials": 0, "sockets": 0, "uploads": 0})
    socket_owners: dict[str, int] = field(default_factory=dict)
    answer_timeout_s: float = 6.0
    vision_timeout_s: float = 180.0


async def answer(live: Live, topic: str, request: str, timeout_s: float) -> dict[str, Any] | None:
    """Waits for the message on ``topic`` that answers ``request``."""
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        entry = live.last(topic)
        if entry and isinstance(entry.payload, dict) and entry.payload.get("request") == request:
            return entry.payload
        await asyncio.sleep(0.1)
    return None
