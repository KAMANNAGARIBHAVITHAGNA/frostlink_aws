"""
Tiny process-local TTL cache for warm Lambda containers.
Reduces repeated DynamoDB Query RCUs on read-only endpoints (cost optimization)
while guaranteeing immediate write-after-read consistency via invalidate_all() on every mutation.
"""
import threading
import time
from typing import Any

DEFAULT_TTL_SECONDS = 10.0

_LOCK = threading.RLock()
_CACHE: dict[str, tuple[float, Any]] = {}


def cache_get(key: str) -> Any | None:
    now = time.monotonic()
    with _LOCK:
        entry = _CACHE.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if now >= expires_at:
            _CACHE.pop(key, None)
            return None
        return value


def cache_set(key: str, value: Any, ttl_seconds: float = DEFAULT_TTL_SECONDS) -> None:
    with _LOCK:
        _CACHE[key] = (time.monotonic() + ttl_seconds, value)


def invalidate_all() -> None:
    """Clear all cached read snapshots immediately after any state mutation."""
    with _LOCK:
        _CACHE.clear()
