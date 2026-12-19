"""
Per-identity minute-bucket rate limiting for FrostLink.

Enforces the low-cost application policy from AWS_COST_SECURITY_PLAN.md
without introducing Redis/ElastiCache:
- Local/dev/SQLite: thread-safe in-memory minute buckets.
- Production AWS: DynamoDB atomic counter via core.dynamodb_adapter (with TTL).
"""
import math
import threading
import time
from typing import Dict, Tuple

from django.conf import settings

from .auth import AppError

RATE_LIMITS_PER_MINUTE: Dict[str, int] = {
    "auth": 10,
    "read": 60,
    "reservation_create": 5,
    "reservation_cancel": 5,
    "profile_update": 10,
    "admin": 20,
}

_LOCK = threading.Lock()
_BUCKETS: Dict[Tuple[str, str, int], int] = {}


def reset_rate_limits() -> None:
    """Clear in-memory rate limit buckets (intended for unit tests)."""
    with _LOCK:
        _BUCKETS.clear()


def _prune_old_buckets(current_bucket: int) -> None:
    if len(_BUCKETS) < 512:
        return
    stale = [key for key in _BUCKETS if key[2] < current_bucket]
    for key in stale:
        _BUCKETS.pop(key, None)


def check_rate_limit(actor_id: str, category: str) -> None:
    """Raise AppError(429, RATE_LIMITED) with retry_after if identity exceeds limit."""
    if not getattr(settings, "FROSTLINK_RATE_LIMIT_ENABLED", True):
        return

    limit = RATE_LIMITS_PER_MINUTE.get(category)
    if limit is None:
        return

    now = time.time()
    bucket = int(now // 60)
    retry_after = max(1, int(math.ceil((bucket + 1) * 60 - now)))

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

    key = (actor_id, category, bucket)
    with _LOCK:
        _prune_old_buckets(bucket)
        count = _BUCKETS.get(key, 0) + 1
        _BUCKETS[key] = count

    if count > limit:
        raise AppError(
            429,
            "RATE_LIMITED",
            f"Too many requests ({limit}/min limit). Please retry in {retry_after}s.",
            retry_after=retry_after,
        )
