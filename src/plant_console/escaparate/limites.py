"""Rationing for the public demo: per-visitor, global and cooldown limits, and a memory of answers."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

SWEEP_AT = 10_000  # visitors remembered before forgetting the idle ones


@dataclass
class Limiter:
    """At most ``per_visitor`` uses per ``window_s`` for each visitor, ``overall`` uses
    per ``window_s`` among all of them, and ``cooldown_s`` between any two uses. Zero
    means no limit."""

    per_visitor: int = 0
    window_s: float = 3600.0
    cooldown_s: float = 0.0
    overall: int = 0
    clock: Callable[[], float] = time.monotonic
    _uses: dict[str, deque[float]] = field(default_factory=lambda: defaultdict(deque))
    _all: deque[float] = field(default_factory=deque)
    _last: float | None = None

    def _expire(self, uses: deque[float], now: float) -> None:
        while uses and uses[0] <= now - self.window_s:
            uses.popleft()

    def wait(self, visitor: str, take: bool = True) -> float:
        """Seconds this visitor has to wait. When it is zero and ``take``, the use is counted."""
        now = self.clock()
        waits = []
        if self.cooldown_s and self._last is not None:
            waits.append(self._last + self.cooldown_s - now)
        if self.overall:
            self._expire(self._all, now)
            if len(self._all) >= self.overall:
                waits.append(self._all[0] + self.window_s - now)
        if self.per_visitor:
            if len(self._uses) > SWEEP_AT:
                self._sweep(now)
            uses = self._uses[visitor]
            self._expire(uses, now)
            if len(uses) >= self.per_visitor:
                waits.append(uses[0] + self.window_s - now)
        wait = max([0.0, *waits])
        if wait <= 0 and take:
            self._last = now
            if self.overall:
                self._all.append(now)
            if self.per_visitor:
                self._uses[visitor].append(now)
        return round(wait, 1)

    def _sweep(self, now: float) -> None:
        for key in list(self._uses):
            self._expire(self._uses[key], now)
            if not self._uses[key]:
                del self._uses[key]


@dataclass
class Memo:
    """Answers kept for ``ttl_s`` seconds, so the same question does not cost twice."""

    ttl_s: float = 0.0
    clock: Callable[[], float] = time.monotonic
    _items: dict[Any, tuple[float, Any]] = field(default_factory=dict)

    def get(self, key: Any) -> Any | None:
        item = self._items.get(key)
        if item is None or self.clock() - item[0] > self.ttl_s:
            self._items.pop(key, None)
            return None
        return item[1]

    def put(self, key: Any, value: Any) -> None:
        if self.ttl_s > 0:
            self._items[key] = (self.clock(), value)
