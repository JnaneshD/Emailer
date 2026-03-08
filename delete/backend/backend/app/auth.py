"""Authentication: session cookies for team + admin, rate limiting."""
from __future__ import annotations

import hashlib
import hmac
import logging
import time
from typing import Annotated, Optional

from fastapi import Cookie, Depends, HTTPException, Request, status
import bcrypt

from app.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()



TEAM_COOKIE = "trh_session"
ADMIN_COOKIE = "trh_admin_session"
COOKIE_MAX_AGE = settings.SESSION_MAX_AGE


# ─── HMAC Token helpers ───────────────────────────────────────────────────────


def _sign(payload: str) -> str:
    """Create HMAC-SHA256 signed token."""
    sig = hmac.new(
        settings.SESSION_SECRET.encode(),
        payload.encode(),
        hashlib.sha256,
    ).hexdigest()
    return f"{payload}.{sig}"


def _verify(token: str) -> Optional[str]:
    """Verify HMAC token and extract payload. Returns payload or None."""
    try:
        payload, sig = token.rsplit(".", 1)
    except ValueError:
        return None
    expected = hmac.new(
        settings.SESSION_SECRET.encode(),
        payload.encode(),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    return payload


def create_team_token() -> str:
    payload = f"team:{int(time.time())}"
    return _sign(payload)


def create_admin_token(username: str) -> str:
    payload = f"admin:{username}:{int(time.time())}"
    return _sign(payload)


def verify_team_token(token: str) -> bool:
    payload = _verify(token)
    if payload is None:
        return False
    parts = payload.split(":")
    if parts[0] != "team":
        return False
    issued_at = int(parts[1])
    if time.time() - issued_at > settings.SESSION_MAX_AGE:
        return False
    return True


def verify_admin_token(token: str) -> Optional[str]:
    """Returns admin username if valid, else None."""
    payload = _verify(token)
    if payload is None:
        return None
    parts = payload.split(":")
    if parts[0] != "admin" or len(parts) < 3:
        return None
    username = parts[1]
    issued_at = int(parts[2])
    if time.time() - issued_at > settings.SESSION_MAX_AGE:
        return None
    return username


# ─── Password helpers ─────────────────────────────────────────────────────────


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode(), hashed.encode())
    except Exception:
        return False


# ─── FastAPI Dependencies ─────────────────────────────────────────────────────


def require_team_session(
    trh_session: Annotated[Optional[str], Cookie(alias=TEAM_COOKIE)] = None,
) -> None:
    if not trh_session or not verify_team_token(trh_session):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated. Please log in.",
        )


def require_admin_session(
    trh_admin_session: Annotated[Optional[str], Cookie(alias=ADMIN_COOKIE)] = None,
) -> str:
    if not trh_admin_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin authentication required.",
        )
    username = verify_admin_token(trh_admin_session)
    if not username:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin session expired or invalid.",
        )
    return username


TeamAuth = Annotated[None, Depends(require_team_session)]
AdminAuth = Annotated[str, Depends(require_admin_session)]
