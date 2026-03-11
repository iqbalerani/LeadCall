from fastapi import APIRouter, Header, HTTPException, Query, Request

from config import settings
from db.firestore import create_lead, get_calls_for_lead, get_lead, list_leads, update_lead_status
from db.models import LeadCreate, LeadUpdate
from services.tasks import enqueue_call_trigger

router = APIRouter()


@router.post("")
async def create_lead_route(
    payload: LeadCreate,
    request: Request,
    x_demo_api_key: str = Header(default="", alias="x-demo-api-key"),
):
    if x_demo_api_key != settings.demo_api_key:
        raise HTTPException(status_code=401, detail="Invalid demo API key")
    lead = await create_lead(payload)
    task_enqueued = await enqueue_call_trigger(lead.id, base_url=str(request.base_url))
    return {
        "id": lead.id,
        "status": lead.status,
        "call_scheduled_in_seconds": settings.call_trigger_delay_seconds,
        "message": f"Lead created. Call will be initiated in {settings.call_trigger_delay_seconds} seconds.",
        "task_enqueued": task_enqueued,
    }


@router.get("")
async def list_leads_route(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    status: str = Query(default="all"),
):
    return await list_leads(page, limit, status)


@router.get("/{lead_id}")
async def get_lead_route(lead_id: str):
    lead = await get_lead(lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    response = lead.model_dump(mode="json")
    response["calls"] = await get_calls_for_lead(lead_id)
    return response


@router.patch("/{lead_id}")
async def update_lead_route(lead_id: str, payload: LeadUpdate):
    lead = await update_lead_status(lead_id, payload)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return lead.model_dump(mode="json")
