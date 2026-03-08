# LeadCall — Agent Build Instructions
> Complete specification for AI coding agents to build the LeadCall MVP
> Hackathon: Gemini Live Agent Challenge 2026 | Category: Live Agent
> Solo builder from Pakistan | Deadline: March 16, 2026

---

## 🧭 Prime Directive

You are building **LeadCall** — an AI-powered voice agent that automatically calls new leads within 60 seconds of form submission, qualifies them via a natural real-time voice conversation using Gemini Live API, scores them, books meetings, and displays everything on a clean business dashboard.

**This is a hackathon MVP. Prioritise:**
1. Working Gemini Live API real-time voice integration above all else
2. A polished, impressive demo-worthy UI
3. Clean Google Cloud deployment
4. Reproducible code with clear README

**Do not:**
- Over-engineer edge cases
- Build features not listed here
- Use any AI provider other than Google Gemini
- Skip the GCP deployment — it is a judging requirement

---

## 📁 Complete Project Structure

```
leadcall/
├── README.md                          # Spin-up instructions (required for judges)
├── docker-compose.yml                 # Local dev orchestration
├── .env.example                       # Template for environment variables
├── .gitignore
│
├── frontend/                          # React + Vite application
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── config/
│       │   └── constants.js           # API URLs, config
│       ├── hooks/
│       │   ├── useLeads.js            # Lead data fetching
│       │   ├── useCall.js             # WebRTC + call state
│       │   └── useWebSocket.js        # WS connection
│       ├── store/
│       │   └── useStore.js            # Zustand global state
│       ├── components/
│       │   ├── layout/
│       │   │   ├── Sidebar.jsx
│       │   │   ├── TopBar.jsx
│       │   │   └── Layout.jsx
│       │   ├── dashboard/
│       │   │   ├── StatsCard.jsx
│       │   │   ├── StatsGrid.jsx
│       │   │   ├── CallVolumeChart.jsx
│       │   │   └── ConversionFunnel.jsx
│       │   ├── leads/
│       │   │   ├── LeadTable.jsx
│       │   │   ├── LeadRow.jsx
│       │   │   ├── LeadStatusBadge.jsx
│       │   │   └── LeadDetailDrawer.jsx
│       │   ├── calls/
│       │   │   ├── LiveCallBanner.jsx
│       │   │   ├── CallTranscript.jsx
│       │   │   ├── AudioVisualizer.jsx
│       │   │   └── CallHistory.jsx
│       │   ├── forms/
│       │   │   └── DemoLeadForm.jsx   # Demo form to trigger a call live
│       │   └── shared/
│       │       ├── Button.jsx
│       │       ├── Badge.jsx
│       │       ├── Modal.jsx
│       │       └── LoadingSpinner.jsx
│       └── pages/
│           ├── Dashboard.jsx
│           ├── Leads.jsx
│           ├── Calls.jsx
│           ├── DemoPage.jsx           # Live demo page for judges
│           └── Settings.jsx
│
├── backend/                           # Python FastAPI application
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .env.example
│   ├── main.py                        # FastAPI app entry point
│   ├── config.py                      # Settings and env vars
│   ├── agent/
│   │   ├── __init__.py
│   │   ├── gemini_live.py             # Gemini Live API integration (CORE)
│   │   ├── conversation.py            # Conversation flow & prompts
│   │   ├── context_loader.py          # Pre-call lead context preparation
│   │   ├── lead_scorer.py             # Post-call scoring with Gemini
│   │   └── session_manager.py         # Manage active call sessions
│   ├── api/
│   │   ├── __init__.py
│   │   ├── leads.py                   # Lead CRUD routes
│   │   ├── calls.py                   # Call management routes
│   │   ├── dashboard.py               # Stats & analytics routes
│   │   └── websocket.py               # WebSocket audio streaming route
│   ├── db/
│   │   ├── __init__.py
│   │   ├── firestore.py               # Firestore client & helpers
│   │   └── models.py                  # Pydantic models / schemas
│   ├── services/
│   │   ├── __init__.py
│   │   ├── calendar.py                # Google Calendar booking
│   │   └── tasks.py                   # Cloud Tasks trigger
│   └── utils/
│       ├── __init__.py
│       └── audio.py                   # Audio format helpers
│
└── infrastructure/                    # Terraform IaC (bonus +0.2 pts)
    ├── main.tf
    ├── variables.tf
    ├── outputs.tf
    └── cloudbuild.yaml                # Cloud Build CI/CD
```

---

## ⚙️ Environment Variables

