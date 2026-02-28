"""Temporal activities for the story-generation pipeline."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from typing import Any

from temporalio import activity

from sage.config import settings
from sage.llm.base import SAGE_SYSTEM_PROMPT

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Input / output dataclasses
# ---------------------------------------------------------------------------


@dataclass
class GenerateStoryInput:
    topic: str
    context: str | None = None
    provider_name: str = "anthropic"


@dataclass
class GenerateDiagramInput:
    topic: str
    diagram_type: str = "architecture"
    story_context: str = ""
    provider_name: str = "anthropic"


@dataclass
class RenderDiagramInput:
    diagram_json: dict[str, Any] | None = None


@dataclass
class GenerateHeroImageInput:
    topic: str
    story_context: str = ""
    diagram_spec: dict[str, Any] | None = None
    provider_name: str = "anthropic"


@dataclass
class SaveArtifactsInput:
    story_id: str = ""
    title: str = ""
    story_markdown: str = ""
    diagram_json: dict[str, Any] | None = None
    diagram_svg: str = ""
    hero_image_bytes: bytes | None = None


# ---------------------------------------------------------------------------
# Helper: resolve provider
# ---------------------------------------------------------------------------


def _resolve_provider(provider_name: str):
    from sage.llm.providers import get_provider

    key_map = {
        "anthropic": settings.ANTHROPIC_API_KEY,
        "openai": settings.OPENAI_API_KEY,
        "vertex": settings.GEMINI_API_KEY,
        "foundry": settings.AZURE_FOUNDRY_API_KEY,
    }
    api_key = key_map.get(provider_name) or ""
    kwargs: dict[str, Any] = {}
    if provider_name == "vertex":
        kwargs["project"] = settings.GOOGLE_CLOUD_PROJECT
        kwargs["location"] = settings.GOOGLE_CLOUD_LOCATION
    elif provider_name == "foundry":
        kwargs["endpoint"] = settings.AZURE_FOUNDRY_ENDPOINT
    return get_provider(provider_name, api_key=api_key, **kwargs)


# ---------------------------------------------------------------------------
# Activities
# ---------------------------------------------------------------------------


@activity.defn
async def generate_story_activity(inp: GenerateStoryInput) -> str:
    activity.logger.info("Generating story for topic: %s", inp.topic)
    provider = _resolve_provider(inp.provider_name)
    story = await provider.generate_story(inp.topic, inp.context, SAGE_SYSTEM_PROMPT)
    activity.logger.info("Story generated (%d chars)", len(story))
    return story


@activity.defn
async def generate_diagram_activity(inp: GenerateDiagramInput) -> dict[str, Any]:
    activity.logger.info("Generating %s diagram for: %s", inp.diagram_type, inp.topic)
    provider = _resolve_provider(inp.provider_name)
    spec = await provider.generate_diagram_spec(inp.topic, inp.diagram_type, inp.story_context)

    from sage.models import NanoBananaSchema

    try:
        NanoBananaSchema.model_validate(spec)
    except Exception as exc:
        activity.logger.warning("Diagram spec validation failed, using fallback: %s", exc)
        spec = _fallback_diagram(inp.topic, inp.diagram_type)

    return spec


@activity.defn
async def render_diagram_activity(inp: RenderDiagramInput) -> str:
    if not inp.diagram_json:
        return ""
    activity.logger.info("Rendering diagram to SVG")
    from sage.renderer import render_to_svg

    return render_to_svg(inp.diagram_json)


@activity.defn
async def generate_hero_image_activity(inp: GenerateHeroImageInput) -> bytes | None:
    activity.logger.info("Generating hero image")
    provider = _resolve_provider(inp.provider_name)
    try:
        img_prompt = await provider.generate_image_prompt(
            inp.topic, inp.story_context, inp.diagram_spec
        )
        image_bytes = await provider.generate_image(img_prompt)
        if image_bytes:
            activity.logger.info("Hero image generated (%d bytes)", len(image_bytes))
            return image_bytes
    except Exception:
        activity.logger.exception("Image generation failed")

    if inp.diagram_spec:
        activity.logger.info("Falling back to diagram PNG as hero image")
        from sage.renderer import render_to_png

        return render_to_png(inp.diagram_spec)

    return _placeholder_image()


@activity.defn
async def save_artifacts_activity(inp: SaveArtifactsInput) -> dict[str, Any]:
    from sage.storage import get_storage

    activity.logger.info("Saving artifacts for story %s", inp.story_id)
    storage = get_storage()
    base_dir = f"stories/{inp.story_id}"
    assets: list[str] = []

    story_url = storage.upload_file(
        f"{base_dir}/story.md",
        inp.story_markdown.encode("utf-8"),
        "text/markdown",
    )
    assets.append(story_url)

    diagram_svg_url = ""
    if inp.diagram_json:
        dj_url = storage.upload_file(
            f"{base_dir}/diagram.json",
            json.dumps(inp.diagram_json, indent=2).encode("utf-8"),
            "application/json",
        )
        assets.append(dj_url)

    if inp.diagram_svg:
        diagram_svg_url = storage.upload_file(
            f"{base_dir}/diagram.svg",
            inp.diagram_svg.encode("utf-8"),
            "image/svg+xml",
        )
        assets.append(diagram_svg_url)

    hero_image_url = ""
    if inp.hero_image_bytes:
        hero_image_url = storage.upload_file(
            f"{base_dir}/hero.png",
            inp.hero_image_bytes,
            "image/png",
        )
        assets.append(hero_image_url)

    meta = {
        "id": inp.story_id,
        "title": inp.title,
        "assets": assets,
        "share_url": f"{settings.API_URL}/s/{inp.story_id}",
    }
    storage.upload_file(
        f"{base_dir}/meta.json",
        json.dumps(meta, indent=2).encode("utf-8"),
        "application/json",
    )

    return {
        "story_url": story_url,
        "diagram_svg_url": diagram_svg_url,
        "hero_image_url": hero_image_url,
        "share_url": meta["share_url"],
        "assets": assets,
    }


# ---------------------------------------------------------------------------
# Fallbacks
# ---------------------------------------------------------------------------


def _fallback_diagram(topic: str, diagram_type: str) -> dict[str, Any]:
    """Minimal valid Nano Banana diagram when LLM output is unparseable."""
    return {
        "title": topic,
        "type": diagram_type if diagram_type in ("architecture", "flowchart", "mindmap", "sequence", "timeline") else "architecture",
        "theme": "dark",
        "nodes": [
            {"id": "center", "label": topic, "type": "hexagon", "color": "#818cf8"},
        ],
        "edges": [],
    }


def _placeholder_image() -> bytes:
    """Tiny 1x1 transparent PNG as ultimate fallback."""
    from PIL import Image
    import io

    img = Image.new("RGBA", (800, 400), color=(15, 23, 42, 255))
    from PIL import ImageDraw

    draw = ImageDraw.Draw(img)
    draw.text((400, 200), "Sage Meridian", fill=(248, 250, 252), anchor="mm")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()
