from __future__ import annotations

from datetime import datetime, timedelta, timezone
from math import ceil
from pathlib import Path
import os
from typing import Any
from uuid import uuid4

from google.cloud import firestore

from config import settings
from db.models import (
    CallCreate,
    CallRecord,
    InboundLeadCreate,
    Lead,
    LeadCreate,
    LeadUpdate,
    SettingsModel,
    SettingsUpdate,
    utcnow,
)

LEADS_COLLECTION = "leads"
CALLS_COLLECTION = "calls"
SETTINGS_COLLECTION = "settings"

_client: firestore.Client | None = None
_client_disabled = False
_memory_store: dict[str, dict[str, dict[str, Any]]] = {
    LEADS_COLLECTION: {},
    CALLS_COLLECTION: {},
    SETTINGS_COLLECTION: {
        "business-settings": SettingsModel().model_dump(mode="json"),
    },
}


def _should_skip_gcp_clients() -> bool:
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


def _parse_datetime(value: Any) -> datetime:
    if isinstance(value, datetime):
        return value.astimezone(timezone.utc)
    if isinstance(value, str):
        return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc)
    return utcnow()


def _sort_desc(items: list[dict[str, Any]], field: str) -> list[dict[str, Any]]:
    return sorted(items, key=lambda item: _parse_datetime(item.get(field)), reverse=True)


def _client_items(collection_name: str) -> list[dict[str, Any]]:
    client = _get_client()
    if not client:
        return []
    return [doc.to_dict() for doc in client.collection(collection_name).stream()]


def _get_client() -> firestore.Client | None:
    global _client, _client_disabled
    if _client is not None:
        return _client
    if _client_disabled or _should_skip_gcp_clients():
        _client_disabled = True
        return None
    try:
        _client = firestore.Client(
            project=settings.google_cloud_project,
            database=settings.firestore_database,
        )
    except Exception:
        _client_disabled = True
        _client = None
    return _client


async def create_lead(data: LeadCreate | InboundLeadCreate) -> Lead:
    lead = Lead(id=str(uuid4()), **data.model_dump())
    payload = lead.model_dump(mode="json")
    client = _get_client()
    if client:
        client.collection(LEADS_COLLECTION).document(lead.id).set(payload)
    _memory_store[LEADS_COLLECTION][lead.id] = payload
    return lead


async def get_lead(lead_id: str) -> Lead | None:
    client = _get_client()
    if client:
        snapshot = client.collection(LEADS_COLLECTION).document(lead_id).get()
        if snapshot.exists:
            return Lead.model_validate(snapshot.to_dict())
    payload = _memory_store[LEADS_COLLECTION].get(lead_id)
    return Lead.model_validate(payload) if payload else None


async def list_leads(page: int, limit: int, status: str) -> dict[str, Any]:
    items = _client_items(LEADS_COLLECTION)
    if items:
        if status != "all":
            items = [item for item in items if item["status"] == status]
    else:
        items = list(_memory_store[LEADS_COLLECTION].values())
        if status != "all":
            items = [item for item in items if item["status"] == status]

    items = _sort_desc(items, "created_at")
    total = len(items)
    start = (page - 1) * limit
    paged = items[start : start + limit]
    return {"leads": paged, "total": total, "page": page, "pages": ceil(total / limit) if total else 1}


async def update_lead_status(lead_id: str, data: LeadUpdate | str) -> Lead | None:
    lead = await get_lead(lead_id)
    if not lead:
        return None
    lead.status = data if isinstance(data, str) else data.status
    lead.updated_at = utcnow()
    payload = lead.model_dump(mode="json")
    client = _get_client()
    if client:
        client.collection(LEADS_COLLECTION).document(lead_id).set(payload)
    _memory_store[LEADS_COLLECTION][lead_id] = payload
    return lead


async def create_call(call: CallCreate) -> CallRecord:
    record = CallRecord(id=str(uuid4()), **call.model_dump())
    payload = record.model_dump(mode="json")
    client = _get_client()
    if client:
        client.collection(CALLS_COLLECTION).document(record.id).set(payload)
    _memory_store[CALLS_COLLECTION][record.id] = payload
    if call.lead_id:
        await update_lead_status(call.lead_id, "calling")
    return record


async def get_call(call_id: str) -> CallRecord | None:
    client = _get_client()
    if client:
        snapshot = client.collection(CALLS_COLLECTION).document(call_id).get()
        if snapshot.exists:
            return CallRecord.model_validate(snapshot.to_dict())
    payload = _memory_store[CALLS_COLLECTION].get(call_id)
    return CallRecord.model_validate(payload) if payload else None


async def list_calls(page: int, limit: int, status: str, lead_id: str | None) -> dict[str, Any]:
    items = _client_items(CALLS_COLLECTION)
    if items:
        if status != "all":
            items = [item for item in items if item["status"] == status]
        if lead_id:
            items = [item for item in items if item["lead_id"] == lead_id]
    else:
        items = list(_memory_store[CALLS_COLLECTION].values())
        if status != "all":
            items = [item for item in items if item["status"] == status]
        if lead_id:
            items = [item for item in items if item["lead_id"] == lead_id]

    items = _sort_desc(items, "created_at")
    total = len(items)
    start = (page - 1) * limit
    paged = items[start : start + limit]
    return {"calls": paged, "total": total, "page": page, "pages": ceil(total / limit) if total else 1}