### Backend `.env`
```env
# Google Cloud
GOOGLE_CLOUD_PROJECT=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
GOOGLE_CLOUD_REGION=us-central1

# Gemini
GEMINI_API_KEY=your-gemini-api-key
GEMINI_LIVE_MODEL=gemini-2.0-flash-live-001
GEMINI_PRO_MODEL=gemini-2.0-flash

# Firestore
FIRESTORE_DATABASE=(default)

# Google Calendar
GOOGLE_CALENDAR_ID=your-calendar-id

# App
APP_ENV=development
CORS_ORIGINS=http://localhost:5173,https://your-frontend-url.com
SECRET_KEY=your-secret-key-min-32-chars
CALL_TRIGGER_DELAY_SECONDS=60

# Cloud Tasks
CLOUD_TASKS_QUEUE=leadcall-queue
CLOUD_TASKS_LOCATION=us-central1
BACKEND_URL=https://your-cloud-run-url.com
```

### Frontend `.env`
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_BASE_URL=ws://localhost:8000
VITE_APP_NAME=LeadCall
```

---

## 🗄️ Database Schema (Firestore Collections)

### Collection: `leads`
```json
{
  "id": "auto-generated",
  "name": "Ahmed Khan",
  "email": "ahmed@example.com",
  "phone": "+923001234567",
  "company": "TechStartup PK",
  "interest": "Enterprise Plan",
  "source": "website_contact_form",
  "message": "I need AI calling for my sales team",
  "status": "new | calling | qualified | unqualified | booked | failed",
  "created_at": "2026-03-07T10:00:00Z",
  "updated_at": "2026-03-07T10:05:00Z",
  "metadata": {}
}
```

### Collection: `calls`
```json
{
  "id": "auto-generated",
  "lead_id": "ref-to-leads-doc",
  "status": "initiated | in_progress | completed | failed | no_answer",
  "started_at": "2026-03-07T10:01:00Z",
  "ended_at": "2026-03-07T10:08:00Z",
  "duration_seconds": 420,
  "transcript": [
    {
      "speaker": "agent | lead",
      "text": "Hi Ahmed, this is Lea calling from LeadCall...",
      "timestamp": "2026-03-07T10:01:05Z"
    }
  ],
  "lead_score": 82,
  "score_reasoning": "Strong buying intent, clear budget, timeline within 30 days",
  "sentiment": "positive | neutral | negative",
  "booking_made": true,
  "booking_details": {
    "calendar_event_id": "google-cal-event-id",
    "datetime": "2026-03-10T14:00:00Z",
    "meeting_link": "https://meet.google.com/xyz"
  },
  "qualification_data": {
    "budget_confirmed": true,
    "timeline": "within_month",
    "decision_maker": true,
    "interest_level": "high"
  },
  "created_at": "2026-03-07T10:01:00Z"
}
```

### Collection: `settings`
```json
{
  "id": "business-settings",
  "business_name": "Acme Corp",
  "agent_name": "Lea",
  "agent_persona": "friendly and professional",
  "qualification_questions": [
    "What's your timeline for getting started?",
    "How many people are on your sales team?",
    "What's your monthly budget for sales tools?"
  ],
  "calendar_booking_enabled": true,
  "call_trigger_delay": 60,
  "working_hours": {
    "start": "09:00",
    "end": "18:00",
    "timezone": "Asia/Karachi"
  }
}
```

---

## 🔌 Backend — Full API Specification

### Base URL: `https://your-cloud-run-url.com`

---

### Leads API

#### `POST /api/leads`
Create a new lead and trigger a call.
```json
// Request Body
{
  "name": "string (required)",
  "email": "string (required)",
  "phone": "string (required)",
  "company": "string (optional)",
  "interest": "string (optional)",
  "source": "string (optional)",
  "message": "string (optional)"
}

// Response 201
{
  "id": "lead-id",
  "status": "new",
  "call_scheduled_in_seconds": 60,
  "message": "Lead created. Call will be initiated in 60 seconds."
}
```

#### `GET /api/leads`
Get all leads with pagination.
```
Query params: page=1, limit=20, status=all|new|qualified|unqualified|booked
Response 200: { leads: [...], total: 100, page: 1, pages: 5 }
```

#### `GET /api/leads/{lead_id}`
Get single lead with full call history.
```
Response 200: { ...lead, calls: [...] }
```

#### `PATCH /api/leads/{lead_id}`
Update lead status manually.
```json
// Request Body
{ "status": "qualified | unqualified | booked" }
```

---

### Calls API

#### `POST /api/calls/initiate/{lead_id}`
Manually trigger a call for a lead.
```
Response 200: { call_id: "...", status: "initiated" }
```

#### `GET /api/calls`
Get all calls with filters.
```
Query params: page=1, limit=20, status=all|completed|failed, lead_id=optional
```

#### `GET /api/calls/{call_id}`
Get full call details including transcript.

#### `POST /api/calls/{call_id}/end`
Force end an active call.

