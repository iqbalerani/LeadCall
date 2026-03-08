# LeadCall — Technology Stack & Architecture
> AI Voice Agent That Instantly Calls & Qualifies Leads in Real-Time

---

## 🧱 Technology Stack

### Frontend
| Layer | Technology | Why |
|---|---|---|
| Framework | **React + Vite** | Fast, lightweight, easy to deploy |
| Styling | **Tailwind CSS** | Rapid UI development |
| Real-time Audio | **WebRTC (browser native)** | Handles mic input/output for live calls |
| State Management | **Zustand** | Simple, no boilerplate |
| Charts/Dashboard | **Recharts** | Lead stats, call volumes, conversion rates |
| Hosting | **Firebase Hosting or Cloud Run** | Fast CDN, ties into Google ecosystem |

---

### Backend
| Layer | Technology | Why |
|---|---|---|
| Runtime | **Python (FastAPI)** | Fast async API, great for streaming |
| Real-time Transport | **WebSockets** | Bidirectional audio streaming to Gemini |
| AI Engine | **Gemini Live API (gemini-2.0-flash-live)** | Real-time voice, interruption handling, context awareness |
| AI SDK | **Google GenAI SDK** | Required by hackathon rules |
| Voice Synthesis | **Gemini Live native voice output** | No extra TTS needed |
| Phone/WebRTC Bridge | **Daily.co or Livekit (open source)** | Connects browser audio to backend |
| Task Queue | **Google Cloud Tasks** | Triggers instant call on lead submission |
| Deployment | **Google Cloud Run** | Serverless, auto-scaling, GCP native |

---

### Database & Storage
| Layer | Technology | Why |
|---|---|---|
| Primary Database | **Firestore (NoSQL)** | Real-time updates, GCP native, no server management |
| Lead Storage | **Firestore Collections** | Leads, calls, transcripts, bookings |
| File Storage | **Google Cloud Storage** | Call recordings (optional) |
| Cache | **Redis (Cloud Memorystore)** | Session state during active calls |

---

### AI & Intelligence Layer
| Feature | Technology |
|---|---|
| Real-time voice conversation | **Gemini Live API** |
| Lead context understanding | **Gemini 2.0 Flash** (reads form data before call) |
| Transcript generation | **Gemini Live built-in transcription** |
| Lead scoring | **Gemini Pro** (post-call analysis) |
| Sentiment analysis | **Gemini Pro** (during/after call) |
| Calendar booking | **Google Calendar API** |

---

### Infrastructure & DevOps
| Tool | Purpose |
|---|---|
| **Google Cloud Run** | Backend container hosting |
| **Google Cloud Build** | CI/CD pipeline (bonus points IaC) |
| **Terraform** | Infrastructure as Code (hackathon bonus +0.2 pts) |
| **Docker** | Containerization |
| **GitHub** | Public code repository |
| **Google Cloud Logging** | Proof of deployment for judges |
| **Secret Manager** | API keys management |

---

## 🏗️ System Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        FRONTEND                             │
│  React Dashboard  │  Lead Form Widget  │  Live Call UI      │
└──────────┬──────────────────┬──────────────────┬────────────┘
           │ HTTPS/REST        │ WebSocket         │ WebRTC Audio
           ▼                   ▼                   ▼
┌─────────────────────────────────────────────────────────────┐
│                  GOOGLE CLOUD RUN (Backend)                 │
│                                                             │
│  FastAPI Server                                             │
│  ├── /api/leads          → Lead ingestion endpoint         │
│  ├── /api/call/initiate  → Trigger outbound call           │
│  ├── /ws/audio-stream    → WebSocket for live audio        │
│  └── /api/dashboard      → Stats, transcripts, leads       │
│                                                             │
│  LeadCall Agent Engine                                      │
│  ├── Lead Context Loader  (reads lead data before call)    │
│  ├── Gemini Live Session Manager                           │
│  ├── Conversation Flow Controller                          │
│  ├── Transcript Logger                                     │
│  └── Lead Scorer (post-call)                               │
└──────────┬──────────────────┬──────────────────────────────┘
           │                   │
           ▼                   ▼
┌──────────────────┐  ┌────────────────────────────────────┐
│   FIRESTORE DB   │  │     GEMINI LIVE API                │
│                  │  │                                    │
│  • leads         │  │  • Real-time audio streaming       │
│  • calls         │  │  • Natural interruption handling   │
│  • transcripts   │  │  • Built-in voice persona          │
│  • bookings      │  │  • Context-aware responses         │
│  • lead_scores   │  │  • Live transcription              │
└──────────────────┘  └────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────┐
│  GOOGLE CALENDAR API         │
│  Auto-book meetings from     │
│  successful lead calls       │
└──────────────────────────────┘
```

---

## 🔄 Core User Flow

### Flow 1: Lead Submits a Form
```
1. Lead fills out form on any website (your widget or API)
        ↓
2. POST /api/leads → Firestore stores lead data
        ↓
3. Cloud Tasks triggers /api/call/initiate within 60 seconds
        ↓
4. Backend loads lead context (name, interest, source)
        ↓
