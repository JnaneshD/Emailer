"""Auth router — team login, admin login, logout, session check."""
from __future__ import annotations

import logging
import time
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import (
    TEAM_COOKIE,
    COOKIE_MAX_AGE,
    create_access_token,
    hash_password,
    verify_password,
    TeamAuth
)
from app.config import get_settings
from app.database import get_db
from app.models import User, OtpPending
from app.schemas import LoginRequest, SignupRequest, VerifyOtpRequest
from app.mail_engine import send_otp_email
import secrets
import string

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


def _generate_otp(length: int = 6) -> str:
    alphabet = string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))

@router.post("/signup")
async def signup(
    body: SignupRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> dict:
    _check_rate_limit(request.client.host if request.client else "unknown")
    
    # Check if user already exists
    result = await db.execute(select(User).where(User.email == body.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="User already exists.")
    
    # Generate OTP and Hash password
    otp = _generate_otp()
    hashed = hash_password(body.password)
    logger.info("Generated OTP for %s: %s", body.email, otp)

    # Upsert OtpPending
    result = await db.execute(select(OtpPending).where(OtpPending.email == body.email))
    existing_otp = result.scalar_one_or_none()
    if existing_otp:
        existing_otp.otp_code = otp
        existing_otp.hashed_password = hashed
    else:
        new_otp = OtpPending(email=body.email, hashed_password=hashed, otp_code=otp)
        db.add(new_otp)
    
    await db.commit()
    
    # Send email
    try:
        await send_otp_email(to_email=body.email, otp_code=otp)
    except Exception as e:
        logger.error("Failed to send OTP email: %s", e)
        raise HTTPException(status_code=500, detail="Failed to send OTP email. Please try again later.")

    return {"ok": True, "message": "OTP sent."}


@router.post("/verify-otp")
async def verify_otp(
    body: VerifyOtpRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> dict:
    _check_rate_limit(request.client.host if request.client else "unknown")

    result = await db.execute(select(OtpPending).where(OtpPending.email == body.email))
    pending = result.scalar_one_or_none()
    
    if not pending or pending.otp_code != body.otp:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OTP or email.")

    # Create user
    new_user = User(email=pending.email, hashed_password=pending.hashed_password, role="user")
    db.add(new_user)
    await db.delete(pending)
    await db.commit()

    return {"ok": True, "message": "User created successfully."}


@router.post("/login")
async def user_login(
    body: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> dict:
    _check_rate_limit(body.email) # rate limit based on email
    
    result = await db.execute(select(User).where(User.email == body.email))
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )
        
    token = create_access_token(user.email, user.role)
    response.set_cookie(
        TEAM_COOKIE,
        token,
        max_age=COOKIE_MAX_AGE,
        httponly=True,
        samesite="lax",
        secure=False,
    )
    logger.info("Login from %s (%s)", user.email, request.client)
    return {"ok": True, "email": user.email, "role": user.role}


@router.post("/logout")
async def user_logout(response: Response) -> dict:
    response.delete_cookie(TEAM_COOKIE)
    return {"ok": True}


@router.get("/me")
async def user_me(user_data: TeamAuth) -> dict:
    return {"authenticated": True, "email": user_data["email"], "role": user_data["role"]}