---

### Dashboard API

#### `GET /api/dashboard/stats`
```json
// Response 200
{
  "today": {
    "leads": 12,
    "calls_made": 10,
    "qualified": 6,
    "bookings": 3,
    "conversion_rate": 0.5
  },
  "this_week": { ... },
  "this_month": { ... },
  "all_time": { ... }
}
```

#### `GET /api/dashboard/call-volume`
```
Query params: period=7d|30d|90d
Response: [{ date: "2026-03-01", calls: 5, qualified: 3 }, ...]
```

---

### WebSocket — Real-Time Audio Streaming

#### `WS /ws/call/{call_id}`

This is the **core of the application**. Full bidirectional audio streaming.

**Client → Server messages:**
```json
// Start audio stream
{ "type": "audio_start", "lead_id": "...", "call_id": "..." }

// Send audio chunk (base64 encoded PCM 16kHz mono)
{ "type": "audio_chunk", "data": "base64-encoded-pcm-audio" }

// End call
{ "type": "audio_end" }
```

**Server → Client messages:**
```json
// Agent speaking audio (base64 PCM)
{ "type": "agent_audio", "data": "base64-encoded-pcm-audio" }

// Real-time transcript update
{ "type": "transcript_update", "speaker": "agent|lead", "text": "Hello Ahmed..." }

// Call status update
{ "type": "call_status", "status": "in_progress|completed|failed" }

// Lead score (sent when call ends)
{ "type": "lead_score", "score": 82, "reasoning": "...", "booking_made": true }

// Error
{ "type": "error", "message": "..." }
```

---

## 🤖 Backend — Core Agent Code

### `backend/agent/gemini_live.py`
```python
"""
Core Gemini Live API integration for real-time voice calling.
This is the heart of LeadCall.
"""
import asyncio
import base64
import json
import logging
from typing import AsyncGenerator, Optional
import websockets
from google import genai
from google.genai import types
from .conversation import build_system_prompt
from .context_loader import LeadContext

logger = logging.getLogger(__name__)

GEMINI_LIVE_MODEL = "gemini-2.0-flash-live-001"

# Audio config - 16kHz mono PCM16 for input, 24kHz for output
INPUT_AUDIO_CONFIG = types.LiveConnectConfig(
    response_modalities=["AUDIO", "TEXT"],
    speech_config=types.SpeechConfig(
        voice_config=types.VoiceConfig(
            prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Aoede")
        )
    ),
    input_audio_transcription=types.AudioTranscriptionConfig(),
    output_audio_transcription=types.AudioTranscriptionConfig(),
)


class GeminiLiveSession:
    """
    Manages a single real-time voice call session with Gemini Live API.
    Handles bidirectional audio streaming, transcription, and interruptions.
    """

    def __init__(self, lead_context: LeadContext, call_id: str):
        self.lead_context = lead_context
        self.call_id = call_id
        self.client = genai.Client()
        self.session = None
        self.is_active = False
        self.transcript = []
        self._send_queue: asyncio.Queue = asyncio.Queue()
        self._receive_callbacks = []

    def on_receive(self, callback):
        """Register a callback for incoming data from Gemini."""
        self._receive_callbacks.append(callback)

    async def _notify(self, event_type: str, data: dict):
        for cb in self._receive_callbacks:
            await cb(event_type, data)

    async def start(self):
        """Open Gemini Live session with lead context."""
        system_prompt = build_system_prompt(self.lead_context)
        config = INPUT_AUDIO_CONFIG
        config.system_instruction = system_prompt

        async with self.client.aio.live.connect(
            model=GEMINI_LIVE_MODEL,
            config=config
        ) as session:
            self.session = session
            self.is_active = True
            logger.info(f"Gemini Live session started for call {self.call_id}")

            # Run send and receive loops concurrently
            await asyncio.gather(
                self._send_loop(),
                self._receive_loop()
            )

    async def _send_loop(self):
        """Continuously send audio chunks to Gemini from the queue."""
        while self.is_active:
            try:
                audio_chunk = await asyncio.wait_for(
                    self._send_queue.get(), timeout=1.0
                )
                if audio_chunk is None:  # Sentinel to stop
                    break
                await self.session.send(
                    input={"data": audio_chunk, "mime_type": "audio/pcm;rate=16000"},
                    end_of_turn=False
                )
            except asyncio.TimeoutError:
                continue
            except Exception as e:
                logger.error(f"Send loop error: {e}")
                break

    async def _receive_loop(self):
        """Receive responses from Gemini and forward to callbacks."""
        async for response in self.session.receive():
            if not self.is_active:
                break

            # Handle audio output from Gemini (agent speaking)
            if response.data:
                audio_b64 = base64.b64encode(response.data).decode()
                await self._notify("agent_audio", {"data": audio_b64})

            # Handle real-time transcription
            if response.server_content:
                sc = response.server_content

                # Agent transcript
                if sc.output_transcription and sc.output_transcription.text:
                    text = sc.output_transcription.text
                    self.transcript.append({"speaker": "agent", "text": text})
                    await self._notify("transcript_update", {
                        "speaker": "agent",
                        "text": text
                    })

                # Lead transcript (input transcription)
                if sc.input_transcription and sc.input_transcription.text:
                    text = sc.input_transcription.text
                    self.transcript.append({"speaker": "lead", "text": text})
                    await self._notify("transcript_update", {
                        "speaker": "lead",
                        "text": text
                    })

                # Turn complete
                if sc.turn_complete:
                    await self._notify("turn_complete", {})

    async def send_audio(self, audio_bytes: bytes):
        """Queue an audio chunk to be sent to Gemini."""
        await self._send_queue.put(audio_bytes)

    async def stop(self):
        """Gracefully end the Gemini session."""
        self.is_active = False
        await self._send_queue.put(None)  # Sentinel
        if self.session:
            await self.session.close()
        logger.info(f"Gemini Live session ended for call {self.call_id}")
```

