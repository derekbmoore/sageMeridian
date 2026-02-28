"""Story creation and retrieval endpoints."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from sage.config import settings
from sage.models import StoryRequest, StoryResponse
from sage.storage import get_storage

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/stories", tags=["stories"])


@router.post("", response_model=StoryResponse, status_code=201)
async def create_story(
    req: StoryRequest,
    sync: bool = Query(False, description="Wait for the workflow to complete"),
):
    """Create a new story. If sync=true, blocks until the story is generated."""
    from sage.workflows.client import execute_story

    try:
        result = await execute_story(
            topic=req.topic,
            context=req.context,
            diagram_type=req.diagram_type,
            include_diagram=req.include_diagram,
            include_image=req.include_image,
        )
    except Exception as exc:
        logger.exception("Story workflow failed")
        raise HTTPException(status_code=502, detail=f"Story generation failed: {exc}") from exc

    return StoryResponse(
        id=result["id"],
        title=result.get("title", ""),
        content=result.get("content", ""),
        hero_image_url=result.get("hero_image_url"),
        diagram_json=result.get("diagram_json"),
        diagram_image_url=result.get("diagram_image_url"),
        share_url=result.get("share_url", ""),
        created_at=datetime.now(timezone.utc),
    )


@router.get("", response_model=list[dict])
async def list_stories(limit: int = Query(20, ge=1, le=100)):
    """List recent stories from storage."""
    storage = get_storage()
    try:
        dirs = storage.list_files("stories")
    except Exception:
        return []

    stories: list[dict] = []
    for name in sorted(dirs, reverse=True)[:limit]:
        try:
            raw = storage.download_file(f"stories/{name}/meta.json")
            meta = json.loads(raw)
            stories.append(meta)
        except Exception:
            continue
    return stories


@router.get("/{story_id}", response_model=StoryResponse)
async def get_story(story_id: str):
    """Retrieve a complete story by ID."""
    storage = get_storage()
    try:
        meta_raw = storage.download_file(f"stories/{story_id}/meta.json")
        meta = json.loads(meta_raw)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Story not found")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    content = ""
    try:
        content = storage.download_file(f"stories/{story_id}/story.md").decode("utf-8")
    except Exception:
        pass

    diagram_json = None
    try:
        dj_raw = storage.download_file(f"stories/{story_id}/diagram.json")
        diagram_json = json.loads(dj_raw)
    except Exception:
        pass

    diagram_url = ""
    if storage.file_exists(f"stories/{story_id}/diagram.svg"):
        diagram_url = storage.get_file_url(f"stories/{story_id}/diagram.svg")

    hero_url = ""
    if storage.file_exists(f"stories/{story_id}/hero.png"):
        hero_url = storage.get_file_url(f"stories/{story_id}/hero.png")

    return StoryResponse(
        id=story_id,
        title=meta.get("title", ""),
        content=content,
        hero_image_url=hero_url or None,
        diagram_json=diagram_json,
        diagram_image_url=diagram_url or None,
        share_url=meta.get("share_url", ""),
    )


@router.get("/{story_id}/diagram")
async def get_diagram(story_id: str):
    """Return the raw Nano Banana diagram JSON."""
    storage = get_storage()
    try:
        raw = storage.download_file(f"stories/{story_id}/diagram.json")
        return json.loads(raw)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Diagram not found")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/{story_id}/assets/{filename}")
async def get_asset(story_id: str, filename: str):
    """Proxy an artifact file from storage."""
    storage = get_storage()
    path = f"stories/{story_id}/{filename}"
    try:
        data = storage.download_file(path)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Asset not found")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    content_type = "application/octet-stream"
    if filename.endswith(".svg"):
        content_type = "image/svg+xml"
    elif filename.endswith(".png"):
        content_type = "image/png"
    elif filename.endswith(".json"):
        content_type = "application/json"
    elif filename.endswith(".md"):
        content_type = "text/markdown"

    return Response(content=data, media_type=content_type)
