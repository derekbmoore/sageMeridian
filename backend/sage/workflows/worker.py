"""Temporal worker process — runs activities and workflows."""

from __future__ import annotations

import asyncio
import logging
import signal
import sys

from temporalio.worker import Worker

from sage.config import settings
from sage.workflows.activities import (
    generate_diagram_activity,
    generate_hero_image_activity,
    generate_story_activity,
    render_diagram_activity,
    save_artifacts_activity,
)
from sage.workflows.client import get_client
from sage.workflows.story_workflow import StoryWorkflow

logger = logging.getLogger(__name__)


async def run_worker() -> None:
    """Connect to Temporal and run the story worker until interrupted."""
    logger.info(
        "Starting Sage Meridian worker — host=%s namespace=%s queue=%s",
        settings.TEMPORAL_HOST,
        settings.TEMPORAL_NAMESPACE,
        settings.TEMPORAL_TASK_QUEUE,
    )
    client = await get_client()

    shutdown_event = asyncio.Event()

    def _signal_handler(sig: int, _frame) -> None:
        logger.info("Received signal %s — initiating graceful shutdown", sig)
        shutdown_event.set()

    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, _signal_handler)

    worker = Worker(
        client,
        task_queue=settings.TEMPORAL_TASK_QUEUE,
        workflows=[StoryWorkflow],
        activities=[
            generate_story_activity,
            generate_diagram_activity,
            render_diagram_activity,
            generate_hero_image_activity,
            save_artifacts_activity,
        ],
    )

    async with worker:
        logger.info("Worker running — waiting for tasks on '%s'", settings.TEMPORAL_TASK_QUEUE)
        await shutdown_event.wait()
        logger.info("Worker shutting down gracefully")


def main() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)-8s %(name)s — %(message)s",
    )
    try:
        asyncio.run(run_worker())
    except KeyboardInterrupt:
        logger.info("Worker interrupted")
    sys.exit(0)


if __name__ == "__main__":
    main()
