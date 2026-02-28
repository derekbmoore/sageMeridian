"""Share / short-link endpoints for public story access."""

from __future__ import annotations

import json
import logging

from fastapi import APIRouter, HTTPException
from fastapi.responses import RedirectResponse

from sage.config import settings
from sage.storage import get_storage

logger = logging.getLogger(__name__)

router = APIRouter(tags=["share"])


@router.get("/api/share/{story_id}")
async def get_share_metadata(story_id: str):
    """Return share metadata for embedding / social previews."""
    storage = get_storage()
    try:
        raw = storage.download_file(f"stories/{story_id}/meta.json")
        meta = json.loads(raw)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Story not found")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    hero_url = ""
    if storage.file_exists(f"stories/{story_id}/hero.png"):
        hero_url = storage.get_file_url(f"stories/{story_id}/hero.png")

    return {
        "story_id": story_id,
        "title": meta.get("title", ""),
        "preview_image": hero_url,
        "share_url": meta.get("share_url", f"{settings.API_URL}/s/{story_id}"),
        "assets": meta.get("assets", []),
    }


@router.get("/s/{short_id}")
async def short_url_redirect(short_id: str):
    """Redirect a short link to the frontend story page."""
    storage = get_storage()
    if not storage.file_exists(f"stories/{short_id}/meta.json"):
        raise HTTPException(status_code=404, detail="Story not found")

    frontend_url = settings.API_URL.replace("/api", "").rstrip("/")
    return RedirectResponse(url=f"{frontend_url}/stories/{short_id}", status_code=302)
