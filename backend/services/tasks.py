from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import os
from urllib.parse import urlparse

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


def _normalize_base_url(base_url: str | None) -> str:
    normalized = (base_url or settings.backend_url or "").strip().rstrip("/")
    if not normalized:
        return normalized

    parsed = urlparse(normalized)
    if parsed.scheme == "http" and not _is_local_base_url(normalized):
        normalized = parsed._replace(scheme="https").geturl().rstrip("/")
    return normalized


def _is_local_base_url(base_url: str) -> bool:
    if not base_url:
        return True
    hostname = (urlparse(base_url).hostname or "").lower()
    return hostname in {"", "localhost", "127.0.0.1", "0.0.0.0"}


async def enqueue_call_trigger(lead_id: str, base_url: str | None = None) -> bool:
    target_base_url = _normalize_base_url(base_url)
    if _is_local_base_url(target_base_url):
        return False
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
                "url": f"{target_base_url}/api/calls/initiate/{lead_id}",
                "headers": {"Content-Type": "application/json"},
                "body": json.dumps({"lead_id": lead_id}).encode(),
            },
            "schedule_time": schedule_time,
        }
        client.create_task(parent=parent, task=task)
        return True
    except Exception:
        return False
