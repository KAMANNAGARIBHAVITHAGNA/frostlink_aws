"""
Per-identity sliding-window (60s) rate limiting for FrostLink.

Enforces the low-cost application policy from AWS_COST_SECURITY_PLAN.md
without introducing Redis/ElastiCache:
- Local/dev/SQLite: thread-safe 60-second sliding window (no minute-boundary burst or test flake).
- Production AWS: DynamoDB atomic counter via core.dynamodb_adapter (with TTL).
"""
import math
import threading
import time
from collections import deque
from typing import Deque, Dict, Tuple

from django.conf import settings

from .auth import AppError

WINDOW_SECONDS = 60.0

RATE_LIMITS_PER_MINUTE: Dict[str, int] = {
    "auth": 10,
    "read": 60,
    "reservation_create": 5,
    "reservation_cancel": 5,
    "profile_update": 10,
    "admin": 20,
}

_LOCK = threading.Lock()
_WINDOWS: Dict[Tuple[str, str], Deque[float]] = {}


def reset_rate_limits() -> None:
    """Clear in-memory rate limit buckets (intended for unit tests)."""
    with _LOCK:
        _WINDOWS.clear()


def _prune_stale_keys(now: float) -> None:
    if len(_WINDOWS) < 512:
        return
    cutoff = now - WINDOW_SECONDS
    stale = [key for key, dq in _WINDOWS.items() if not dq or dq[-1] <= cutoff]
    for key in stale:
        _WINDOWS.pop(key, None)


def check_rate_limit(actor_id: str, category: str) -> None:
    """Raise AppError(429, RATE_LIMITED) with retry_after if identity exceeds limit."""
    if not getattr(settings, "FROSTLINK_RATE_LIMIT_ENABLED", True):
        return

    limit = RATE_LIMITS_PER_MINUTE.get(category)
    if limit is None:
        return

    now = time.time()

    table_name = getattr(settings, "FROSTLINK_DYNAMODB_TABLE", "")
    if table_name:
        from .dynamodb_adapter import DynamoDbReservationAdapter

        adapter = DynamoDbReservationAdapter(table_name)
        allowed, ddb_retry = adapter.check_and_increment_rate_limit(
            actor_id=actor_id,
            category=category,
            limit=limit,
            now_epoch=now,
        )
        if not allowed:
            raise AppError(
                429,
                "RATE_LIMITED",
                f"Too many requests for {category}. Please retry in {ddb_retry}s.",
                retry_after=ddb_retry,
            )
        return

    cutoff = now - WINDOW_SECONDS
    key = (actor_id, category)
    with _LOCK:
        _prune_stale_keys(now)
        dq = _WINDOWS.get(key)
        if dq is None:
            dq = deque()
            _WINDOWS[key] = dq
        while dq and dq[0] <= cutoff:
            dq.popleft()
        if len(dq) >= limit:
            retry_after = max(1, int(math.ceil(dq[0] + WINDOW_SECONDS - now)))
            raise AppError(
                429,
                "RATE_LIMITED",
                f"Too many requests ({limit}/min limit). Please retry in {retry_after}s.",
                retry_after=retry_after,
            )
        dq.append(now)
