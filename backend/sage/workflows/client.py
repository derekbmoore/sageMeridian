"""Temporal client helper — singleton connection and workflow execution."""

from __future__ import annotations

import uuid
from typing import Any

from temporalio.client import Client

from sage.config import settings

_client: Client | None = None


async def get_client() -> Client:
    """Return (or create) the singleton Temporal client."""
    global _client
    if _client is not None:
        return _client

    tls: bool | Any = False
    if not settings.TEMPORAL_HOST.startswith("localhost"):
        import certifi

        with open(certifi.where(), "rb") as f:
            ca_cert = f.read()
        from temporalio.service import TLSConfig

        tls = TLSConfig(server_root_ca_cert=ca_cert)

    _client = await Client.connect(
        settings.TEMPORAL_HOST,
        namespace=settings.TEMPORAL_NAMESPACE,
        tls=tls,
    )
    return _client


async def reset_client() -> None:
    global _client
    _client = None


async def execute_story(
    topic: str,
    context: str | None = None,
    diagram_type: str = "architecture",
    provider_name: str | None = None,
    include_diagram: bool = True,
    include_image: bool = True,
) -> dict[str, Any]:
    """Start a StoryWorkflow and wait for the result."""
    from sage.workflows.story_workflow import StoryWorkflow, StoryWorkflowInput

    client = await get_client()
    wf_input = StoryWorkflowInput(
        topic=topic,
        context=context,
        diagram_type=diagram_type,
        provider_name=provider_name or settings.DEFAULT_LLM_PROVIDER,
        include_diagram=include_diagram,
        include_image=include_image,
    )
    workflow_id = f"story-{uuid.uuid4().hex[:12]}"
    result = await client.execute_workflow(
        StoryWorkflow.run,
        wf_input,
        id=workflow_id,
        task_queue=settings.TEMPORAL_TASK_QUEUE,
    )
    return result
