"""Concrete LLM provider implementations."""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx

from sage.llm.base import (
    IMAGE_PROMPT_SYSTEM,
    NANO_BANANA_SYSTEM_PROMPT,
    SAGE_SYSTEM_PROMPT,
    LLMProvider,
)

logger = logging.getLogger(__name__)

_JSON_STRIP_CHARS = " \t\n\r`"


def _extract_json(text: str) -> dict:
    """Best-effort extraction of JSON from LLM output that may include markdown fences."""
    text = text.strip()
    if text.startswith("```"):
        first_nl = text.index("\n") if "\n" in text else 3
        text = text[first_nl:]
    if text.endswith("```"):
        text = text[:-3]
    text = text.strip(_JSON_STRIP_CHARS)
    return json.loads(text)


# ---------------------------------------------------------------------------
# Anthropic
# ---------------------------------------------------------------------------


class AnthropicProvider(LLMProvider):
    MODEL = "claude-sonnet-4-20250514"

    def __init__(self, api_key: str, **kwargs: Any) -> None:
        import anthropic

        self._client = anthropic.AsyncAnthropic(api_key=api_key)

    @property
    def name(self) -> str:
        return "anthropic"

    async def generate_story(self, topic: str, context: str | None, system_prompt: str) -> str:
        user_msg = f"Topic: {topic}"
        if context:
            user_msg += f"\n\nAdditional context:\n{context}"
        resp = await self._client.messages.create(
            model=self.MODEL,
            max_tokens=4096,
            system=system_prompt,
            messages=[{"role": "user", "content": user_msg}],
        )
        return resp.content[0].text

    async def generate_diagram_spec(
        self, topic: str, diagram_type: str, story_context: str
    ) -> dict:
        user_msg = (
            f"Create a {diagram_type} diagram for the topic: {topic}\n\n"
            f"Story context:\n{story_context[:2000]}"
        )
        resp = await self._client.messages.create(
            model=self.MODEL,
            max_tokens=4096,
            system=NANO_BANANA_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": user_msg}],
        )
        return _extract_json(resp.content[0].text)

    async def generate_image_prompt(
        self, topic: str, story_context: str, diagram_spec: dict | None
    ) -> str:
        parts = [f"Topic: {topic}", f"Story:\n{story_context[:1500]}"]
        if diagram_spec:
            parts.append(f"Diagram title: {diagram_spec.get('title', '')}")
        resp = await self._client.messages.create(
            model=self.MODEL,
            max_tokens=512,
            system=IMAGE_PROMPT_SYSTEM,
            messages=[{"role": "user", "content": "\n\n".join(parts)}],
        )
        return resp.content[0].text.strip()

    async def generate_image(self, prompt: str) -> bytes | None:
        return None


# ---------------------------------------------------------------------------
# OpenAI
# ---------------------------------------------------------------------------


class OpenAIProvider(LLMProvider):
    TEXT_MODEL = "gpt-4o"
    IMAGE_MODEL = "dall-e-3"

    def __init__(self, api_key: str, **kwargs: Any) -> None:
        import openai

        self._client = openai.AsyncOpenAI(api_key=api_key)

    @property
    def name(self) -> str:
        return "openai"

    async def generate_story(self, topic: str, context: str | None, system_prompt: str) -> str:
        user_msg = f"Topic: {topic}"
        if context:
            user_msg += f"\n\nAdditional context:\n{context}"
        resp = await self._client.chat.completions.create(
            model=self.TEXT_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_msg},
            ],
            max_tokens=4096,
        )
        return resp.choices[0].message.content or ""

    async def generate_diagram_spec(
        self, topic: str, diagram_type: str, story_context: str
    ) -> dict:
        user_msg = (
            f"Create a {diagram_type} diagram for the topic: {topic}\n\n"
            f"Story context:\n{story_context[:2000]}"
        )
        resp = await self._client.chat.completions.create(
            model=self.TEXT_MODEL,
            messages=[
                {"role": "system", "content": NANO_BANANA_SYSTEM_PROMPT},
                {"role": "user", "content": user_msg},
            ],
            max_tokens=4096,
            response_format={"type": "json_object"},
        )
        return _extract_json(resp.choices[0].message.content or "{}")

    async def generate_image_prompt(
        self, topic: str, story_context: str, diagram_spec: dict | None
    ) -> str:
        parts = [f"Topic: {topic}", f"Story:\n{story_context[:1500]}"]
        if diagram_spec:
            parts.append(f"Diagram title: {diagram_spec.get('title', '')}")
        resp = await self._client.chat.completions.create(
            model=self.TEXT_MODEL,
            messages=[
                {"role": "system", "content": IMAGE_PROMPT_SYSTEM},
                {"role": "user", "content": "\n\n".join(parts)},
            ],
            max_tokens=512,
        )
        return (resp.choices[0].message.content or "").strip()

    async def generate_image(self, prompt: str) -> bytes | None:
        try:
            resp = await self._client.images.generate(
                model=self.IMAGE_MODEL,
                prompt=prompt,
                size="1792x1024",
                quality="hd",
                response_format="b64_json",
                n=1,
            )
            import base64

            b64 = resp.data[0].b64_json
            if b64:
                return base64.b64decode(b64)
        except Exception:
            logger.exception("DALL-E image generation failed")
        return None


# ---------------------------------------------------------------------------
# Google GenAI (Vertex / Gemini unified SDK)
# ---------------------------------------------------------------------------


