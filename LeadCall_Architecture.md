# LeadCall Architecture

This diagram reflects the current MVP implementation in this repository, including:

- React + Vite frontend routes for dashboard, leads, calls, demo, and settings
- FastAPI APIs plus the live WebSocket audio transport
- Gemini Live for real-time voice and Gemini Flash for scoring/extraction
- Firestore, Cloud Tasks, and Google Calendar integration points
- Local-development fallbacks for demos when cloud services are unavailable

## High-Level Diagram

```mermaid
flowchart LR
    subgraph U["Users"]
        Prospect["Prospect / Demo User"]
        Ops["Sales Team / Judge"]
    end

    subgraph F["Frontend - React + Vite"]
        Demo["Demo Page\nSubmit lead, countdown, live transcript"]
        Dashboard["Dashboard\nStats, leads, call history"]
        Settings["Settings\nBusiness profile, agent persona, questions"]
        CallHook["useCall hook\nMic capture, audio playback, WS client"]
        State["Zustand Store"]
    end

    subgraph B["Backend - FastAPI on Cloud Run"]
        LeadsAPI["/api/leads"]
        CallsAPI["/api/calls"]
        DashboardAPI["/api/dashboard"]
        DemoAPI["/api/demo"]
        SettingsAPI["/api/settings"]
        WS["/ws/call/{call_id}"]
        SessionMgr["Session Manager"]
        Context["Context Loader"]
        Conversation["Conversation Prompt Builder"]
        Scorer["Lead Scorer"]
    end

    subgraph AI["Google AI"]
        GeminiLive["Gemini Live API\nRealtime voice + transcription"]
        GeminiFlash["Gemini Flash\nPost-call scoring and extraction"]
    end

    subgraph Data["Data + Google Cloud Services"]
        Firestore["Firestore\nleads, calls, settings"]
        Tasks["Cloud Tasks\n60 second delayed trigger"]
        Calendar["Google Calendar\nMeeting booking scaffold"]
        Secrets["Env / Secret Manager"]
        Logs["Cloud Logging"]
    end

    subgraph Local["Local Demo Fallbacks"]
        InMemory["In-memory data store"]
        BrowserTimer["Frontend countdown fallback"]
        MockVoice["Mock Gemini session"]
    end

    Prospect --> Demo
    Ops --> Dashboard
    Ops --> Settings

    Demo --> State
    Dashboard --> State
    Settings --> State
    Demo --> CallHook
    Dashboard --> CallHook

    Demo -->|"POST create lead"| LeadsAPI
    Demo -->|"POST inbound demo start"| DemoAPI
    Dashboard -->|"GET stats, leads, calls"| DashboardAPI
    Dashboard -->|"GET / PATCH lead and call data"| LeadsAPI
    Dashboard -->|"GET calls / end call"| CallsAPI
    Settings -->|"GET / PATCH settings"| SettingsAPI
    CallHook -->|"WS audio_start, audio_chunk, audio_end"| WS

    LeadsAPI --> Firestore
    LeadsAPI --> Tasks
    Tasks -->|"POST /api/calls/initiate/{lead_id}"| CallsAPI
    CallsAPI --> Firestore
    DashboardAPI --> Firestore
    DemoAPI --> Firestore
    SettingsAPI --> Firestore

    CallsAPI --> SessionMgr
    DemoAPI --> SessionMgr
    WS --> SessionMgr
    SessionMgr --> Context
    SessionMgr --> Conversation
    Conversation --> GeminiLive
    Context --> GeminiLive
    WS <-->|Realtime PCM audio + transcript events| GeminiLive
    SessionMgr --> Scorer
    Scorer --> GeminiFlash
    Scorer --> Firestore
    SessionMgr --> Calendar
    B --> Secrets
    B --> Logs

    LeadsAPI -. development fallback .-> InMemory
    DashboardAPI -. development fallback .-> InMemory
    SettingsAPI -. development fallback .-> InMemory
    CallsAPI -. no Cloud Tasks available .-> BrowserTimer
    SessionMgr -. mock mode .-> MockVoice

    classDef frontend fill:#10233f,stroke:#6aa6ff,color:#eaf2ff,stroke-width:1px;
    classDef backend fill:#13291f,stroke:#49c27d,color:#eefdf5,stroke-width:1px;
    classDef ai fill:#2d1b4d,stroke:#b18cff,color:#f5efff,stroke-width:1px;
    classDef cloud fill:#3a2a13,stroke:#f0b35a,color:#fff6e8,stroke-width:1px;
    classDef local fill:#3b1620,stroke:#ff7a9a,color:#fff1f4,stroke-width:1px;
    classDef user fill:#1d2433,stroke:#aab7cf,color:#f8fbff,stroke-width:1px;

    class Demo,Dashboard,Settings,CallHook,State frontend;
    class LeadsAPI,CallsAPI,DashboardAPI,DemoAPI,SettingsAPI,WS,SessionMgr,Context,Conversation,Scorer backend;
    class GeminiLive,GeminiFlash ai;
    class Firestore,Tasks,Calendar,Secrets,Logs cloud;
    class InMemory,BrowserTimer,MockVoice local;
    class Prospect,Ops user;
```

## How To Read It

- The demo page creates outbound leads and can also start the inbound live demo flow.
- The `useCall` hook owns browser microphone capture, WebSocket transport, and agent audio playback.
- FastAPI handles CRUD APIs plus the `/ws/call/{call_id}` realtime stream.
- `GeminiLiveSession` manages the live voice conversation, while `lead_scorer.py` sends transcripts to Gemini Flash after the call.
- Firestore stores leads, calls, transcripts, scores, and settings.
- Cloud Tasks is used in production to trigger a call after 60 seconds, while local demos fall back to a browser timer.

## Source Of Truth

- Mermaid source: `LeadCall_Diagram.mermaid`
- Backend entrypoint: `backend/main.py`
- Live transport: `backend/api/websocket.py`
- Gemini session orchestration: `backend/agent/gemini_live.py`
- Frontend routes: `frontend/src/App.jsx`
- Frontend call transport: `frontend/src/hooks/useCall.js`