async def update_call_status(call_id: str, status: str) -> CallRecord | None:
    call = await get_call(call_id)
    if not call:
        return None
    call.status = status
    if status in {"completed", "failed", "no_answer"}:
        call.ended_at = utcnow()
        call.duration_seconds = int((call.ended_at - call.started_at).total_seconds())
    payload = call.model_dump(mode="json")
    client = _get_client()
    if client:
        client.collection(CALLS_COLLECTION).document(call_id).set(payload)
    _memory_store[CALLS_COLLECTION][call_id] = payload
    return call


async def save_transcript(call_id: str, transcript: list[dict[str, Any]], score_result: dict[str, Any]) -> CallRecord | None:
    call = await get_call(call_id)
    if not call:
        return None
    call.transcript = transcript
    call.lead_score = score_result.get("score", 0)
    call.score_reasoning = score_result.get("reasoning", "")
    call.sentiment = score_result.get("sentiment", "neutral")
    call.booking_made = score_result.get("booking_recommended", False)
    call.follow_up_notes = score_result.get("follow_up_notes", "")
    call.qualification_data.budget_confirmed = score_result.get("budget_confirmed")
    call.qualification_data.timeline = score_result.get("timeline", "unknown")
    call.qualification_data.decision_maker = score_result.get("decision_maker")
    call.qualification_data.interest_level = score_result.get("interest_level", "unknown")
    payload = call.model_dump(mode="json")
    client = _get_client()
    if client:
        client.collection(CALLS_COLLECTION).document(call_id).set(payload)
    _memory_store[CALLS_COLLECTION][call_id] = payload
    if call.lead_id:
        await update_lead_status(call.lead_id, "qualified" if call.lead_score >= 70 else "unqualified")
    return call


async def attach_lead_to_call(call_id: str, lead_id: str) -> CallRecord | None:
    call = await get_call(call_id)
    if not call:
        return None
    call.lead_id = lead_id
    payload = call.model_dump(mode="json")
    client = _get_client()
    if client:
        client.collection(CALLS_COLLECTION).document(call_id).set(payload)
    _memory_store[CALLS_COLLECTION][call_id] = payload
    return call


async def get_calls_for_lead(lead_id: str) -> list[dict[str, Any]]:
    result = await list_calls(1, 100, "all", lead_id)
    return result["calls"]


async def get_call_settings() -> SettingsModel:
    client = _get_client()
    if client:
        snapshot = client.collection(SETTINGS_COLLECTION).document("business-settings").get()
        if snapshot.exists:
            return SettingsModel.model_validate(snapshot.to_dict())
    return SettingsModel.model_validate(_memory_store[SETTINGS_COLLECTION]["business-settings"])


async def update_call_settings(data: SettingsUpdate) -> SettingsModel:
    current = await get_call_settings()
    updates = data.model_dump(exclude_none=True)
    merged = current.model_copy(update=updates)
    payload = merged.model_dump(mode="json")
    client = _get_client()
    if client:
        client.collection(SETTINGS_COLLECTION).document("business-settings").set(payload)
    _memory_store[SETTINGS_COLLECTION]["business-settings"] = payload
    return merged


async def get_dashboard_stats() -> dict[str, Any]:
    leads = _client_items(LEADS_COLLECTION) or list(_memory_store[LEADS_COLLECTION].values())
    calls = _client_items(CALLS_COLLECTION) or list(_memory_store[CALLS_COLLECTION].values())
    now = utcnow()

    def summarize(start_at: datetime | None) -> dict[str, Any]:
        scoped_leads = [
            lead for lead in leads
            if start_at is None or _parse_datetime(lead.get("created_at")) >= start_at
        ]
        scoped_calls = [
            call for call in calls
            if start_at is None or _parse_datetime(call.get("created_at")) >= start_at
        ]
        qualified = [lead for lead in scoped_leads if lead.get("status") in {"qualified", "booked"}]
        bookings = [call for call in scoped_calls if call.get("booking_made")]
        return {
            "leads": len(scoped_leads),
            "calls_made": len([call for call in scoped_calls if call.get("status") in {"in_progress", "completed"}]),
            "qualified": len(qualified),
            "bookings": len(bookings),
            "conversion_rate": round((len(qualified) / len(scoped_leads)), 2) if scoped_leads else 0,
        }

    return {
        "today": summarize(now - timedelta(days=1)),
        "this_week": summarize(now - timedelta(days=7)),
        "this_month": summarize(now - timedelta(days=30)),
        "all_time": summarize(None),
    }


async def get_call_volume(period: str) -> list[dict[str, Any]]:
    calls = _client_items(CALLS_COLLECTION) or list(_memory_store[CALLS_COLLECTION].values())
    days = {"7d": 7, "30d": 30, "90d": 90}.get(period, 7)
    now = utcnow()
    buckets: dict[str, dict[str, Any]] = {}
    for offset in range(days - 1, -1, -1):
        bucket_date = (now - timedelta(days=offset)).date().isoformat()
        buckets[bucket_date] = {"date": bucket_date, "calls": 0, "qualified": 0}

    for call in calls:
        created_date = _parse_datetime(call.get("created_at")).date().isoformat()
        if created_date in buckets:
            buckets[created_date]["calls"] += 1
            if call.get("lead_score", 0) >= 70:
                buckets[created_date]["qualified"] += 1
    return list(buckets.values())
