from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal, Optional

from pydantic import BaseModel, EmailStr, Field


LeadStatus = Literal["new", "calling", "qualified", "unqualified", "booked", "failed"]
CallStatus = Literal["initiated", "in_progress", "completed", "failed", "no_answer"]


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TranscriptEntry(BaseModel):
    speaker: Literal["agent", "lead"]
    text: str
    timestamp: datetime = Field(default_factory=utcnow)


class BookingDetails(BaseModel):
    calendar_event_id: Optional[str] = None
    datetime: Optional[datetime] = None
    meeting_link: Optional[str] = None


class QualificationData(BaseModel):
    budget_confirmed: Optional[bool] = None
    timeline: str = "unknown"
    decision_maker: Optional[bool] = None
    interest_level: str = "unknown"


class LeadBase(BaseModel):
    name: str
    email: EmailStr | None = None
    phone: str
    company: Optional[str] = ""
    interest: Optional[str] = ""
    source: Optional[str] = "website_contact_form"
    message: Optional[str] = ""


class LeadCreate(LeadBase):
    email: EmailStr


class InboundLeadCreate(LeadBase):
    email: EmailStr | None = None


class LeadUpdate(BaseModel):
    status: Literal["qualified", "unqualified", "booked"]


class Lead(LeadBase):
    id: str
    status: LeadStatus = "new"
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)
    metadata: dict[str, Any] = Field(default_factory=dict)


class CallRecord(BaseModel):
    id: str
    lead_id: str | None = None
    status: CallStatus = "initiated"
    started_at: datetime = Field(default_factory=utcnow)
    ended_at: Optional[datetime] = None
    duration_seconds: int = 0
    transcript: list[TranscriptEntry | dict[str, Any]] = Field(default_factory=list)
    lead_score: int = 0
    score_reasoning: str = ""
    sentiment: str = "neutral"
    booking_made: bool = False
    booking_details: BookingDetails = Field(default_factory=BookingDetails)
    qualification_data: QualificationData = Field(default_factory=QualificationData)
    created_at: datetime = Field(default_factory=utcnow)
    follow_up_notes: str = ""


class CallCreate(BaseModel):
    lead_id: str | None = None
    status: CallStatus = "initiated"


class InboundLeadCapture(BaseModel):
    name: str = ""
    phone: str = ""
    email: str = ""
    company: str = ""
    interest: str = ""
    need_summary: str = ""
    follow_up_notes: str = ""
    qualification_score: int | None = None


class InboundDemoCompleteRequest(BaseModel):
    transcript: list[TranscriptEntry] = Field(default_factory=list)
    capture: InboundLeadCapture = Field(default_factory=InboundLeadCapture)
    completion_reason: Literal["ai_completed", "operator_error", "network_error"] = "ai_completed"


class InboundTranscriptRequest(BaseModel):
    transcript: list[TranscriptEntry] = Field(default_factory=list)


class SettingsModel(BaseModel):
    id: str = "business-settings"
    business_name: str = "Acme Corp"
    agent_name: str = "Lea"
    agent_persona: str = "friendly and professional"
    agent_voice: str = "Aoede"
    qualification_questions: list[str] = Field(
        default_factory=lambda: [
            "What's your timeline for getting started?",
            "How many people are on your sales team?",
            "What's your monthly budget for sales tools?",
        ]
    )
    calendar_booking_enabled: bool = False
    call_trigger_delay: int = 60
    working_hours: dict[str, str] = Field(
        default_factory=lambda: {
            "start": "09:00",
            "end": "18:00",
            "timezone": "Asia/Karachi",
        }
    )


class SettingsUpdate(BaseModel):
    business_name: str | None = None
    agent_name: str | None = None
    agent_persona: str | None = None
    agent_voice: str | None = None
    qualification_questions: list[str] | None = None
    calendar_booking_enabled: bool | None = None
    call_trigger_delay: int | None = None
    working_hours: dict[str, str] | None = None
