# LeadCall

LeadCall is a Gemini-powered voice agent MVP for the Gemini Live Agent Challenge 2026. It captures inbound leads, triggers a call within 60 seconds, runs a live voice conversation over Gemini Live, scores the lead, and surfaces the result in a polished dashboard.

This repo is optimized for a hackathon demo:

- Real-time Gemini Live voice is the centerpiece
- The frontend is demo-first and visually polished
- Google Cloud deployment is included and automated with PowerShell + Cloud Build
- Local development stays easy with in-memory and timer fallbacks when cloud services are unavailable

## What judges can see

- Outbound demo: submit a lead, wait for the 60-second countdown, then watch the AI call flow, live transcript, and score update
- Inbound demo: act as the caller while the AI answers live, extracts lead details from the conversation, and auto-builds the lead record
- Dashboard: lead stats, call volume, conversion funnel, recent leads, and active call state
- Settings: tune business name, agent persona, questions, and voice without touching code

## Stack

- Frontend: React, Vite, Tailwind CSS, Zustand, Recharts
- Backend: FastAPI, WebSockets, Google Gen AI SDK
- AI: Gemini Live for real-time voice, Gemini Flash for scoring and extraction
- Data: Firestore with automatic in-memory fallback for local development
- Queueing: Cloud Tasks with automatic browser-timer fallback for local development
- Hosting: Cloud Run for backend, Firebase Hosting for frontend
- Infra: Terraform for stable Google Cloud resources
- Demo media: Remotion workspace in `video/`

## Repo layout

```text
LeadCall/
|-- README.md
|-- docker-compose.yml
|-- deploy.ps1
|-- backend/
|   |-- main.py
|   |-- config.py
|   |-- requirements.txt
|   |-- agent/
|   |-- api/
|   |-- db/
|   |-- services/
|   |-- tests/
|   `-- utils/
|-- frontend/
|   |-- package.json
|   |-- src/
|   `-- .env.production.example
|-- infrastructure/
|   |-- cloudbuild.yaml
|   |-- main.tf
|   |-- outputs.tf
|   `-- variables.tf
`-- video/
```

## Core product flow

### Outbound lead flow

1. A lead is submitted from the demo form or `POST /api/leads`
2. The backend stores the lead
3. Cloud Tasks schedules `/api/calls/initiate/{lead_id}` after 60 seconds
4. In local development, the frontend falls back to its own 60-second timer if Cloud Tasks is unavailable
5. The browser opens `WS /ws/call/{call_id}` and streams microphone audio
6. Gemini Live streams voice and transcript responses back in real time
7. The backend scores the conversation and updates the lead and call records

### Inbound customer demo

1. The frontend calls `POST /api/demo/inbound-call`
2. The backend creates a call and returns a short-lived Gemini auth token
3. The user speaks as the prospect
4. The app continuously extracts lead fields from the live transcript
5. On completion, the lead is created automatically and scored for follow-up

## Local development

### Prerequisites

- Node.js 20+
- Python 3.12+
- npm
- A Gemini API key for real live voice

Optional for full cloud-backed local runs:

- Google Cloud SDK (`gcloud`)
- Firebase CLI
- Service account credentials for Firestore and Cloud Tasks

### 1. Backend setup

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn main:app --reload --port 8000
```

### 2. Frontend setup

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### 3. Docker Compose option

```powershell
docker compose up --build
```

This starts:

- Backend on `http://localhost:8000`
- Frontend on `http://localhost:5173`

## Environment variables

### Backend: `backend/.env`

Start from `backend/.env.example`.

```env
GOOGLE_CLOUD_PROJECT=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
GOOGLE_CLOUD_REGION=us-central1

GEMINI_API_KEY=your-gemini-api-key
GEMINI_LIVE_MODEL=gemini-2.5-flash-native-audio-preview-12-2025
GEMINI_PRO_MODEL=gemini-2.5-flash

FIRESTORE_DATABASE=(default)
GOOGLE_CALENDAR_ID=primary

APP_ENV=development
CORS_ORIGINS=http://localhost:5173
SECRET_KEY=replace-me-with-a-long-secret
DEMO_API_KEY=leadcall-demo-2026
CALL_TRIGGER_DELAY_SECONDS=60

CLOUD_TASKS_QUEUE=leadcall-queue
CLOUD_TASKS_LOCATION=us-central1
BACKEND_URL=http://localhost:8000

MOCK_GEMINI_LIVE=false
MOCK_TASKS=false
```

### Frontend: `frontend/.env`

Start from `frontend/.env.example`.

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_BASE_URL=ws://localhost:8000
VITE_APP_NAME=LeadCall
VITE_DEMO_API_KEY=leadcall-demo-2026
```

### Production frontend env

The deploy script writes `frontend/.env.production.local` automatically. Manual builds can start from `frontend/.env.production.example`.

## Local fallback behavior

LeadCall is intentionally forgiving for demos and local development:

- If Firestore credentials are missing in development, the backend transparently uses an in-memory store
- If Cloud Tasks cannot run locally, `POST /api/leads` still works and the frontend uses its own countdown timer
- If `MOCK_GEMINI_LIVE=true` or `GEMINI_API_KEY` is missing, outbound demo flows can still be shown without live Gemini audio
- The inbound live customer demo requires a valid Gemini Live configuration and does not run in mock mode

## API overview

Base URL for local backend: `http://localhost:8000`

### Health

- `GET /health`
- `GET /`

### Leads

