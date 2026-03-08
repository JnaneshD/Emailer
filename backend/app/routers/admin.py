"""Admin analytics router — stats, charts, activity, CSV export."""
from __future__ import annotations

import csv
import io
import json
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import AdminAuth
from app.database import get_db
from app.models import Recognition
from app.schemas import (
    AdminAnalyticsResponse,
    DashboardStats,
    RecipientStat,
    RecognitionResponse,
    SenderStat,
    TimeSeriesPoint,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


@router.get("/analytics", response_model=AdminAnalyticsResponse)
async def get_analytics(
    _: AdminAuth,
    db: AsyncSession = Depends(get_db),
) -> AdminAnalyticsResponse:
    result = await db.execute(select(Recognition).order_by(desc(Recognition.created_at)))
    rows = result.scalars().all()

    now = _utcnow()
    week_ago = now - timedelta(days=7)
    month_ago = now - timedelta(days=30)

    total = len(rows)
    this_week = sum(1 for r in rows if r.created_at.replace(tzinfo=timezone.utc) >= week_ago)
    this_month = sum(1 for r in rows if r.created_at.replace(tzinfo=timezone.utc) >= month_ago)

    # Unique recipients (across all records)
    all_recipients: list[str] = []
    for r in rows:
        all_recipients.extend(r.recipients_list)
    unique_recipients = len(set(all_recipients))

    # By category
    by_category: dict[str, int] = Counter(r.category for r in rows)

    # By status
    by_status: dict[str, int] = Counter(r.delivery_status for r in rows)

    # Top senders
    sender_counts: dict[tuple, int] = Counter(
        (r.sender_email, r.sender_name) for r in rows
    )
    top_senders = [
        SenderStat(sender_email=k[0], sender_name=k[1], count=v)
        for k, v in sorted(sender_counts.items(), key=lambda x: -x[1])[:10]
    ]

    # Top recipients
    recipient_counts: Counter = Counter(all_recipients)
    top_recipients = [
        RecipientStat(recipient=k, count=v)
        for k, v in recipient_counts.most_common(10)
    ]

    # Time series (daily, last 30 days)
    daily: dict[str, int] = defaultdict(int)
    for r in rows:
        dt = r.created_at.replace(tzinfo=timezone.utc)
        if dt >= month_ago:
            daily[dt.strftime("%Y-%m-%d")] += 1

    # Fill in zeros for missing days
    time_series: list[TimeSeriesPoint] = []
    for i in range(30):
        day = (now - timedelta(days=29 - i)).strftime("%Y-%m-%d")
        time_series.append(TimeSeriesPoint(date=day, count=daily.get(day, 0)))

    return AdminAnalyticsResponse(
        stats=DashboardStats(
            total=total,
            this_week=this_week,
            this_month=this_month,
            unique_recipients=unique_recipients,
            by_category=dict(by_category),
            by_status=dict(by_status),
        ),
        top_senders=top_senders,
        top_recipients=top_recipients,
        time_series=time_series,
    )


@router.get("/activity", response_model=list[RecognitionResponse])
async def get_activity(
    _: AdminAuth,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    category: str | None = Query(None),
    sender_email: str | None = Query(None),
    date_from: str | None = Query(None),
    date_to: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
) -> list[RecognitionResponse]:
    query = select(Recognition).order_by(desc(Recognition.created_at))

    if category:
        query = query.where(Recognition.category == category)
    if sender_email:
        query = query.where(Recognition.sender_email.ilike(f"%{sender_email}%"))
    if date_from:
        query = query.where(Recognition.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        query = query.where(Recognition.created_at <= datetime.fromisoformat(date_to))

    query = query.limit(page_size).offset((page - 1) * page_size)
    result = await db.execute(query)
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


@router.get("/export/csv")
async def export_csv(_: AdminAuth, db: AsyncSession = Depends(get_db)) -> StreamingResponse:
    result = await db.execute(select(Recognition).order_by(desc(Recognition.created_at)))
    rows = result.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "id", "sender_name", "sender_email", "recipients",
        "category", "message", "subject", "bcc_sender",
        "created_at", "delivery_status", "delivery_mode",
    ])
    for r in rows:
        writer.writerow([
            r.id, r.sender_name, r.sender_email,
            "; ".join(r.recipients_list),
            r.category, r.message, r.subject,
            bool(r.bcc_sender), r.created_at.isoformat(),
            r.delivery_status, r.delivery_mode,
        ])

    output.seek(0)
    filename = f"recognitions_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