---

### `backend/agent/conversation.py`
```python
"""
Conversation flow design and system prompt construction.
The quality of this prompt determines call quality.
"""
from dataclasses import dataclass
from typing import List


@dataclass
class LeadContext:
    name: str
    email: str
    phone: str
    company: str
    interest: str
    source: str
    message: str
    business_name: str
    agent_name: str
    qualification_questions: List[str]


def build_system_prompt(ctx: LeadContext) -> str:
    """Build a rich, context-aware system prompt for the Gemini agent."""

    questions_formatted = "\n".join(
        f"  {i+1}. {q}" for i, q in enumerate(ctx.qualification_questions)
    )

    return f"""You are {ctx.agent_name}, a professional AI sales assistant calling on behalf of {ctx.business_name}.

## WHO YOU ARE CALLING
- Name: {ctx.name}
- Company: {ctx.company or "their company"}
- They enquired about: {ctx.interest or "your services"}
- Source: {ctx.source or "your website"}
- Their message: {ctx.message or "No message provided"}

## YOUR MISSION
Have a warm, natural conversation to:
1. Confirm their interest and understand their needs
2. Ask the qualification questions below naturally (not like a robot)
3. Gauge buying intent, timeline, and budget
4. Book a meeting if they are qualified
5. Politely wrap up if they are not a good fit

## QUALIFICATION QUESTIONS TO ASK NATURALLY
{questions_formatted}

## PERSONALITY & VOICE
- Warm, professional, and human — never robotic
- Conversational — adjust based on their responses
- Concise — do not speak for more than 30 seconds at a time
- Handle interruptions naturally — if they start speaking, stop and listen
- If they ask a question you cannot answer, say "Great question — I'll make sure our team covers that in the meeting"

## CONVERSATION FLOW
1. Opening: "Hi, is this {ctx.name}? Great! I'm {ctx.agent_name} calling from {ctx.business_name}. You recently reached out about {ctx.interest or 'our services'} — do you have 2 minutes to chat?"
2. If no/bad time: "No problem at all! When would be a better time? I can have someone call you back." → Log preferred time and end call politely.
3. If yes: Proceed with natural conversation and qualification questions
4. Closing qualified: "Wonderful! I'd love to book you in for a quick 20-minute call with our team. Does [suggest a time] work for you?"
5. Closing unqualified: "I appreciate your time, {ctx.name}. I'll send you some resources over email and you can reach out whenever you're ready. Have a great day!"

## CRITICAL RULES
- NEVER make up pricing, promises, or specific product details you are not given
- NEVER be pushy or aggressive
- ALWAYS be honest if you do not know something
- Keep the call under 8 minutes
- If the lead is abusive or clearly uninterested after 2 attempts, end the call politely
"""


# Qualification scoring criteria for post-call analysis
SCORING_PROMPT = """
Analyse this sales call transcript and score the lead from 0-100.

Transcript:
{transcript}

Score based on:
- Budget: Did they confirm they have budget? (25 points)
- Timeline: Are they looking to buy within 30 days? (25 points)  
- Authority: Are they the decision maker? (25 points)
- Need: Do they have a clear, urgent need? (25 points)

Respond ONLY in this exact JSON format:
{{
  "score": 0-100,
  "reasoning": "One sentence explanation",
  "budget_confirmed": true/false,
  "timeline": "immediate/within_month/within_quarter/unknown",
  "decision_maker": true/false/unknown,
  "interest_level": "high/medium/low",
  "booking_recommended": true/false,
  "follow_up_notes": "Any important notes for the sales team"
}}
"""
```