- `POST /api/leads`
  - Requires header: `x-demo-api-key`
  - Creates a lead and attempts to enqueue the call trigger
- `GET /api/leads?page=1&limit=20&status=all`
- `GET /api/leads/{lead_id}`
- `PATCH /api/leads/{lead_id}`

Example:

```http
POST /api/leads
x-demo-api-key: leadcall-demo-2026
Content-Type: application/json

{
  "name": "Ahmed Khan",
  "email": "ahmed@example.com",
  "phone": "+923001234567",
  "company": "TechStartup PK",
  "interest": "Enterprise Plan",
  "source": "website_contact_form",
  "message": "I need AI calling for my sales team"
}
```

### Calls

- `POST /api/calls/initiate/{lead_id}`
- `GET /api/calls?page=1&limit=20&status=all`
- `GET /api/calls/{call_id}`
- `POST /api/calls/{call_id}/end`

### Dashboard

- `GET /api/dashboard/stats`
- `GET /api/dashboard/call-volume?period=7d`

### Settings

- `GET /api/settings`
- `PATCH /api/settings`

### Demo

- `POST /api/demo/inbound-call`
- `POST /api/demo/inbound-call/extract`
- `POST /api/demo/inbound-call/{call_id}/complete`

## WebSocket contract

LeadCall's core real-time voice transport is:

`WS /ws/call/{call_id}`

### Client -> server

```json
{ "type": "audio_start", "lead_id": "lead-id", "call_id": "call-id", "mode": "outbound" }
{ "type": "audio_start", "call_id": "call-id", "mode": "inbound_demo" }
{ "type": "audio_chunk", "data": "base64-encoded-pcm-audio" }
{ "type": "audio_stream_end" }
{ "type": "audio_end" }
```

### Server -> client

```json
{ "type": "agent_audio", "data": "base64-encoded-pcm-audio" }
{ "type": "transcript_update", "speaker": "agent", "text": "Hello..." }
{ "type": "transcript_update", "speaker": "lead", "text": "Hi..." }
{ "type": "call_status", "status": "in_progress" }
{ "type": "lead_score", "score": 82, "reasoning": "...", "booking_made": true, "follow_up_notes": "..." }
{ "type": "error", "message": "..." }
```

## Frontend routes

- `/dashboard`
- `/leads`
- `/calls`
- `/demo`
- `/settings`

The `/demo` page is the most important judge-facing route.

## Testing

### Backend smoke tests

```powershell
cd backend
.venv\Scripts\activate
pytest
```

Current smoke coverage includes:

- health endpoint
- lead creation and retrieval
- dashboard stats
- inbound demo endpoint
- settings round-trip

## Google Cloud deployment

The MVP deployment target is:

- Backend: Cloud Run
- Frontend: Firebase Hosting
- Build pipeline: Cloud Build
- Supporting services: Firestore, Cloud Tasks, Secret Manager, IAM

### Fast path

Run the included deployment script from the repo root:

```powershell
.\deploy.ps1
```

The script will:

1. Verify `gcloud`, `firebase`, and `npm`
2. Validate Google Cloud and Firebase authentication
3. Enable required Google Cloud APIs
4. Ensure Firestore, Cloud Tasks, Secret Manager, and runtime IAM exist
5. Upload the Gemini API key to Secret Manager
6. Deploy the backend with Cloud Build and Cloud Run
7. Read the live Cloud Run URL
8. Update backend `BACKEND_URL` and `CORS_ORIGINS`
9. Generate `frontend/.env.production.local`
10. Build the frontend
11. Deploy the frontend to Firebase Hosting
12. Run smoke checks unless `-SkipSmokeChecks` is passed

### Required auth before deploy

```powershell
gcloud auth login
gcloud auth application-default login
firebase login
```

### Required config before deploy

Set real values in `backend/.env` for:

- `GOOGLE_CLOUD_PROJECT`
- `GEMINI_API_KEY`
- `SECRET_KEY`

Recommended:

- `GOOGLE_CALENDAR_ID`
- `CORS_ORIGINS`
- `DEMO_API_KEY`

### Manual deployment notes

Infrastructure and rollout logic live in:

- `deploy.ps1`
- `infrastructure/cloudbuild.yaml`
- `infrastructure/main.tf`

Terraform in this repo is intentionally scoped to stable infrastructure. The application rollout is still Cloud Build and CLI-driven for speed during the MVP.

## Demo script suggestion

For the strongest hackathon walkthrough:

1. Open `/demo`
2. Run the outbound demo and submit a fresh lead
3. Show the 60-second countdown and Cloud Task fallback message
4. Start the browser voice session and speak with the AI
5. Show the live transcript and final score
6. Switch to inbound mode
7. Accept the simulated incoming call and speak as the customer
8. Show the lead card auto-filling live
9. Open `/dashboard` and `/leads` to show the saved result

## Known MVP limitations

- Browser audio is the live demo transport; PSTN or telephony is not part of this MVP
- Calendar booking is scaffolded but not yet a full production workflow
- Firestore and Cloud Tasks are optional in local development because the app falls back gracefully
- The demo API key is intended for hackathon and demo protection, not full production auth

## Supporting docs

- `LeadCall_Architecture.md`
- `LeadCall_Diagram.mermaid`

## Submission note

LeadCall is built specifically for the Gemini Live Agent Challenge 2026. The most important review path is the live Gemini voice experience on the demo page, followed by the dashboard proof that every conversation becomes a scored, actionable lead.
