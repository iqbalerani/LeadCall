from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import os

from google.cloud import tasks_v2

from config import settings


def _should_skip_cloud_tasks() -> bool:
    if settings.mock_tasks:
        return True
    if settings.app_env != "development":
        return False
    if os.getenv("K_SERVICE"):
        return False
    credentials_path = settings.google_application_credentials
    if not credentials_path:
        return True
    path = Path(credentials_path)
    if not path.is_absolute():
        path = Path(__file__).resolve().parents[1] / path
    return not path.exists()


async def enqueue_call_trigger(lead_id: str) -> bool:
    if _should_skip_cloud_tasks():
        return False
    try:
        client = tasks_v2.CloudTasksClient()
        parent = client.queue_path(
            settings.google_cloud_project,
            settings.cloud_tasks_location,
            settings.cloud_tasks_queue,
        )
        schedule_time = datetime.now(timezone.utc) + timedelta(
            seconds=settings.call_trigger_delay_seconds
        )
        task = {
            "http_request": {
                "http_method": tasks_v2.HttpMethod.POST,
                "url": f"{settings.backend_url}/api/calls/initiate/{lead_id}",
                "headers": {"Content-Type": "application/json"},
                "body": json.dumps({"lead_id": lead_id}).encode(),
            },
            "schedule_time": schedule_time,
        }
        client.create_task(parent=parent, task=task)
        return True
    except Exception:
        return False