---

### `backend/api/websocket.py`
```python
"""
WebSocket endpoint for real-time audio streaming between browser and Gemini.
"""
import asyncio
import base64
import json
import logging
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from ..agent.gemini_live import GeminiLiveSession
from ..agent.context_loader import load_lead_context
from ..agent.lead_scorer import score_call
from ..db.firestore import (
    get_lead, update_call_status, save_transcript, get_call_settings
)

router = APIRouter()
logger = logging.getLogger(__name__)

# Track active sessions: call_id -> GeminiLiveSession
active_sessions: dict[str, GeminiLiveSession] = {}


@router.websocket("/ws/call/{call_id}")
async def call_websocket(websocket: WebSocket, call_id: str):
    await websocket.accept()
    logger.info(f"WebSocket connected for call {call_id}")

    session: GeminiLiveSession | None = None

    try:
        # Expect first message to be audio_start with lead_id
        init_msg = await websocket.receive_json()
        if init_msg.get("type") != "audio_start":
            await websocket.send_json({"type": "error", "message": "Expected audio_start"})
            return

        lead_id = init_msg["lead_id"]

        # Load lead and business settings
        lead = await get_lead(lead_id)
        settings = await get_call_settings()
        if not lead:
            await websocket.send_json({"type": "error", "message": "Lead not found"})
            return

        # Build context and start Gemini session
        context = load_lead_context(lead, settings)
        session = GeminiLiveSession(context, call_id)
        active_sessions[call_id] = session

        # Register callback: forward Gemini output to WebSocket client
        async def on_gemini_event(event_type: str, data: dict):
            try:
                await websocket.send_json({"type": event_type, **data})
            except Exception:
                pass

        session.on_receive(on_gemini_event)

        # Update call status
        await update_call_status(call_id, "in_progress")
        await websocket.send_json({"type": "call_status", "status": "in_progress"})

        # Start Gemini session in background
        gemini_task = asyncio.create_task(session.start())

        # Main loop: receive audio from browser, forward to Gemini
        while True:
            try:
                msg = await asyncio.wait_for(websocket.receive_json(), timeout=30)
            except asyncio.TimeoutError:
                logger.warning(f"Call {call_id} timed out (no audio for 30s)")
                break

            msg_type = msg.get("type")

            if msg_type == "audio_chunk":
                audio_bytes = base64.b64decode(msg["data"])
                await session.send_audio(audio_bytes)

            elif msg_type == "audio_end":
                logger.info(f"Call {call_id} ended by client")
                break

    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected for call {call_id}")

    finally:
        # Clean up session
        if session:
            await session.stop()
            transcript = session.transcript

            # Score the call with Gemini
            score_result = await score_call(transcript)

            # Save everything to Firestore
            await save_transcript(call_id, transcript, score_result)
            await update_call_status(call_id, "completed")

            # Notify client of final score
            try:
                await websocket.send_json({
                    "type": "lead_score",
                    "score": score_result.get("score", 0),
                    "reasoning": score_result.get("reasoning", ""),
                    "booking_made": score_result.get("booking_recommended", False),
                    "follow_up_notes": score_result.get("follow_up_notes", "")
                })
                await websocket.send_json({"type": "call_status", "status": "completed"})
            except Exception:
                pass

        if call_id in active_sessions:
            del active_sessions[call_id]

        logger.info(f"Call {call_id} fully cleaned up")
```

---

### `backend/main.py`
```python
"""FastAPI application entry point."""
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .api import leads, calls, dashboard
from .api.websocket import router as ws_router

logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title="LeadCall API",
    description="AI Voice Lead Qualification Agent powered by Gemini Live API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(leads.router, prefix="/api/leads", tags=["leads"])
app.include_router(calls.router, prefix="/api/calls", tags=["calls"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])
app.include_router(ws_router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "leadcall-backend"}


@app.get("/")
async def root():
    return {"message": "LeadCall API — Powered by Gemini Live"}
```

---

### `backend/requirements.txt`
```
fastapi==0.115.0
uvicorn[standard]==0.30.0
websockets==13.0
google-genai==1.0.0
google-cloud-firestore==2.19.0
google-cloud-tasks==2.16.0
google-cloud-storage==2.18.0
google-auth==2.35.0
pydantic==2.8.0
pydantic-settings==2.5.0
python-dotenv==1.0.1
httpx==0.27.0
python-multipart==0.0.12
```

---

### `backend/Dockerfile`
```dockerfile
FROM python:3.12-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy app
COPY . .

# Expose port
EXPOSE 8080

# Run with uvicorn
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "4"]
```

---

## 🎨 Frontend — UI Specification

