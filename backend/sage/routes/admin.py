"""Admin panel endpoints — provider management and story administration."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from sage.auth import get_current_admin, login
from sage.config import settings
from sage.models import AdminLogin, ProviderConfig
from sage.storage import get_storage

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin", tags=["admin"])

_PROVIDERS_FILE = Path(settings.LOCAL_ASSETS_DIR) / "providers.json"


def _load_providers() -> dict[str, Any]:
    if _PROVIDERS_FILE.exists():
        return json.loads(_PROVIDERS_FILE.read_text())
    return {}


def _save_providers(data: dict[str, Any]) -> None:
    _PROVIDERS_FILE.parent.mkdir(parents=True, exist_ok=True)
    _PROVIDERS_FILE.write_text(json.dumps(data, indent=2))


def _mask_key(key: str) -> str:
    if len(key) <= 8:
        return "****"
    return key[:4] + "…" + key[-4:]


@router.post("/login")
async def admin_login(body: AdminLogin):
    """Authenticate with the admin secret key and receive a JWT."""
    token = login(body.secret_key)
    return {"access_token": token, "token_type": "bearer"}


@router.get("/providers")
async def list_providers(_admin: dict = Depends(get_current_admin)):
    """Return configured LLM providers with masked API keys."""
    providers = _load_providers()
    safe: list[dict[str, Any]] = []
    for name, cfg in providers.items():
        safe.append({
            "provider": name,
            "api_key": _mask_key(cfg.get("api_key", "")),
            "extra_config": cfg.get("extra_config"),
        })

    built_in = {
        "anthropic": settings.ANTHROPIC_API_KEY,
        "openai": settings.OPENAI_API_KEY,
        "vertex": settings.GEMINI_API_KEY,
        "foundry": settings.AZURE_FOUNDRY_API_KEY,
    }
    existing_names = {s["provider"] for s in safe}
    for name, key in built_in.items():
        if name not in existing_names and key:
            safe.append({
                "provider": name,
                "api_key": _mask_key(key),
                "extra_config": None,
                "source": "env",
            })

    return safe


@router.put("/providers/{name}")
async def update_provider(
    name: str,
    body: ProviderConfig,
    _admin: dict = Depends(get_current_admin),
):
    """Add or update an LLM provider configuration."""
    providers = _load_providers()
    providers[name] = {
        "provider": body.provider,
        "api_key": body.api_key,
        "extra_config": body.extra_config,
    }
    _save_providers(providers)
    return {"status": "updated", "provider": name}


@router.get("/stories")
async def list_admin_stories(
    limit: int = 50,
    _admin: dict = Depends(get_current_admin),
):
    """List all stories with full admin metadata."""
    storage = get_storage()
    try:
        dirs = storage.list_files("stories")
    except Exception:
        return []

    stories: list[dict[str, Any]] = []
    for name in sorted(dirs, reverse=True)[:limit]:
        try:
            raw = storage.download_file(f"stories/{name}/meta.json")
            meta = json.loads(raw)
            meta["storage_path"] = f"stories/{name}"
            stories.append(meta)
        except Exception:
            stories.append({"id": name, "error": "metadata unreadable"})
    return stories


@router.delete("/stories/{story_id}")
async def delete_story(
    story_id: str,
    _admin: dict = Depends(get_current_admin),
):
    """Delete a story and its artifacts."""
    storage = get_storage()
    base = f"stories/{story_id}"

    if not storage.file_exists(f"{base}/meta.json"):
        raise HTTPException(status_code=404, detail="Story not found")

    deleted: list[str] = []
    for filename in ("meta.json", "story.md", "diagram.json", "diagram.svg", "hero.png"):
        path = f"{base}/{filename}"
        try:
            if storage.file_exists(path):
                if storage._share_client:
                    storage._share_client.get_file_client(path).delete_file()
                else:
                    fp = storage._local_root / path
                    if fp.exists():
                        fp.unlink()
                deleted.append(filename)
        except Exception:
            logger.warning("Could not delete %s", path)

    return {"status": "deleted", "story_id": story_id, "deleted_files": deleted}
