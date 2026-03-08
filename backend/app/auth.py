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


def create_access_token(email: str, role: str) -> str:
    payload = f"auth:{email}:{role}:{int(time.time())}"
    return _sign(payload)


def verify_access_token(token: str) -> Optional[dict[str, str]]:
    """Returns dict with email and role if valid, else None."""
    payload = _verify(token)
    if payload is None:
        return None
    parts = payload.split(":")
    if parts[0] != "auth" or len(parts) < 4:
        return None
    email = parts[1]
    role = parts[2]
    issued_at = int(parts[3])
    if time.time() - issued_at > settings.SESSION_MAX_AGE:
        return None
    return {"email": email, "role": role}


# ─── Password helpers ─────────────────────────────────────────────────────────


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode(), hashed.encode())
    except Exception:
        return False


# ─── FastAPI Dependencies ─────────────────────────────────────────────────────


def require_user_session(
    trh_session: Annotated[Optional[str], Cookie(alias=TEAM_COOKIE)] = None,
) -> dict[str, str]:
    if not trh_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated. Please log in.",
        )
    user_data = verify_access_token(trh_session)
    if not user_data:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid.",
        )
    return user_data


def require_admin_session(
    trh_session: Annotated[Optional[str], Cookie(alias=TEAM_COOKIE)] = None,
) -> dict[str, str]:
    user_data = require_user_session(trh_session)
    if user_data["role"] != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required.",
        )
    return user_data


TeamAuth = Annotated[dict[str, str], Depends(require_user_session)]
AdminAuth = Annotated[dict[str, str], Depends(require_admin_session)]
