"""FastAPI application entry point."""
from __future__ import annotations

import logging
import pathlib
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import init_db
from app.routers import admin, auth, recognitions

# ─── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)
settings = get_settings()

# ─── Images / static ──────────────────────────────────────────────────────────
# The Images folder is at ../../Images relative to backend/app/main.py
BASE_DIR = pathlib.Path(__file__).parent.parent.parent  # project root
IMAGES_DIR = BASE_DIR / "Images"


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting Team Recognition Hub — %s", settings.COMPANY_NAME)
    await init_db()
    await _ensure_admin_user()
    yield
    logger.info("Shutting down.")


async def _ensure_admin_user() -> None:
    """Create the admin user from env if it doesn't exist yet."""
    from sqlalchemy import select
    from app.auth import hash_password
    from app.database import AsyncSessionLocal
    from app.models import User

    # We use RECOG_ADMIN_USER as the email for the admin account
    admin_email = settings.RECOG_ADMIN_USER
    if not admin_email.strip():
        return

    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(User).where(User.email == admin_email)
        )
        existing = result.scalar_one_or_none()
        if not existing:
            admin = User(
                email=admin_email,
                hashed_password=hash_password(settings.RECOG_ADMIN_PASSWORD),
                role="admin"
            )
            session.add(admin)
            await session.commit()
            logger.info("Admin user '%s' created.", admin_email)


# ─── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="Team Recognition Hub API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# CORS — allow the Vite dev server and the production VM domain
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://phoenix687254.dev3sub2phx.databasede3phx.oraclevcn.com",
        "https://phoenix687254.dev3sub2phx.databasede3phx.oraclevcn.com"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount the Images directory as static files
if IMAGES_DIR.exists():
    app.mount("/static/images", StaticFiles(directory=str(IMAGES_DIR)), name="images")
    logger.info("Serving images from %s", IMAGES_DIR)

# ─── Routers ──────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(recognitions.router)
app.include_router(admin.router)


# ─── Health check ─────────────────────────────────────────────────────────────
@app.get("/api/health")
async def health() -> dict:
    return {"status": "ok", "company": settings.COMPANY_NAME}


# ─── Global error handler ─────────────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please try again."},
    )
