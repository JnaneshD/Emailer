"""Pydantic schemas for request/response validation."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


# ─── Auth ─────────────────────────────────────────────────────────────────────


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)


class VerifyOtpRequest(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6)


# ─── Recognition ──────────────────────────────────────────────────────────────


class RecognitionCreate(BaseModel):
    sender_name: str = Field(..., min_length=1, max_length=200)
    recipients_raw: str = Field(..., description="Comma/newline separated email addresses")
    category: str = Field(..., pattern="^(innovation|individual|leadership|team)$")
    message: str = Field(..., min_length=1, max_length=900)
    subject: Optional[str] = Field(None, max_length=500)
    bcc_sender: bool = False
    custom_names: Optional[str] = Field(
        None,
        max_length=500,
        description="Comma-separated display names for recipients (mandatory for team category)",
    )

    @field_validator("message")
    @classmethod
    def sanitize_message(cls, v: str) -> str:
        return v.strip()

    @field_validator("sender_name")
    @classmethod
    def sanitize_name(cls, v: str) -> str:
        return v.strip()



class EmailValidationResult(BaseModel):
    valid: list[str]
    invalid: list[str]


class RecognitionResponse(BaseModel):
    id: int
    sender_name: str
    sender_email: str
    recipients: list[str]
    category: str
    message: str
    subject: str
    bcc_sender: bool
    created_at: datetime
    delivery_status: str
    delivery_mode: str
    error_detail: Optional[str] = None

    model_config = {"from_attributes": True}


# ─── Admin Analytics ──────────────────────────────────────────────────────────


class DashboardStats(BaseModel):
    total: int
    this_week: int
    this_month: int
    unique_recipients: int
    by_category: dict[str, int]
    by_status: dict[str, int]


class SenderStat(BaseModel):
    sender_email: str
    sender_name: str
    count: int


class RecipientStat(BaseModel):
    recipient: str
    count: int


class TimeSeriesPoint(BaseModel):
    date: str
    count: int


class AdminAnalyticsResponse(BaseModel):
    stats: DashboardStats
    top_senders: list[SenderStat]
    top_recipients: list[RecipientStat]
    time_series: list[TimeSeriesPoint]
