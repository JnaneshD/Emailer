"""Auth router — team login, admin login, logout, session check."""
from __future__ import annotations

import logging
import time
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import (
    ADMIN_COOKIE,
    TEAM_COOKIE,
    COOKIE_MAX_AGE,
    create_admin_token,
    create_team_token,
    hash_password,
    verify_password,
    verify_admin_token,
    verify_team_token,
)
from app.config import get_settings
from app.database import get_db
from app.models import AdminUser
from app.schemas import AdminLoginRequest, TeamLoginRequest

logger = logging.getLogger(__name__)
settings = get_settings()
router = APIRouter(prefix="/api/auth", tags=["auth"])

# Simple in-memory rate limiter (per-IP, per-minute)
_login_attempts: dict[str, list[float]] = {}
RATE_LIMIT = 10  # Attempts per minute
RATE_WINDOW = 60.0


def _check_rate_limit(ip: str) -> None:
    now = time.time()
    attempts = _login_attempts.get(ip, [])
    attempts = [t for t in attempts if now - t < RATE_WINDOW]
    if len(attempts) >= RATE_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please wait a minute.",
        )
    attempts.append(now)
    _login_attempts[ip] = attempts


@router.post("/login")
async def team_login(body: TeamLoginRequest, request: Request, response: Response) -> dict:
    _check_rate_limit(request.client.host if request.client else "unknown")
    if body.password != settings.RECOG_APP_PASSWORD:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password.",
        )
    token = create_team_token()
    response.set_cookie(
        TEAM_COOKIE,
        token,
        max_age=COOKIE_MAX_AGE,
        httponly=True,
        samesite="lax",
        secure=False,  # Set to True in production with HTTPS
    )
    logger.info("Team login from %s", request.client)
    return {"ok": True, "message": "Logged in successfully."}


@router.post("/logout")
async def team_logout(response: Response) -> dict:
    response.delete_cookie(TEAM_COOKIE)
    return {"ok": True}


@router.get("/me")
async def team_me(request: Request) -> dict:
    token = request.cookies.get(TEAM_COOKIE)
    if not token or not verify_team_token(token):
        raise HTTPException(status_code=401, detail="Not authenticated.")
    return {"authenticated": True, "role": "user"}


# ─── Admin ────────────────────────────────────────────────────────────────────


@router.post("/admin/login")
async def admin_login(
    body: AdminLoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> dict:
    _check_rate_limit(f"admin:{request.client.host if request.client else 'unknown'}")
    result = await db.execute(select(AdminUser).where(AdminUser.username == body.username))
    user = result.scalar_one_or_none()
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin credentials.",
        )
    token = create_admin_token(user.username)
    response.set_cookie(
        ADMIN_COOKIE,
        token,
        max_age=COOKIE_MAX_AGE,
        httponly=True,
        samesite="lax",
        secure=False,
    )
    logger.info("Admin login: %s from %s", user.username, request.client)
    return {"ok": True, "username": user.username}


@router.post("/admin/logout")
async def admin_logout(response: Response) -> dict:
    response.delete_cookie(ADMIN_COOKIE)
    return {"ok": True}


@router.get("/admin/me")
async def admin_me(request: Request) -> dict:
    token = request.cookies.get(ADMIN_COOKIE)
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    username = verify_admin_token(token)
    if not username:
        raise HTTPException(status_code=401, detail="Session expired.")
    return {"authenticated": True, "role": "admin", "username": username}