class VertexProvider(LLMProvider):
    TEXT_MODEL = "gemini-2.5-pro"

    def __init__(
        self,
        api_key: str | None = None,
        project: str | None = None,
        location: str = "us-central1",
        **kwargs: Any,
    ) -> None:
        from google import genai

        client_kwargs: dict[str, Any] = {}
        if api_key:
            client_kwargs["api_key"] = api_key
        if project:
            client_kwargs["vertexai"] = True
            client_kwargs["project"] = project
            client_kwargs["location"] = location
        self._client = genai.Client(**client_kwargs)

    @property
    def name(self) -> str:
        return "vertex"

    async def generate_story(self, topic: str, context: str | None, system_prompt: str) -> str:
        from google.genai import types

        user_msg = f"Topic: {topic}"
        if context:
            user_msg += f"\n\nAdditional context:\n{context}"
        resp = await self._client.aio.models.generate_content(
            model=self.TEXT_MODEL,
            contents=user_msg,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                max_output_tokens=4096,
            ),
        )
        return resp.text or ""

    async def generate_diagram_spec(
        self, topic: str, diagram_type: str, story_context: str
    ) -> dict:
        from google.genai import types

        user_msg = (
            f"Create a {diagram_type} diagram for the topic: {topic}\n\n"
            f"Story context:\n{story_context[:2000]}"
        )
        resp = await self._client.aio.models.generate_content(
            model=self.TEXT_MODEL,
            contents=user_msg,
            config=types.GenerateContentConfig(
                system_instruction=NANO_BANANA_SYSTEM_PROMPT,
                max_output_tokens=4096,
                response_mime_type="application/json",
            ),
        )
        return _extract_json(resp.text or "{}")

    async def generate_image_prompt(
        self, topic: str, story_context: str, diagram_spec: dict | None
    ) -> str:
        from google.genai import types

        parts = [f"Topic: {topic}", f"Story:\n{story_context[:1500]}"]
        if diagram_spec:
            parts.append(f"Diagram title: {diagram_spec.get('title', '')}")
        resp = await self._client.aio.models.generate_content(
            model=self.TEXT_MODEL,
            contents="\n\n".join(parts),
            config=types.GenerateContentConfig(
                system_instruction=IMAGE_PROMPT_SYSTEM,
                max_output_tokens=512,
            ),
        )
        return (resp.text or "").strip()

    async def generate_image(self, prompt: str) -> bytes | None:
        try:
            from google.genai import types

            resp = await self._client.aio.models.generate_images(
                model="imagen-3.0-generate-002",
                prompt=prompt,
                config=types.GenerateImagesConfig(number_of_images=1),
            )
            if resp.generated_images:
                return resp.generated_images[0].image.image_bytes
        except Exception:
            logger.exception("Imagen image generation failed or unavailable")
        return None


# ---------------------------------------------------------------------------
# Azure AI Foundry (REST)
# ---------------------------------------------------------------------------


class FoundryProvider(LLMProvider):
    def __init__(self, api_key: str, endpoint: str | None = None, **kwargs: Any) -> None:
        self._api_key = api_key
        self._endpoint = (endpoint or "").rstrip("/")
        self._http = httpx.AsyncClient(timeout=120)

    @property
    def name(self) -> str:
        return "foundry"

    async def _chat(self, system: str, user: str, max_tokens: int = 4096) -> str:
        url = f"{self._endpoint}/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self._api_key}",
        }
        body = {
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "max_tokens": max_tokens,
        }
        resp = await self._http.post(url, json=body, headers=headers)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"]

    async def generate_story(self, topic: str, context: str | None, system_prompt: str) -> str:
        user_msg = f"Topic: {topic}"
        if context:
            user_msg += f"\n\nAdditional context:\n{context}"
        return await self._chat(system_prompt, user_msg)

    async def generate_diagram_spec(
        self, topic: str, diagram_type: str, story_context: str
    ) -> dict:
        user_msg = (
            f"Create a {diagram_type} diagram for the topic: {topic}\n\n"
            f"Story context:\n{story_context[:2000]}"
        )
        text = await self._chat(NANO_BANANA_SYSTEM_PROMPT, user_msg)
        return _extract_json(text)

    async def generate_image_prompt(
        self, topic: str, story_context: str, diagram_spec: dict | None
    ) -> str:
        parts = [f"Topic: {topic}", f"Story:\n{story_context[:1500]}"]
        if diagram_spec:
            parts.append(f"Diagram title: {diagram_spec.get('title', '')}")
        return (await self._chat(IMAGE_PROMPT_SYSTEM, "\n\n".join(parts), max_tokens=512)).strip()

    async def generate_image(self, prompt: str) -> bytes | None:
        return None


# ---------------------------------------------------------------------------
# Factory
# ---------------------------------------------------------------------------

_PROVIDERS: dict[str, type[LLMProvider]] = {
    "anthropic": AnthropicProvider,
    "openai": OpenAIProvider,
    "vertex": VertexProvider,
    "foundry": FoundryProvider,
}


def get_provider(name: str, api_key: str, **kwargs: Any) -> LLMProvider:
    """Return an instantiated provider by name."""
    cls = _PROVIDERS.get(name)
    if cls is None:
        raise ValueError(f"Unknown provider '{name}'. Available: {list(_PROVIDERS)}")
    return cls(api_key=api_key, **kwargs)
