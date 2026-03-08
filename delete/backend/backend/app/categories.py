"""Recognition category configuration — themes, badges, colours, subject patterns."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

CategoryKey = Literal["innovation", "individual", "leadership", "team"]


@dataclass(frozen=True)
class CategoryConfig:
    key: str
    label: str
    badge: str
    header_label: str       # e.g. "Celebrating Innovation"
    color_primary: str      # Hex
    color_secondary: str    # Hex
    color_light: str        # Light background tint
    color_bg: str           # Outer email page background
    gradient_css: str       # CSS linear-gradient (email-safe, used in preview only)
    subject_pattern: str    # May contain {recipient_short_name}
    tone: str
    banner_filename: str    # Served from /static/images/


CATEGORIES: dict[CategoryKey, CategoryConfig] = {
    "innovation": CategoryConfig(
        key="innovation",
        label="Innovation",
        badge="💡",
        header_label="Celebrating Innovation",
        color_primary="#4F46E5",
        color_secondary="#7C3AED",
        color_light="#EEF2FF",
        color_bg="#F0EFFE",
        gradient_css="linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)",
        subject_pattern="💡 Brilliant thinking, {recipient_short_name} — Innovation Recognition",
        tone="forward-looking and inventive",
        banner_filename="Innovation.png",
    ),
    "individual": CategoryConfig(
        key="individual",
        label="Individual Recognition",
        badge="⭐",
        header_label="Recognizing Excellence",
        color_primary="#059669",
        color_secondary="#047857",
        color_light="#ECFDF5",
        color_bg="#EDFCF5",
        gradient_css="linear-gradient(135deg, #059669 0%, #047857 100%)",
        subject_pattern="⭐ You're making a real difference, {recipient_short_name}",
        tone="appreciative and personally impactful",
        banner_filename="Individual Recognition.png",
    ),
    "leadership": CategoryConfig(
        key="leadership",
        label="Leadership",
        badge="🏆",
        header_label="Excellent Leadership",
        color_primary="#1D4ED8",
        color_secondary="#1E40AF",
        color_light="#EFF6FF",
        color_bg="#EBF3FE",
        gradient_css="linear-gradient(135deg, #1D4ED8 0%, #1E40AF 100%)",
        subject_pattern="🏆 Leadership that inspires — Thank you, {recipient_short_name}",
        tone="executive and strategic",
        banner_filename="Leadership.png",
    ),
    "team": CategoryConfig(
        key="team",
        label="Team Recognition",
        badge="🤝",
        header_label="Team Celebration",
        color_primary="#D97706",
        color_secondary="#B45309",
        color_light="#FFFBEB",
        color_bg="#FEF8E8",
        gradient_css="linear-gradient(135deg, #D97706 0%, #B45309 100%)",
        subject_pattern="🤝 Your team did something amazing — {recipient_short_name} & the crew",
        tone="collaborative and celebratory",
        banner_filename="RecognizingTeam.png",
    ),
}


def get_category(key: str) -> CategoryConfig:
    if key not in CATEGORIES:
        raise ValueError(f"Unknown category: {key!r}. Valid: {list(CATEGORIES)}")
    return CATEGORIES[key]  # type: ignore[index]


def _email_to_short_name(email: str) -> str:
    """holger.leister@oracle.com → Holger Leister"""
    local = email.split("@")[0]
    return " ".join(p.capitalize() for p in local.replace("_", ".").split("."))


def build_subject(
    category: CategoryConfig,
    recipient_emails: list[str],
    custom_names: str | None = None,
) -> str:
    """Generate the default subject from category pattern."""
    if custom_names:
        names = [n.strip() for n in custom_names.split(",") if n.strip()]
        first_name = names[0].split()[0] if names else "Team"
    else:
        first_name = _email_to_short_name(recipient_emails[0]).split()[0] if recipient_emails else "Team"
    return category.subject_pattern.format(
        recipient_short_name=first_name,
    )
