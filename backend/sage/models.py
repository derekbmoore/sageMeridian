"""Pydantic models for Sage Meridian."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Story
# ---------------------------------------------------------------------------

class StoryRequest(BaseModel):
    topic: str
    context: str | None = None
    include_diagram: bool = True
    include_image: bool = True
    diagram_type: str = "architecture"
    voice_mode: bool = False


class StoryResponse(BaseModel):
    id: str
    title: str
    content: str
    hero_image_url: str | None = None
    diagram_json: dict[str, Any] | None = None
    diagram_image_url: str | None = None
    share_url: str = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# ---------------------------------------------------------------------------
# Nano Banana diagram schema
# ---------------------------------------------------------------------------

class NanoBananaNode(BaseModel):
    id: str
    label: str
    type: str = "rect"
    color: str | None = None
    icon: str | None = None
    group: str | None = None
    meta: dict[str, Any] | None = None


class NanoBananaEdge(BaseModel):
    source: str
    target: str
    label: str | None = None
    style: str = "solid"
    color: str | None = None
    animated: bool = False


class NanoBananaGroup(BaseModel):
    id: str
    label: str
    color: str | None = None


class NanoBananaSchema(BaseModel):
    title: str
    type: Literal["architecture", "flowchart", "mindmap", "sequence", "timeline"]
    theme: str = "dark"
    metadata: dict[str, Any] | None = None
    nodes: list[NanoBananaNode]
    edges: list[NanoBananaEdge]
    groups: list[NanoBananaGroup] | None = None


# ---------------------------------------------------------------------------
# Provider configuration
# ---------------------------------------------------------------------------

class ProviderConfig(BaseModel):
    provider: Literal["anthropic", "openai", "vertex", "foundry"]
    api_key: str
    extra_config: dict[str, Any] | None = None


# ---------------------------------------------------------------------------
# Admin / Auth
# ---------------------------------------------------------------------------

class AdminLogin(BaseModel):
    secret_key: str


# ---------------------------------------------------------------------------
# Share
# ---------------------------------------------------------------------------

class ShareLink(BaseModel):
    story_id: str
    url: str
    assets: list[str] = Field(default_factory=list)
