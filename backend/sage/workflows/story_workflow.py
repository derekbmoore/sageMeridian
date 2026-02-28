"""StoryWorkflow — orchestrates the full story-generation pipeline."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import timedelta
from typing import Any

from temporalio import workflow
from temporalio.common import RetryPolicy

with workflow.unsafe.imports_passed_through():
    from sage.workflows.activities import (
        GenerateDiagramInput,
        GenerateHeroImageInput,
        GenerateStoryInput,
        RenderDiagramInput,
        SaveArtifactsInput,
        generate_diagram_activity,
        generate_hero_image_activity,
        generate_story_activity,
        render_diagram_activity,
        save_artifacts_activity,
    )

_LLM_RETRY = RetryPolicy(
    initial_interval=timedelta(seconds=2),
    backoff_coefficient=2.0,
    maximum_attempts=3,
    maximum_interval=timedelta(seconds=30),
)

_STORAGE_RETRY = RetryPolicy(
    initial_interval=timedelta(seconds=1),
    backoff_coefficient=2.0,
    maximum_attempts=5,
    maximum_interval=timedelta(seconds=60),
)


@dataclass
class StoryWorkflowInput:
    topic: str
    context: str | None = None
    diagram_type: str = "architecture"
    provider_name: str = "anthropic"
    include_diagram: bool = True
    include_image: bool = True


@dataclass
class StoryWorkflowOutput:
    story_id: str = ""
    title: str = ""
    content: str = ""
    diagram_json: dict[str, Any] | None = None
    diagram_svg_url: str = ""
    hero_image_url: str = ""
    share_url: str = ""
    assets: list[str] = field(default_factory=list)


@workflow.defn
class StoryWorkflow:
    def __init__(self) -> None:
        self._progress: str = "initialising"

    @workflow.query
    def progress(self) -> str:
        return self._progress

    @workflow.run
    async def run(self, inp: StoryWorkflowInput) -> dict[str, Any]:
        story_id = workflow.info().workflow_id

        # 1. Generate story narrative
        self._progress = "generating_story"
        story_text: str = await workflow.execute_activity(
            generate_story_activity,
            GenerateStoryInput(
                topic=inp.topic,
                context=inp.context,
                provider_name=inp.provider_name,
            ),
            start_to_close_timeout=timedelta(minutes=3),
            retry_policy=_LLM_RETRY,
        )

        title = _extract_title(story_text)

        # 2. Generate diagram specification
        diagram_json: dict[str, Any] | None = None
        diagram_svg_url = ""
        if inp.include_diagram:
            self._progress = "generating_diagram"
            diagram_json = await workflow.execute_activity(
                generate_diagram_activity,
                GenerateDiagramInput(
                    topic=inp.topic,
                    diagram_type=inp.diagram_type,
                    story_context=story_text,
                    provider_name=inp.provider_name,
                ),
                start_to_close_timeout=timedelta(minutes=2),
                retry_policy=_LLM_RETRY,
            )

            # 3. Render diagram to SVG
            self._progress = "rendering_diagram"
            diagram_svg: str = await workflow.execute_activity(
                render_diagram_activity,
                RenderDiagramInput(diagram_json=diagram_json),
                start_to_close_timeout=timedelta(seconds=30),
                retry_policy=_LLM_RETRY,
            )
        else:
            diagram_svg = ""

        # 4. Generate hero image
        hero_image_bytes: bytes | None = None
        hero_image_url = ""
        if inp.include_image:
            self._progress = "generating_image"
            hero_image_bytes = await workflow.execute_activity(
                generate_hero_image_activity,
                GenerateHeroImageInput(
                    topic=inp.topic,
                    story_context=story_text,
                    diagram_spec=diagram_json,
                    provider_name=inp.provider_name,
                ),
                start_to_close_timeout=timedelta(minutes=5),
                retry_policy=_LLM_RETRY,
            )

        # 5. Save all artifacts
        self._progress = "saving_artifacts"
        save_result: dict[str, Any] = await workflow.execute_activity(
            save_artifacts_activity,
            SaveArtifactsInput(
                story_id=story_id,
                title=title,
                story_markdown=story_text,
                diagram_json=diagram_json,
                diagram_svg=diagram_svg,
                hero_image_bytes=hero_image_bytes,
            ),
            start_to_close_timeout=timedelta(minutes=2),
            retry_policy=_STORAGE_RETRY,
        )

        self._progress = "complete"
        return {
            "id": story_id,
            "title": title,
            "content": story_text,
            "diagram_json": diagram_json,
            "diagram_image_url": save_result.get("diagram_svg_url", ""),
            "hero_image_url": save_result.get("hero_image_url", ""),
            "share_url": save_result.get("share_url", ""),
            "assets": save_result.get("assets", []),
        }


def _extract_title(story: str) -> str:
    """Pull the first markdown heading from the story, or generate a fallback."""
    for line in story.splitlines():
        stripped = line.strip()
        if stripped.startswith("# "):
            return stripped[2:].strip().strip("*").strip()
        if stripped.startswith("**") and stripped.endswith("**"):
            return stripped.strip("*").strip()
    return "Untitled Story"
