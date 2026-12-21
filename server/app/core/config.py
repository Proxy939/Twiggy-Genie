from functools import lru_cache
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url


def _split(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    log_level: str = "INFO"

    # Database: DATABASE_URL is the app (pooled) URL; MIGRATIONS_DATABASE_URL the direct one.
    database_url: str = "postgresql+asyncpg://twiggy:twiggy@localhost:5432/twiggy"
    migrations_database_url: str = ""

    # Network
    cors_origins: str = "http://localhost:3000"
    mcp_allowed_hosts: str = "localhost,localhost:*,127.0.0.1,127.0.0.1:*"
    mcp_allowed_origins: str = ""  # empty: CORS_ORIGINS plus the MCP Inspector UI

    # AI
    ai_provider: Literal["sarvam", "gemini"] = "sarvam"
    sarvam_api_key: str = ""
    sarvam_model: str = "sarvam-105b"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    ai_fallback_on_quota: bool = True
    sarvam_stt_model: str = "saaras:v4"
    sarvam_tts_model: str = "bulbul:v4-flash"
    # Daily caps on paid Sarvam calls (IST day). Over a cap, chat uses Gemini only and voice
    # returns E_VOICE_LIMIT, so the client uses the browser voice. Judges (JUDGE_EMAILS) count
    # separately. /mcp, the commerce API and /api/eval/token are never capped here.
    chat_user_daily_limit: int = 5
    chat_daily_limit: int = 15
    voice_user_daily_limit: int = 3
    voice_daily_limit: int = 10
    judge_emails: str = ""
    judge_chat_daily_limit: int = 100
    judge_voice_daily_limit: int = 30

    # Ordering rules
    delivery_speed_kmh: float = 20
    confirmation_ttl_seconds: int = 300
    high_value_threshold_inr: int = 2000
    sim_speed: float = 1
    enforce_open_hours: bool = False
    time_of_day_ranking: bool = True  # bonus feature flag: rank dishes by IST meal slot

    # Tokens (web tokens expire after TOKEN_TTL_HOURS; MCP tokens never expire but are revocable)
    token_ttl_hours: int = 720
    eval_token_ttl_hours: int = 24

    @field_validator("database_url", "migrations_database_url")
    @classmethod
    def _use_asyncpg(cls, url: str) -> str:
        if not url:
            return url
        # Managed hosts hand out postgres:// or postgresql:// URLs.
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                url = "postgresql+asyncpg://" + url[len(prefix):]
        parsed = make_url(url)
        query = dict(parsed.query)
        # asyncpg takes ssl=, not libpq's sslmode=, and has no channel_binding option.
        if "sslmode" in query:
            query["ssl"] = query.pop("sslmode")
        query.pop("channel_binding", None)
        return parsed.set(query=query).render_as_string(hide_password=False)

    @property
    def cors_origin_list(self) -> list[str]:
        return _split(self.cors_origins)

    @property
    def mcp_allowed_origin_list(self) -> list[str]:
        return _split(self.mcp_allowed_origins) or [
            *self.cors_origin_list,
            "http://localhost:6274",
            "http://127.0.0.1:6274",
        ]

    @property
    def judge_email_set(self) -> set[str]:
        return {e.lower() for e in _split(self.judge_emails)}

    @property
    def mcp_allowed_host_list(self) -> list[str]:
        return _split(self.mcp_allowed_hosts)

    @property
    def db_connect_args(self) -> dict:
        # Neon's pooled host runs PgBouncer in transaction mode, which breaks prepared statements.
        if "-pooler" in (make_url(self.database_url).host or ""):
            return {"statement_cache_size": 0, "prepared_statement_cache_size": 0}
        return {}


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