5. Gemini Live session opens with lead context pre-loaded
        ↓
6. WebRTC call connects lead's browser to Gemini Live
        ↓
7. AI agent greets lead by name, starts qualifying conversation
        ↓
8. Natural back-and-forth voice conversation with interruptions
        ↓
9. Agent books meeting via Google Calendar if lead qualifies
        ↓
10. Post-call: transcript + lead score saved to Firestore
        ↓
11. Dashboard updates in real-time
```

### Flow 2: Business Owner Reviews Dashboard
```
Dashboard shows:
├── Total leads today / this week / this month
├── Call completion rate
├── Qualified vs unqualified leads
├── Full call transcripts (searchable)
├── Lead scores with reasoning
├── Calendar bookings made by AI
└── Escalations needed (human follow-up flags)
```

---

## 🤖 Gemini Live Agent Conversation Design

```
SYSTEM PROMPT STRUCTURE:
┌─────────────────────────────────────────────┐
│ You are [Business Name]'s AI assistant.     │
│ You are calling [Lead Name] who enquired    │
│ about [Product/Service] from [Source].      │
│                                             │
│ Your goals:                                 │
│ 1. Confirm their interest                   │
│ 2. Understand their timeline                │
│ 3. Identify their budget range              │
│ 4. Book a meeting if qualified              │
│ 5. Politely end if not qualified            │
│                                             │
│ Personality: Friendly, professional,        │
│ concise. Never robotic. Handle              │
│ interruptions naturally.                    │
└─────────────────────────────────────────────┘
```

---

## 📁 Project Folder Structure

```
leadcall/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── LeadTable.jsx
│   │   │   ├── CallTranscript.jsx
│   │   │   ├── LiveCallUI.jsx
│   │   │   └── LeadForm.jsx
│   │   ├── pages/
│   │   │   ├── Home.jsx
│   │   │   ├── Leads.jsx
│   │   │   └── Settings.jsx
│   │   └── App.jsx
│   └── package.json
│
├── backend/
│   ├── main.py                  # FastAPI entry point
│   ├── agent/
│   │   ├── gemini_live.py       # Gemini Live API integration
│   │   ├── conversation.py      # Conversation flow logic
│   │   ├── lead_scorer.py       # Post-call lead scoring
│   │   └── context_loader.py    # Pre-call context preparation
│   ├── api/
│   │   ├── leads.py             # Lead CRUD endpoints
│   │   ├── calls.py             # Call initiation & management
│   │   └── dashboard.py         # Stats & analytics endpoints
│   ├── db/
│   │   └── firestore.py         # Firestore client
│   ├── requirements.txt
│   └── Dockerfile
│
├── infrastructure/
│   ├── main.tf                  # Terraform IaC (bonus points)
│   ├── variables.tf
│   └── outputs.tf
│
├── architecture/
│   └── diagram.png              # For submission
│
├── docker-compose.yml
└── README.md                    # Spin-up instructions
```

---

## ☁️ Google Cloud Services Used

| Service | Purpose | Required? |
|---|---|---|
| **Cloud Run** | Host FastAPI backend | ✅ Yes (mandatory) |
| **Firestore** | Lead & call database | ✅ Yes |
| **Gemini Live API (Vertex AI)** | Real-time voice agent | ✅ Yes |
| **Cloud Tasks** | Trigger call within 60s of lead | ✅ Yes |
| **Cloud Build** | CI/CD pipeline | ✅ Bonus |
| **Cloud Storage** | Call recordings | Optional |
| **Secret Manager** | API key management | Recommended |
| **Cloud Logging** | Proof of deployment for judges | ✅ Yes |
| **Memorystore (Redis)** | Session state during calls | Optional |

---

## 🧪 Demo Script (For Your 4-Minute Video)

```
00:00 - 00:30  Problem statement
               "Businesses lose 80% of leads because they follow up too late.
               The average response time is 47 hours. LeadCall responds in 60 seconds."

00:30 - 01:00  Show the dashboard (clean, professional)
               Walk through: leads list, call transcripts, lead scores

01:00 - 02:30  LIVE DEMO (the wow moment)
               - Submit a lead form live on screen
               - Watch the dashboard update instantly
               - See the call trigger in Cloud Logs (GCP proof)
               - Show the AI having a real voice conversation
               - Show interruption handling ("wait, can I ask something?")
               - Agent books a meeting

02:30 - 03:00  Show the transcript + lead score generated post-call

03:00 - 03:30  Architecture diagram walkthrough

03:30 - 04:00  "LeadCall is live at [URL]. Built on Google Cloud + Gemini Live API."
```

---

## 🎯 Bonus Points Checklist

- [ ] **+0.6 pts** — Publish blog on dev.to: *"How I built a real-time AI lead qualification agent with Gemini Live API"*
- [ ] **+0.2 pts** — Terraform IaC in `/infrastructure` folder in repo
- [ ] **+0.2 pts** — Join GDG Pakistan and add public profile link to submission

**Maximum possible score: 6.0 / 6.0**

---

*Built for the Gemini Live Agent Challenge 2026 | Google Cloud + Gemini Live API*