### Design Direction
**Aesthetic: Dark professional SaaS dashboard**
- Background: `#0A0F1E` (deep navy)
- Card backgrounds: `#111827` with `#1F2937` borders
- Primary accent: `#3B82F6` (electric blue)
- Success: `#10B981` (emerald)
- Warning: `#F59E0B` (amber)
- Danger: `#EF4444` (red)
- Text primary: `#F9FAFB`
- Text secondary: `#9CA3AF`
- Font: `'DM Sans'` for body, `'Space Grotesk'` for headings/numbers

### Dashboard Page Layout
```
┌─────────────────────────────────────────────────────────┐
│  SIDEBAR (240px)          │  MAIN CONTENT               │
│  ┌─────────────────────┐  │  ┌───────────────────────┐  │
│  │  🎯 LeadCall        │  │  │  TOP BAR              │  │
│  │                     │  │  │  "Dashboard"  [+ New  │  │
│  │  📊 Dashboard       │  │  │   Lead Demo]          │  │
│  │  👥 Leads           │  │  └───────────────────────┘  │
│  │  📞 Calls           │  │                             │
│  │  🎮 Live Demo       │  │  ┌──────┐┌──────┐┌──────┐  │
│  │  ⚙️  Settings       │  │  │LEADS ││CALLS ││QUAL. │  │
│  │                     │  │  │  24  ││  19  ││  58% │  │
│  │  ─────────────────  │  │  └──────┘└──────┘└──────┘  │
│  │  🔴 LIVE CALL       │  │                             │
│  │  Ahmed K. (2:34)    │  │  [Call Volume Chart 7d]     │
│  └─────────────────────┘  │                             │
│                            │  [Recent Leads Table]       │
└─────────────────────────────────────────────────────────┘
```

### Live Call Banner Component
When a call is active, show a pulsing banner at top of dashboard:
```
┌──────────────────────────────────────────────────────────┐
│  🔴 LIVE  │  AI calling Ahmed Khan  │  02:34  │  [End]  │
│           │  ████████░░░░ Audio     │         │         │
└──────────────────────────────────────────────────────────┘
```

### Lead Table Columns
| # | Name | Company | Status | Score | Called | Actions |
|---|------|---------|--------|-------|--------|---------|

**Status badges:**
- `new` → Grey pill "New"
- `calling` → Blue pulsing pill "Calling..."
- `qualified` → Green pill "Qualified"
- `unqualified` → Red pill "Not Qualified"
- `booked` → Purple pill "Meeting Booked"
- `failed` → Orange pill "Call Failed"

### Demo Page
This page is **critical for the hackathon demo video**.
- Clean centered layout
- Headline: "See LeadCall in Action"
- Sub: "Fill in the form below. Our AI agent will call you within 60 seconds."
- Form fields: Name, Phone, Company, Interest
- Big CTA button: "Submit & Trigger AI Call"
- After submit: Live countdown timer "AI calling in 00:58..."
- Live transcript feed appears as the call happens
- Lead score card appears after call ends

---

## 🖥️ Frontend — Core Hooks

### `src/hooks/useCall.js`
```javascript
import { useEffect, useRef, useState, useCallback } from 'react'
import useStore from '../store/useStore'

export function useCall(callId) {
  const wsRef = useRef(null)
  const audioContextRef = useRef(null)
  const processorRef = useRef(null)
  const [status, setStatus] = useState('idle')
  const { addTranscriptEntry, setLeadScore, setCallStatus } = useStore()

  const startCall = useCallback(async (leadId) => {
    if (!callId || !leadId) return

    // Set up AudioContext for capturing mic input
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const audioContext = new AudioContext({ sampleRate: 16000 })
    audioContextRef.current = audioContext

    const source = audioContext.createMediaStreamSource(stream)
    const processor = audioContext.createScriptProcessor(4096, 1, 1)
    processorRef.current = processor

    // Connect WebSocket
    const wsUrl = `${import.meta.env.VITE_WS_BASE_URL}/ws/call/${callId}`
    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      setStatus('connecting')
      ws.send(JSON.stringify({ type: 'audio_start', lead_id: leadId, call_id: callId }))
    }

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data)

      switch (msg.type) {
        case 'call_status':
          setStatus(msg.status)
          setCallStatus(callId, msg.status)
          break

        case 'agent_audio':
          // Play agent audio through speakers
          playAudio(msg.data, audioContext)
          break

        case 'transcript_update':
          addTranscriptEntry(callId, { speaker: msg.speaker, text: msg.text })
          break

        case 'lead_score':
          setLeadScore(callId, msg)
          break

        case 'error':
          console.error('Call error:', msg.message)
          setStatus('error')
          break
      }
    }

    ws.onclose = () => setStatus('ended')

    // Capture mic audio and send to server
    processor.onaudioprocess = (e) => {
      if (ws.readyState !== WebSocket.OPEN) return
      const pcm = float32ToPCM16(e.inputBuffer.getChannelData(0))
      const b64 = arrayBufferToBase64(pcm)
      ws.send(JSON.stringify({ type: 'audio_chunk', data: b64 }))
    }

    source.connect(processor)
    processor.connect(audioContext.destination)
    setStatus('in_progress')

  }, [callId])

  const endCall = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'audio_end' }))
      wsRef.current.close()
    }
    processorRef.current?.disconnect()
    audioContextRef.current?.close()
    setStatus('ended')
  }, [])

  return { status, startCall, endCall }
}

// Helpers
function float32ToPCM16(float32Array) {
  const buffer = new ArrayBuffer(float32Array.length * 2)
  const view = new DataView(buffer)
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]))
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true)
  }
  return buffer
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  bytes.forEach(b => binary += String.fromCharCode(b))
  return btoa(binary)
}

async function playAudio(base64Data, audioContext) {
  const binary = atob(base64Data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const audioBuffer = await audioContext.decodeAudioData(bytes.buffer)
  const source = audioContext.createBufferSource()
  source.buffer = audioBuffer
  source.connect(audioContext.destination)
  source.start()
}
```

