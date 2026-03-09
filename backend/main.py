import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api import calls, dashboard, demo, leads, settings as settings_api
from api.websocket import router as websocket_router
from config import settings

logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title="LeadCall API",
    description="AI Voice Lead Qualification Agent powered by Gemini Live",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(leads.router, prefix="/api/leads", tags=["leads"])
app.include_router(calls.router, prefix="/api/calls", tags=["calls"])
app.include_router(demo.router, prefix="/api/demo", tags=["demo"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])
app.include_router(settings_api.router, prefix="/api/settings", tags=["settings"])
app.include_router(websocket_router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "leadcall-backend"}


@app.get("/")
async def root():
    return {"message": "LeadCall API powered by Gemini Live"}
