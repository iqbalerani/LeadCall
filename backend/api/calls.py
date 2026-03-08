from fastapi import APIRouter, HTTPException, Query

from agent.lead_scorer import score_call
from agent.session_manager import active_sessions
from db.firestore import create_call, get_call, get_lead, list_calls, save_transcript, update_call_status
from db.models import CallCreate

router = APIRouter()


@router.post("/initiate/{lead_id}")
async def initiate_call(lead_id: str):
    lead = await get_lead(lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    call = await create_call(CallCreate(lead_id=lead_id))
    return {"call_id": call.id, "status": call.status}


@router.get("")
async def list_calls_route(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    status: str = Query(default="all"),
    lead_id: str | None = Query(default=None),
):
    return await list_calls(page, limit, status, lead_id)


@router.get("/{call_id}")
async def get_call_route(call_id: str):
    call = await get_call(call_id)
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    return call.model_dump(mode="json")


@router.post("/{call_id}/end")
async def end_call_route(call_id: str):
    session = active_sessions.get(call_id)
    if session:
        await session.stop()
        score_result = await score_call(session.transcript)
        await save_transcript(call_id, session.transcript, score_result)
        active_sessions.pop(call_id, None)
    else:
        score_result = {}
    call = await update_call_status(call_id, "completed")
    if not call:
        raise HTTPException(status_code=404, detail="Call not found")
    return {
        "call_id": call_id,
        "status": call.status,
        "score": score_result.get("score", call.lead_score),
        "reasoning": score_result.get("reasoning", call.score_reasoning),
        "booking_made": score_result.get("booking_recommended", call.booking_made),
        "follow_up_notes": score_result.get("follow_up_notes", call.follow_up_notes),
    }