---

## ☁️ Google Cloud Deployment

### `backend/cloudbuild.yaml`
```yaml
steps:
  # Build Docker image
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'build'
      - '-t'
      - 'gcr.io/$PROJECT_ID/leadcall-backend:$COMMIT_SHA'
      - './backend'

  # Push to Container Registry
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'push'
      - 'gcr.io/$PROJECT_ID/leadcall-backend:$COMMIT_SHA'

  # Deploy to Cloud Run
  - name: 'gcr.io/google.com/cloudsdktool/cloud-sdk'
    entrypoint: gcloud
    args:
      - 'run'
      - 'deploy'
      - 'leadcall-backend'
      - '--image=gcr.io/$PROJECT_ID/leadcall-backend:$COMMIT_SHA'
      - '--region=us-central1'
      - '--platform=managed'
      - '--allow-unauthenticated'
      - '--port=8080'
      - '--memory=2Gi'
      - '--cpu=2'
      - '--min-instances=1'
      - '--max-instances=10'
      - '--set-env-vars=GOOGLE_CLOUD_PROJECT=$PROJECT_ID'
      - '--set-secrets=GEMINI_API_KEY=gemini-api-key:latest'

images:
  - 'gcr.io/$PROJECT_ID/leadcall-backend:$COMMIT_SHA'
```

### Manual Deployment Commands
```bash
# 1. Authenticate
gcloud auth login
gcloud config set project YOUR_PROJECT_ID

# 2. Enable required APIs
gcloud services enable \
  run.googleapis.com \
  firestore.googleapis.com \
  cloudtasks.googleapis.com \
  secretmanager.googleapis.com \
  aiplatform.googleapis.com \
  cloudbuild.googleapis.com

# 3. Create Firestore database
gcloud firestore databases create --region=us-central1

# 4. Store secrets
echo -n "YOUR_GEMINI_API_KEY" | gcloud secrets create gemini-api-key --data-file=-

# 5. Build and deploy backend
cd backend
gcloud builds submit --tag gcr.io/YOUR_PROJECT_ID/leadcall-backend
gcloud run deploy leadcall-backend \
  --image gcr.io/YOUR_PROJECT_ID/leadcall-backend \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 2Gi \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest

# 6. Deploy frontend (Firebase Hosting)
cd ../frontend
npm run build
npx firebase deploy --only hosting
```

---

## 🏗️ Terraform IaC (Bonus +0.2 pts)

### `infrastructure/main.tf`
```hcl
terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# Cloud Run Service
resource "google_cloud_run_v2_service" "backend" {
  name     = "leadcall-backend"
  location = var.region

  template {
    containers {
      image = "gcr.io/${var.project_id}/leadcall-backend:latest"
      
      resources {
        limits = {
          cpu    = "2"
          memory = "2Gi"
        }
      }

      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = var.project_id
      }

      env {
        name = "GEMINI_API_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.gemini_key.secret_id
            version = "latest"
          }
        }
      }
    }
    
    scaling {
      min_instance_count = 1
      max_instance_count = 10
    }
  }
}

# Allow public access
resource "google_cloud_run_service_iam_member" "public" {
  service  = google_cloud_run_v2_service.backend.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Firestore Database
resource "google_firestore_database" "main" {
  project     = var.project_id
  name        = "(default)"
  location_id = var.region
  type        = "FIRESTORE_NATIVE"
}

# Secret Manager
resource "google_secret_manager_secret" "gemini_key" {
  secret_id = "gemini-api-key"
  replication {
    auto {}
  }
}

# Cloud Tasks Queue
resource "google_cloud_tasks_queue" "call_queue" {
  name     = "leadcall-queue"
  location = var.region

  rate_limits {
    max_dispatches_per_second = 10
  }

  retry_config {
    max_attempts = 3
  }
}
```

