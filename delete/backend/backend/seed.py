"""Seed data script — inserts sample recognitions for testing."""
from __future__ import annotations

import asyncio
import json
import random
from datetime import datetime, timedelta, timezone

import sys
import pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))

from app.database import AsyncSessionLocal, init_db
from app.models import Recognition

CATEGORIES = ["innovation", "individual", "leadership", "team"]

SENDERS = [
    ("Alice Johnson", "alice.johnson@oracle.com"),
    ("Bob Chen", "bob.chen@oracle.com"),
    ("Carol Smith", "carol.smith@oracle.com"),
    ("David Park", "david.park@oracle.com"),
    ("Eva Martinez", "eva.martinez@oracle.com"),
]

RECIPIENTS = [
    "james.wilson@oracle.com", "sarah.davis@oracle.com",
    "michael.brown@oracle.com", "jennifer.lee@oracle.com",
    "robert.taylor@oracle.com", "linda.white@oracle.com",
    "william.harris@oracle.com", "patricia.martin@oracle.com",
]

MESSAGES = {
    "innovation": [
        "Your creative approach to the Q4 planning system saved us 40% in processing time. Truly innovative thinking!",
        "The new automation pipeline you designed is a game-changer. Your forward-thinking mindset sets the bar for us all.",
    ],
    "individual": [
        "Your dedication and attention to detail on the client presentation were outstanding. Thank you for going above and beyond!",
        "You consistently deliver exceptional results and inspire everyone around you. We are truly lucky to have you on the team.",
    ],
    "leadership": [
        "Your strategic vision and calm leadership during the system migration were exemplary. The entire team felt supported.",
        "You lead by example every day. Your executive presence and sound decision-making are exactly what our organization needs.",
    ],
    "team": [
        "The cross-functional collaboration your team demonstrated in the product launch was extraordinary. You all crushed it!",
        "Outstanding teamwork on the client delivery. The way the team rallied together under pressure was truly inspiring.",
    ],
}

SUBJECTS = {
    "innovation": "Acme Corp Innovation Spotlight: {name}",
    "individual": "Well Done, {name}! 🌟",
    "leadership": "Leadership Excellence Recognition — {name}",
    "team": "Team Kudos: Outstanding Collaboration 👏",
}


async def seed() -> None:
    await init_db()
    async with AsyncSessionLocal() as session:
        for i in range(30):
            category = random.choice(CATEGORIES)
            sender = random.choice(SENDERS)
            recipients = random.sample(RECIPIENTS, random.randint(1, 3))
            days_ago = random.randint(0, 30)
            created = datetime.now(timezone.utc) - timedelta(days=days_ago, hours=random.randint(0, 23))
            short_name = recipients[0].split("@")[0].replace(".", " ").title()
            subject = SUBJECTS[category].format(name=short_name)

            rec = Recognition(
                sender_name=sender[0],
                sender_email=sender[1],
                recipients=json.dumps(recipients),
                category=category,
                message=random.choice(MESSAGES[category]),
                subject=subject,
                bcc_sender=0,
                delivery_status=random.choice(["sent", "sent", "sent", "failed"]),
                delivery_mode="smtp",
                created_at=created,
            )
            session.add(rec)

        await session.commit()
        print("✅ Seeded 30 sample recognitions.")


if __name__ == "__main__":
    asyncio.run(seed())
