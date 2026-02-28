"""FastAPI application entry point for Sage Meridian."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from sage.config import settings

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown hook — pre-warms the Temporal client."""
    logger.info("Sage Meridian starting — connecting to Temporal at %s", settings.TEMPORAL_HOST)
    try:
        from sage.workflows.client import get_client, reset_client

        await get_client()
        logger.info("Temporal client connected")
    except Exception:
        logger.warning("Temporal unavailable — story creation will fail until it's reachable")

    yield

    try:
        from sage.workflows.client import reset_client

        await reset_client()
    except Exception:
        pass
    logger.info("Sage Meridian shutting down")


app = FastAPI(
    title="Sage Meridian",
    description="The Chief Storyteller — transforms technical topics into compelling narratives",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- Routers ----------------------------------------------------------------

from sage.routes.admin import router as admin_router  # noqa: E402
from sage.routes.share import router as share_router  # noqa: E402
from sage.routes.stories import router as stories_router  # noqa: E402

app.include_router(stories_router)
app.include_router(admin_router)
app.include_router(share_router)

# ---- Static files (local-only fallback) -------------------------------------

assets_dir = Path(settings.LOCAL_ASSETS_DIR)
assets_dir.mkdir(parents=True, exist_ok=True)
app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")


# ---- Health check -----------------------------------------------------------


@app.get("/health", tags=["system"])
async def health():
    temporal_ok = False
    try:
        from sage.workflows.client import get_client

        client = await get_client()
        temporal_ok = client is not None
    except Exception:
        pass

    return {
        "status": "healthy",
        "version": "0.1.0",
        "temporal": "connected" if temporal_ok else "unavailable",
    }


@app.get("/", tags=["system"])
async def root():
    return {
        "service": "Sage Meridian",
        "version": "0.1.0",
        "docs": "/docs",
    }
