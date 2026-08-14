import json
import secrets
from typing import Annotated

from pydantic import BeforeValidator, Field
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


def _parse_cors_origins(value):
    """Accept a JSON array or a comma-separated string from the env."""
    if isinstance(value, str):
        value = value.strip()
        if not value:
            return []
        if value.startswith("["):
            return json.loads(value)
        return [origin.strip() for origin in value.split(",") if origin.strip()]
    return value


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    app_name: str = "Signal Clone API"
    database_url: str = "sqlite+aiosqlite:///./signal.db"
    # Never ship a hardcoded secret: if SECRET_KEY is not set in the
    # environment, generate a random one for this process.
    secret_key: str = Field(default_factory=lambda: secrets.token_hex(32))
    cors_origins: Annotated[
        list[str], NoDecode, BeforeValidator(_parse_cors_origins)
    ] = ["http://localhost:3000"]
    session_ttl_days: int = 30
    otp_code: str = "000000"
    # Set true on a fresh deployed backend (e.g. Railway) to load demo data on
    # startup. Idempotent but re-seeds (wipes) existing data.
    seed_on_startup: bool = False

    # --- Rate limiting (all thresholds configurable, none hardcoded) ---
    rate_limit_enabled: bool = True
    # Auth routes: strict per-IP and per-account limits.
    auth_rate_limit: int = 5
    auth_rate_window: int = 60
    # Exponential backoff on repeated auth failures (seconds).
    auth_backoff_base: float = 2.0
    auth_backoff_factor: float = 2.0
    auth_backoff_max: float = 300.0
    # Public (non-authenticated) endpoints: moderate.
    public_rate_limit: int = 60
    public_rate_window: int = 60
    # Authenticated user actions: looser.
    authed_rate_limit: int = 300
    authed_rate_window: int = 60
    # Set to true when behind a trusted reverse proxy so the client IP is read
    # from X-Forwarded-For instead of the socket peer. (uvicorn --proxy-headers
    # on Railway already rewrites client.host, so leave false there.)
    trust_proxy_headers: bool = False


settings = Settings()