"""Mail delivery engine — SMTP (primary) with sendmail fallback."""
from __future__ import annotations

import logging
import subprocess
from email.mime.image import MIMEImage
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr
from typing import Optional

import aiosmtplib
from jinja2 import Environment, FileSystemLoader, select_autoescape

from app.categories import CategoryConfig, get_category
from app.config import get_settings
from app.email_utils import sanitize_header_value

logger = logging.getLogger(__name__)
settings = get_settings()

import pathlib
TEMPLATES_DIR = pathlib.Path(__file__).parent / "templates"

jinja_env = Environment(
    loader=FileSystemLoader(str(TEMPLATES_DIR)),
    autoescape=select_autoescape(["html"]),
)


def render_email_html(
    *,
    category: CategoryConfig,
    sender_name: str,
    recipients: list[str],
    message: str,
    company: str,
    banner_url: str,
    custom_names: str | None = None,
) -> str:
    """Render the Jinja2 email template to an HTML string."""
    template = jinja_env.get_template("base_email.html")
    return template.render(
        category=category,
        sender_name=sender_name,
        recipients=recipients,
        message=message,
        company=company,
        banner_url=banner_url,
        custom_names=custom_names,
    )


def render_otp_email_html(
    *,
    otp_code: str,
    company: str,
) -> str:
    """Render the Jinja2 OTP email template."""
    import datetime
    template = jinja_env.get_template("otp_email.html")
    return template.render(
        otp_code=otp_code,
        company=company,
        year=datetime.datetime.now().year,
    )


def _build_message(
    *,
    subject: str,
    html_body: str,
    from_name: str,
    from_email: str,
    to_emails: list[str],
    bcc_emails: Optional[list[str]] = None,
    banner_path: Optional[str] = None,
) -> MIMEMultipart:
    msg = MIMEMultipart("mixed")
    msg["Subject"] = sanitize_header_value(subject)
    msg["From"] = formataddr((sanitize_header_value(from_name), from_email))
    msg["To"] = ", ".join(to_emails)
    if bcc_emails:
        msg["Bcc"] = ", ".join(bcc_emails)

    # "alternative" holds plain + html
    alt = MIMEMultipart("alternative")
    plain = (
        f"{subject}\n\n"
        f"From: {from_name}\n\n"
        f"Message: See HTML version of this email.\n\n"
        f"— {from_name}, {settings.COMPANY_NAME}"
    )
    alt.attach(MIMEText(plain, "plain", "utf-8"))

    # "related" wraps html + inline image together
    related = MIMEMultipart("related")
    related.attach(MIMEText(html_body, "html", "utf-8"))

    if banner_path:
        path = pathlib.Path(banner_path)
        if path.exists():
            with open(path, "rb") as f:
                img = MIMEImage(f.read())
                img.add_header("Content-ID", "<banner>")
                img.add_header("Content-Disposition", "inline", filename=path.name)
                related.attach(img)

    alt.attach(related)
    msg.attach(alt)

    return msg


async def send_via_smtp(
    *,
    subject: str,
    html_body: str,
    from_name: str,
    from_email: str,
    to_emails: list[str],
    bcc_emails: Optional[list[str]] = None,
    banner_path: Optional[str] = None,
) -> None:
    msg = _build_message(
        subject=subject,
        html_body=html_body,
        from_name=from_name,
        from_email=from_email,
        to_emails=to_emails,
        bcc_emails=bcc_emails,
        banner_path=banner_path,
    )
    all_recipients = to_emails + (bcc_emails or [])

    await aiosmtplib.send(
        msg,
        hostname=settings.SMTP_HOST,
        port=settings.SMTP_PORT,
        username=settings.SMTP_USER,
        password=settings.SMTP_PASS,
        start_tls=settings.SMTP_TLS,
        recipients=all_recipients,
    )
    logger.info("SMTP delivery OK → %s", all_recipients)


def send_via_sendmail(
    *,
    subject: str,
    html_body: str,
    from_name: str,
    from_email: str,
    to_emails: list[str],
    bcc_emails: Optional[list[str]] = None,
    banner_path: Optional[str] = None,
) -> None:
    msg = _build_message(
        subject=subject,
        html_body=html_body,
        from_name=from_name,
        from_email=from_email,
        to_emails=to_emails,
        bcc_emails=bcc_emails,
        banner_path=banner_path,
    )
    raw = msg.as_bytes()
    try:
        result = subprocess.run(
            ["/usr/sbin/sendmail", "-t"],
            input=raw,
            capture_output=True,
        )
        if result.returncode != 0:
            raise RuntimeError(
                f"sendmail exited {result.returncode}: {result.stderr.decode()}"
            )
        logger.info("sendmail delivery OK → %s", to_emails)
    except FileNotFoundError:
        logger.warning(
            "sendmail not found (Local Dev). Simulated email to %s. Subject: %s",
            to_emails, subject
        )


async def deliver_recognition(
    *,
    category_key: str,
    subject: str,
    sender_name: str,
    sender_email: str,
    recipients: list[str],
    message: str,
    bcc_sender: bool,
    # banner_url is no longer used for delivery as we use CID inline attachments
    _banner_url_unused: str | None = None,
    custom_names: str | None = None,
) -> str:
    """
    Top-level delivery function. Returns delivery_mode string.
    Raises on failure.
    """
    category = get_category(category_key)
    # CID for attachments
    # When delivering via mail, we use cid:banner
    # When rendering for live preview, we use the HTTP URL

    # 1. Locate local banner
    # Images/ is at project root
    base_dir = pathlib.Path(__file__).parent.parent.parent
    banner_path = str(base_dir / "Images" / category.banner_filename)

    html_body = render_email_html(
        category=category,
        sender_name=sender_name,
        recipients=recipients,
        message=message,
        company=settings.COMPANY_NAME,
        banner_url="cid:banner",
        custom_names=custom_names,
    )

    bcc_list = [sender_email] if bcc_sender else None

    if settings.smtp_configured:
        await send_via_smtp(
            subject=subject,
            html_body=html_body,
            from_name=f"{sender_name} via {settings.SMTP_FROM_NAME}",
            from_email="noreply@oracle.com",
            to_emails=recipients,
            bcc_emails=bcc_list,
            banner_path=banner_path,
        )
        return "smtp"
    else:
        send_via_sendmail(
            subject=subject,
            html_body=html_body,
            from_name=sender_name,
            from_email=sender_email,
            to_emails=recipients,
            bcc_emails=bcc_list,
            banner_path=banner_path,
        )
        return "sendmail"


async def send_otp_email(
    *,
    to_email: str,
    otp_code: str,
) -> None:
    """Send an OTP code securely."""
    html_body = render_otp_email_html(
        otp_code=otp_code,
        company=settings.COMPANY_NAME,
    )
    subject = f"{settings.COMPANY_NAME} - Verification Code"
    from_name = settings.SMTP_FROM_NAME or settings.COMPANY_NAME
    from_email = settings.SMTP_USER
    
    if settings.smtp_configured:
        await send_via_smtp(
            subject=subject,
            html_body=html_body,
            from_name=from_name,
            from_email="noreply@oracle.com",
            to_emails=[to_email],
            bcc_emails=None,
            banner_path=None,
        )
    else:
        send_via_sendmail(
            subject=subject,
            html_body=html_body,
            from_name=from_name,
            from_email=from_email or "noreply@oracle.com",
            to_emails=[to_email],
            bcc_emails=None,
            banner_path=None,
        )
