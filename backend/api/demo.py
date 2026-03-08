from fastapi import APIRouter, HTTPException

from agent.lead_extractor import extract_lead_from_transcript
from agent.lead_scorer import score_call
from agent.session_manager import active_sessions
from config import settings
from db.firestore import attach_lead_to_call, create_call, create_lead, get_call, save_transcript, update_call_status
from db.models import CallCreate, InboundLeadCreate

router = APIRouter()


@router.post("/inbound-call")
async def create_inbound_demo_call():
    if not settings.has_valid_gemini_live_config:
        raise HTTPException(
            status_code=503,
            detail="Inbound live voice requires a valid GEMINI_API_KEY with MOCK_GEMINI_LIVE=false.",
        )
    call = await create_call(CallCreate(lead_id=None))
    return {"call_id": call.id, "status": call.status}


@router.post("/inbound-call/{call_id}/complete")
async def complete_inbound_demo_call(call_id: str):
    session = active_sessions.get(call_id)
    existing_call = await get_call(call_id)
    transcript = session.transcript if session else list(existing_call.transcript if existing_call else [])
    if session:
        await session.stop()

    extracted = await extract_lead_from_transcript(transcript)
    score_result = await score_call(transcript)
    score_result["score"] = extracted["qualification_score"]
    score_result["reasoning"] = score_result.get("reasoning") or "Inbound lead captured from the customer-perspective demo."
    score_result["follow_up_notes"] = extracted["follow_up_notes"]

    lead = await create_lead(
        InboundLeadCreate(
            name=extracted["name"] or "Inbound Demo Lead",
            email=extracted["email"] or None,
            phone=extracted["phone"] or "",
            company=extracted["company"] or "",
            interest=extracted["interest"] or "",
            source="inbound_demo",
            message=extracted["need_summary"] or "",
        )
    )
    await attach_lead_to_call(call_id, lead.id)
    await save_transcript(call_id, transcript, score_result)
    call = await update_call_status(call_id, "completed")
    active_sessions.pop(call_id, None)

    return {
        "call_id": call_id,
        "status": call.status if call else "completed",
        "lead": lead.model_dump(mode="json"),
        "call": call.model_dump(mode="json") if call else (await get_call(call_id)).model_dump(mode="json"),
        "lead_capture": extracted,
        "score": score_result["score"],
        "reasoning": score_result["reasoning"],
        "booking_made": score_result.get("booking_recommended", False),
        "follow_up_notes": score_result["follow_up_notes"],
    }
