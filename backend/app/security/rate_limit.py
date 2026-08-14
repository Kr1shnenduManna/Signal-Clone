"""In-memory sliding-window rate limiter with per-key exponential backoff.

Buckets and backoff state live in process memory (the app is single-process for
this assignment; a multi-worker deployment would want a shared store). All
thresholds come from `app.config.settings` — nothing is hardcoded here.
"""

import asyncio
import time

from fastapi import Depends, HTTPException, Request, status

from app.config import settings

AUTH_IP_PREFIX = "auth:ip:"
AUTH_ACCOUNT_PREFIX = "auth:account:"


def client_ip(request: Request) -> str:
    """Best-effort client IP, honoring a trusted proxy header if configured."""
    if settings.trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
    if request.client is not None:
        return request.client.host
    return "unknown"


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, list[float]] = {}
        self._failures: dict[str, tuple[int, float]] = {}
        self._lock = asyncio.Lock()

    async def hit(self, key: str, limit: int, window: int) -> None:
        """Record a hit for `key`; raise 429 when over limit or in backoff."""
        if not settings.rate_limit_enabled:
            return
        now = time.monotonic()
        async with self._lock:
            _, until = self._failures.get(key, (0, 0.0))
            if until > now:
                raise self._too_many_requests(until - now)
            bucket = [t for t in self._hits.get(key, []) if now - t < window]
            if len(bucket) >= limit:
                self._hits[key] = bucket
                raise self._too_many_requests(window)
            bucket.append(now)
            self._hits[key] = bucket

    async def failure(self, key: str) -> None:
        """Record a failed attempt and arm an exponential backoff for `key`."""
        async with self._lock:
            count, _ = self._failures.get(key, (0, 0.0))
            count += 1
            delay = settings.auth_backoff_base * (
                settings.auth_backoff_factor ** (count - 1)
            )
            delay = min(delay, settings.auth_backoff_max)
            self._failures[key] = (count, time.monotonic() + delay)

    async def success(self, key: str) -> None:
        """Clear backoff state and hit history after a successful attempt."""
        async with self._lock:
            self._failures.pop(key, None)
            self._hits.pop(key, None)

    def _too_many_requests(self, retry_after: float) -> HTTPException:
        return HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please try again later.",
            headers={"Retry-After": str(int(max(1, retry_after)))},
        )


limiter = RateLimiter()


async def _account_value(request: Request, field: str) -> str:
    try:
        body = await request.json()
    except Exception:
        return "unknown"
    value = body.get(field)
    return str(value) if value else "unknown"


def auth_ip_limit():
    """Strict per-IP limit for authentication routes (with backoff)."""

    async def dependency(request: Request) -> None:
        await limiter.hit(
            f"{AUTH_IP_PREFIX}{client_ip(request)}",
            settings.auth_rate_limit,
            settings.auth_rate_window,
        )

    return dependency


def auth_account_limit(field: str):
    """Strict per-account limit (e.g. by username/phone) for auth routes."""

    async def dependency(request: Request) -> None:
        key = await _account_value(request, field)
        await limiter.hit(
            f"{AUTH_ACCOUNT_PREFIX}{key}",
            settings.auth_rate_limit,
            settings.auth_rate_window,
        )

    return dependency


def public_limit():
    """Moderate limit for public (non-authenticated) endpoints."""

    async def dependency(request: Request) -> None:
        await limiter.hit(
            f"public:ip:{client_ip(request)}",
            settings.public_rate_limit,
            settings.public_rate_window,
        )

    return dependency


def authed_limit():
    """Looser per-user limit for authenticated endpoints."""

    from app.deps import get_current_user
    from app.models.user import User

    async def dependency(current_user: User = Depends(get_current_user)) -> None:
        await limiter.hit(
            f"authed:user:{current_user.id}",
            settings.authed_rate_limit,
            settings.authed_rate_window,
        )

    return dependency