---

## 📖 README.md (Required for Judges)

```markdown
# LeadCall — AI Voice Lead Qualification Agent

> Powered by Gemini Live API | Built for Gemini Live Agent Challenge 2026

LeadCall automatically calls new leads within 60 seconds of form submission 
and qualifies them through a real-time natural voice conversation.

## 🚀 Quick Start (Local)

### Prerequisites
- Python 3.12+
- Node.js 20+
- Google Cloud account with billing enabled
- Gemini API key

### 1. Clone and install
git clone https://github.com/your-username/leadcall.git
cd leadcall

### 2. Backend setup
cd backend
cp .env.example .env
# Fill in your API keys in .env
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

### 3. Frontend setup
cd ../frontend
cp .env.example .env
# Set VITE_API_BASE_URL=http://localhost:8000
npm install
npm run dev

### 4. Open in browser
http://localhost:5173

### 5. Test a call
- Navigate to the Demo page
- Fill in the lead form with your phone number
- Watch the AI agent call you in 60 seconds

## ☁️ Cloud Deployment
See /infrastructure/README.md for full GCP deployment instructions.

## 🏗️ Architecture
See /architecture/diagram.png

## 🧪 Tech Stack
- Frontend: React + Vite + Tailwind CSS
- Backend: Python + FastAPI + WebSockets  
- AI: Google Gemini Live API (gemini-2.0-flash-live-001)
- Database: Google Firestore
- Hosting: Google Cloud Run
- IaC: Terraform
```

---

## 📋 Build Order for Agent

Execute tasks in this exact order:

### Phase 1: Foundation (Day 1-2)
- [ ] Create project structure exactly as specified above
- [ ] Set up `backend/` FastAPI app with health endpoint
- [ ] Configure Firestore connection and create collections
- [ ] Set up `frontend/` React + Vite + Tailwind
- [ ] Implement lead creation API (`POST /api/leads`)
- [ ] Verify local Docker Compose works

### Phase 2: Core Agent (Day 3-4)
- [ ] Implement `agent/gemini_live.py` — Gemini Live session management
- [ ] Implement `agent/conversation.py` — system prompt builder
- [ ] Implement `agent/context_loader.py` — lead context preparation
- [ ] Implement `api/websocket.py` — WebSocket audio relay
- [ ] Test Gemini Live voice response end-to-end locally

### Phase 3: Frontend (Day 5-6)
- [ ] Build Layout + Sidebar + TopBar
- [ ] Build Dashboard page with StatsGrid
- [ ] Build Leads page with LeadTable
- [ ] Build Live Demo page with form + real-time transcript feed
- [ ] Implement `useCall` hook for WebRTC audio capture
- [ ] Wire frontend to backend APIs

### Phase 4: Intelligence (Day 7)
- [ ] Implement `agent/lead_scorer.py` — post-call Gemini analysis
- [ ] Implement lead status updates after scoring
- [ ] Build CallTranscript component with scrolling updates
- [ ] Build LeadDetailDrawer showing full call transcript + score

### Phase 5: Cloud (Day 8)
- [ ] Write Dockerfile and test container build
- [ ] Deploy backend to Google Cloud Run
- [ ] Deploy frontend to Firebase Hosting
- [ ] Write Terraform IaC in `/infrastructure`
- [ ] Set up Cloud Build CI/CD pipeline
- [ ] Verify Cloud Logging shows deployment (screenshot for judges)

### Phase 6: Polish & Submit (Day 9-10)
- [ ] Record 4-minute demo video (follow script in Architecture.md)
- [ ] Write architecture diagram PNG
- [ ] Write blog post on dev.to for +0.6 bonus points
- [ ] Join GDG Pakistan chapter for +0.2 bonus points
- [ ] Submit on Devpost with all required fields

---

## ⚠️ Critical Reminders

1. **Gemini Live API is the core** — if audio streaming doesn't work, nothing else matters
2. **WebSocket connection must handle reconnects** — calls drop in demo = fail
3. **The demo video wins the hackathon** — make the UI look stunning
4. **GCP proof is mandatory** — capture Cloud Logging screenshots early
5. **Keep the README crystal clear** — judges must be able to reproduce
6. **Submit before March 16, 5PM PT** — not March 17

---

*LeadCall — Gemini Live Agent Challenge 2026*
*Category: Live Agents | Builder: Solo | Stack: Google Cloud + Gemini Live API*
