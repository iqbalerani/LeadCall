from datetime import timedelta

from fastapi import APIRouter, HTTPException
from google import genai
from google.genai import types

from agent.lead_extractor import extract_lead_from_transcript
from agent.lead_scorer import score_call
from agent.session_manager import active_sessions
from config import settings
from db.firestore import attach_lead_to_call, create_call, create_lead, get_call, get_call_settings, save_transcript, update_call_status
from db.models import CallCreate, InboundDemoCompleteRequest, InboundLeadCreate, InboundTranscriptRequest, utcnow

router = APIRouter()


@router.post("/inbound-call")
async def create_inbound_demo_call():
    if not settings.has_valid_gemini_live_config:
        raise HTTPException(
            status_code=503,
            detail="Inbound live voice requires a valid GEMINI_API_KEY with MOCK_GEMINI_LIVE=false.",
        )
    call = await create_call(CallCreate(lead_id=None))
    call_settings = await get_call_settings()
    client = genai.Client(api_key=settings.gemini_api_key)
    new_session_expire_time = utcnow() + timedelta(minutes=5)
    expire_time = utcnow() + timedelta(minutes=30)
    token = await client.aio.auth_tokens.create(
        config=types.CreateAuthTokenConfig(
            http_options=types.HttpOptions(api_version="v1alpha"),
            uses=4,
            new_session_expire_time=new_session_expire_time,
            expire_time=expire_time,
            live_connect_constraints=types.LiveConnectConstraints(
                model=f"models/{settings.gemini_live_model}",
            ),
        )
    )
    return {
        "call_id": call.id,
        "status": call.status,
        "auth_token": token.name,
        "expires_at": new_session_expire_time,
        "agent_name": call_settings.agent_name,
        "business_name": call_settings.business_name,
        "agent_voice": call_settings.agent_voice,
        "live_model": settings.gemini_live_model,
    }


@router.post("/inbound-call/{call_id}/complete")
async def complete_inbound_demo_call(call_id: str, payload: InboundDemoCompleteRequest):
    session = active_sessions.get(call_id)
    if session:
        await session.stop()

    transcript = [entry.model_dump(mode="json") for entry in payload.transcript]
    extracted = payload.capture.model_dump()
    if not extracted["name"] or not (extracted["phone"] or extracted["email"]) or not extracted["need_summary"]:
        fallback = await extract_lead_from_transcript(transcript)
        extracted = {**fallback, **{key: value for key, value in extracted.items() if value}}

    if not extracted["name"] or not (extracted["phone"] or extracted["email"]) or not extracted["need_summary"]:
        raise HTTPException(
            status_code=422,
            detail="Inbound lead capture is incomplete. Name, one contact method, and need summary are required.",
        )

    score_result = await score_call(transcript)
    if extracted.get("qualification_score") is not None:
        score_result["score"] = extracted["qualification_score"]
    score_result["reasoning"] = score_result.get("reasoning") or "Inbound lead captured from the customer-perspective demo."
    score_result["follow_up_notes"] = extracted.get("follow_up_notes", "")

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
        "completion_reason": payload.completion_reason,
    }


@router.post("/inbound-call/extract")
async def extract_inbound_lead_capture(payload: InboundTranscriptRequest):
    transcript = [entry.model_dump(mode="json") for entry in payload.transcript]
    return await extract_lead_from_transcript(transcript)
