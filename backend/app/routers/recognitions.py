"""Recognitions router — send, list, validate, preview."""
from __future__ import annotations

import json
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import TeamAuth
from app.categories import build_subject, get_category
from app.config import get_settings
from app.database import get_db
from app.email_utils import parse_recipients
from app.mail_engine import deliver_recognition
from app.models import Recognition
from app.schemas import (
    EmailValidationResult,
    RecognitionCreate,
    RecognitionResponse,
)

logger = logging.getLogger(__name__)
settings = get_settings()
router = APIRouter(prefix="/api/recognitions", tags=["recognitions"])

# Per-session send rate limit tracker (IP → list of timestamps)
_send_timestamps: dict[str, list] = {}


def _check_send_rate(ip: str) -> None:
    import time
    now = time.time()
    window = 60.0
    attempts = _send_timestamps.get(ip, [])
    attempts = [t for t in attempts if now - t < window]
    if len(attempts) >= settings.RATE_LIMIT_PER_MINUTE:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit: max {settings.RATE_LIMIT_PER_MINUTE} sends per minute.",
        )
    attempts.append(now)
    _send_timestamps[ip] = attempts


def _banner_url(request: Request, filename: str) -> str:
    base = str(request.base_url).rstrip("/")
    return f"{base}/static/images/{filename}"


@router.post("/validate-emails", response_model=EmailValidationResult)
async def validate_emails(
    body: dict,
    _: TeamAuth,
) -> EmailValidationResult:
    """Live email validation endpoint for the recipient chip UI."""
    raw = body.get("raw", "")
    valid, invalid = parse_recipients(raw)
    return EmailValidationResult(valid=valid, invalid=invalid)


@router.get("/subject-preview")
async def preview_subject(
    category: str,
    recipient_email: str,
    _: TeamAuth,
) -> dict:
    """Return auto-generated subject for a given category + recipient."""
    try:
        cat = get_category(category)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    subject = build_subject(cat, recipient_email, settings.COMPANY_NAME)
    return {"subject": subject}


@router.post("/send", response_model=RecognitionResponse, status_code=status.HTTP_201_CREATED)
async def send_recognition(
    body: RecognitionCreate,
    request: Request,
    auth: TeamAuth,
    db: AsyncSession = Depends(get_db),
) -> RecognitionResponse:
    client_ip = request.client.host if request.client else "unknown"
    _check_send_rate(client_ip)

    # Parse + validate recipients
    valid_emails, invalid_emails = parse_recipients(body.recipients_raw)
    if invalid_emails:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "message": "Some email addresses are invalid.",
                "invalid": invalid_emails,
            },
        )
    if not valid_emails:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No valid email recipients provided.",
        )
    if len(valid_emails) > settings.MAX_RECIPIENTS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Too many recipients. Maximum is {settings.MAX_RECIPIENTS}.",
        )

    # Deduplicate BCC (don't add sender if already in recipients)
    if body.bcc_sender and auth["email"].lower() in [e.lower() for e in valid_emails]:
        bcc_sender = False
    else:
        bcc_sender = body.bcc_sender

    # Category + subject
    try:
        category = get_category(body.category)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    subject = body.subject or build_subject(
        category, valid_emails, body.custom_names
    )

    banner_url = _banner_url(request, category.banner_filename)
    # Persist to DB
    rec = Recognition(
        sender_name=body.sender_name,
        sender_email=auth["email"],
        recipients=json.dumps(valid_emails),
        category=body.category,
        message=body.message,
        subject=subject,
        bcc_sender=int(bcc_sender),
        delivery_status="pending",
    )
    db.add(rec)
    await db.flush()  # Get ID before committing

    # Deliver
    try:
        mode = await deliver_recognition(
            category_key=body.category,
            subject=subject,
            sender_name=body.sender_name,
            sender_email=auth["email"],
            recipients=valid_emails,
            message=body.message,
            bcc_sender=bcc_sender,
            _banner_url_unused=banner_url,
            custom_names=body.custom_names,
        )
        rec.delivery_status = "sent"
        rec.delivery_mode = mode
    except Exception as exc:
        logger.exception("Delivery failed for recognition id=%s", rec.id)
        rec.delivery_status = "failed"
        rec.delivery_mode = "failed"
        rec.error_detail = str(exc)[:500]
        # Still commit the record but return error
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Recognition saved but delivery failed: {exc}",
        )

    logger.info(
        "Recognition sent: id=%s category=%s recipients=%s",
        rec.id, body.category, valid_emails,
    )
    await db.commit()
    await db.refresh(rec)
    return RecognitionResponse(
        id=rec.id,
        sender_name=rec.sender_name,
        sender_email=rec.sender_email,
        recipients=valid_emails,
        category=rec.category,
        message=rec.message,
        subject=rec.subject,
        bcc_sender=bool(rec.bcc_sender),
        created_at=rec.created_at,
        delivery_status=rec.delivery_status,
        delivery_mode=rec.delivery_mode,
        error_detail=rec.error_detail,
    )


@router.get("/history", response_model=list[RecognitionResponse])
async def list_history(
    page: int = 1,
    page_size: int = 20,
    _: TeamAuth = None,
    db: AsyncSession = Depends(get_db),
) -> list[RecognitionResponse]:
    offset = (page - 1) * page_size
    result = await db.execute(
        select(Recognition)
        .order_by(desc(Recognition.created_at))
        .limit(page_size)
        .offset(offset)
    )
    rows = result.scalars().all()
    return [
        RecognitionResponse(
            id=r.id,
            sender_name=r.sender_name,
            sender_email=r.sender_email,
            recipients=r.recipients_list,
            category=r.category,
            message=r.message,
            subject=r.subject,
            bcc_sender=bool(r.bcc_sender),
            created_at=r.created_at,
            delivery_status=r.delivery_status,
            delivery_mode=r.delivery_mode,
            error_detail=r.error_detail,
        )
        for r in rows
    ]


@router.get("/preview-html")
async def preview_html(
    category: str,
    sender_name: str,
    message: str,
    request: Request,
    _: TeamAuth,
    recipients_raw: str = "",
    custom_names: str = "",
) -> dict:
    """Return rendered HTML preview for the live preview panel."""
    from app.mail_engine import render_email_html
    try:
        cat = get_category(category)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Use whatever valid recipients are in the form; fall back to placeholder
    if recipients_raw.strip():
        valid, _ = parse_recipients(recipients_raw)
        recipients = valid if valid else ["you@oracle.com"]
    else:
        recipients = ["you@oracle.com"]

    html = render_email_html(
        category=cat,
        sender_name=sender_name or "Preview Sender",
        recipients=recipients,
        message=message or "Your recognition message will appear here.",
        company=settings.COMPANY_NAME,
        banner_url=_banner_url(request, cat.banner_filename),
        custom_names=custom_names or None,
    )
    return {"html": html}
