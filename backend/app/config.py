"""Application configuration via Pydantic Settings."""
from __future__ import annotations

from functools import lru_cache
from typing import Optional

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ─── Auth ───────────────────────────────────────────────────────────────
    RECOG_APP_PASSWORD: str = "changeme"
    RECOG_ADMIN_USER: str = "admin"
    RECOG_ADMIN_PASSWORD: str = "adminchangeme"

    # ─── Session ────────────────────────────────────────────────────────────
    SESSION_SECRET: str = "super-secret-key-change-in-production"
    SESSION_MAX_AGE: int = 28800          # 8 hours
    SESSION_INACTIVITY_TIMEOUT: int = 1800  # 30 min

    # ─── SMTP ───────────────────────────────────────────────────────────────
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASS: Optional[str] = None
    SMTP_TLS: bool = True
    SMTP_FROM_NAME: str = "Team Recognition Hub"

    # ─── App ────────────────────────────────────────────────────────────────
    COMPANY_NAME: str = "Oracle"
    MAX_MESSAGE_LENGTH: int = 500
    MAX_RECIPIENTS: int = 50
    RATE_LIMIT_PER_MINUTE: int = 5
    DATABASE_URL: str = "sqlite+aiosqlite:///./recognition.db"
    FRONTEND_URL: str = "http://localhost:5173"

    @property
    def smtp_configured(self) -> bool:
        return bool(self.SMTP_HOST and self.SMTP_USER and self.SMTP_PASS)


@lru_cache
def get_settings() -> Settings:
    return Settings()
