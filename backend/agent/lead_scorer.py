from __future__ import annotations

import json
from typing import Any

from google import genai

from agent.conversation import SCORING_PROMPT
from config import settings


async def score_call(transcript: list[dict[str, Any]]) -> dict[str, Any]:
    if not transcript:
        return {
            "score": 0,
            "reasoning": "No transcript available.",
            "budget_confirmed": False,
            "timeline": "unknown",
            "decision_maker": None,
            "interest_level": "low",
            "booking_recommended": False,
            "follow_up_notes": "Call ended before a usable transcript was produced.",
            "sentiment": "neutral",
        }

    if settings.gemini_mock_enabled:
        return {
            "score": 82,
            "reasoning": "Strong buying intent, confirmed budget, and a near-term timeline.",
            "budget_confirmed": True,
            "timeline": "within_month",
            "decision_maker": True,
            "interest_level": "high",
            "booking_recommended": True,
            "follow_up_notes": "Lead is ready for a fast human follow-up call.",
            "sentiment": "positive",
        }

    client = genai.Client(api_key=settings.gemini_api_key)
    prompt = SCORING_PROMPT.format(transcript=json.dumps(transcript))
    try:
        response = await client.aio.models.generate_content(
            model=settings.gemini_pro_model,
            contents=prompt,
        )
        return _safe_parse_score((response.text or "").strip())
    except Exception:
        return {
            "score": 60,
            "reasoning": "Fallback score used because post-call analysis failed.",
            "budget_confirmed": None,
            "timeline": "unknown",
            "decision_maker": None,
            "interest_level": "medium",
            "booking_recommended": False,
            "follow_up_notes": "Review transcript manually.",
            "sentiment": "neutral",
        }


def _safe_parse_score(payload: str) -> dict[str, Any]:
    if payload.startswith("```"):
        payload = payload.strip("`")
        payload = payload.replace("json", "", 1).strip()
    data = json.loads(payload)
    return {
        "score": int(data.get("score", 0)),
        "reasoning": data.get("reasoning", ""),
        "budget_confirmed": data.get("budget_confirmed"),
        "timeline": data.get("timeline", "unknown"),
        "decision_maker": data.get("decision_maker"),
        "interest_level": data.get("interest_level", "unknown"),
        "booking_recommended": bool(data.get("booking_recommended", False)),
        "follow_up_notes": data.get("follow_up_notes", ""),
        "sentiment": data.get("sentiment", "neutral"),
    }
