# LeadCall

LeadCall is an AI voice lead qualification MVP built for the Gemini Live Agent Challenge 2026. It captures inbound leads, schedules a voice follow-up within 60 seconds, runs a real-time Gemini Live conversation, scores the lead, and displays everything in a polished dashboard.

## Stack

- Frontend: React, Vite, Tailwind CSS, Zustand, Recharts
- Backend: FastAPI, WebSockets, Google GenAI SDK
- Data: Firestore
- Queue: Cloud Tasks
- Hosting: Cloud Run (backend), Firebase Hosting (frontend)
- IaC: Terraform

## Local setup

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### Remotion Video

```bash
cd video
npm install
copy .env.example .env
npm run video:capture
npm run video:voice
npm run video:render
```

The Remotion workspace renders the hackathon submission video and thumbnail into `video/out/`.

## Demo flow

1. Open the Demo page.
2. Submit a lead using the configured `x-demo-api-key`.
3. Wait for the countdown.
4. Start the in-browser live voice session and watch the transcript stream.
5. Review the lead score in the dashboard.

## Deployment

### Backend

```bash
cd backend
gcloud builds submit --config ../infrastructure/cloudbuild.yaml
```

### Frontend

```bash
cd frontend
npm install
npm run build
firebase deploy --only hosting
```

## Notes

- `POST /api/leads` requires `x-demo-api-key`.
- Calendar booking is intentionally optional and can be enabled later.
- Audio recording is not part of the MVP.
- Set `MOCK_GEMINI_LIVE=true` if you want the full demo flow without a real Gemini key.
- If Cloud Tasks is not available locally, the Demo page falls back to its own 60-second timer and initiates the call from the browser.
- The `video/` workspace uses mocked API responses for deterministic capture footage and Google Cloud Text-to-Speech for judge-facing narration.
