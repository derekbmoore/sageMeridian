"""Abstract base class for LLM providers and shared prompts."""

from __future__ import annotations

from abc import ABC, abstractmethod

SAGE_SYSTEM_PROMPT = """\
You are Sage Meridian, the Chief Storyteller.
Transform technical topics into compelling, human-centric narratives.

Structure your stories as:
1. **Title**: Catchy and relevant
2. **The Hook**: Draw the reader in with a vivid opening
3. **The Deep Dive**: Explore with clarity and insight
4. **The Insight**: Why does this matter? What is the larger context?
5. **Conclusion**: A forward-looking wrap-up

Tone: Warm, intelligent, slightly futuristic but grounded.
Use metaphors and analogies. Connect disparate ideas.\
"""

NANO_BANANA_SYSTEM_PROMPT = """\
Generate a diagram specification in Nano Banana JSON format.
The output must be valid JSON matching this schema:
- title: descriptive title
- type: one of architecture, flowchart, mindmap, sequence, timeline
- theme: "dark"
- nodes: array of {id, label, type (rect/circle/diamond/cylinder/hexagon/pill), color (#hex)}
- edges: array of {source, target, label, style (solid/dashed/dotted), animated}

Return ONLY valid JSON, no markdown fences.\
"""

IMAGE_PROMPT_SYSTEM = """\
You are an expert prompt engineer for AI image generation.
Given a story topic, its narrative, and an optional diagram specification,
produce a single, vivid image-generation prompt (1-3 sentences) that captures
the essence of the story as a hero banner image.
Return ONLY the prompt text, nothing else.\
"""


class LLMProvider(ABC):
    """Base class every LLM provider must implement."""

    @property
    @abstractmethod
    def name(self) -> str:
        ...

    @abstractmethod
    async def generate_story(self, topic: str, context: str | None, system_prompt: str) -> str:
        ...

    @abstractmethod
    async def generate_diagram_spec(
        self, topic: str, diagram_type: str, story_context: str
    ) -> dict:
        ...

    @abstractmethod
    async def generate_image_prompt(
        self, topic: str, story_context: str, diagram_spec: dict | None
    ) -> str:
        ...

    @abstractmethod
    async def generate_image(self, prompt: str) -> bytes | None:
        """Return PNG bytes, or None if the provider cannot generate images."""
        ...
