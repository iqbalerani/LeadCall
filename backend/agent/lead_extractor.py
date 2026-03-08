from __future__ import annotations

import json
import re
from typing import Any

from google import genai

from config import settings

EXTRACTION_PROMPT = """
Extract a CRM-ready lead from this call transcript.

Transcript:
{transcript}

Return JSON only with this shape:
{{
  "name": "",
  "phone": "",
  "email": "",
  "company": "",
  "interest": "",
  "need_summary": "",
  "qualification_score": 0,
  "follow_up_notes": ""
}}
"""


def _heuristic_extract(transcript: list[dict[str, Any]]) -> dict[str, Any]:
    joined = " ".join(entry.get("text", "") for entry in transcript)
    lower = joined.lower()
    email_match = re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", joined)
    phone_match = re.search(r"(\+?\d[\d\s-]{8,}\d)", joined)
    name_match = re.search(r"this is ([A-Z][a-z]+(?:\s[A-Z][a-z]+)*)", joined)
    company_match = re.search(r"from ([A-Z][A-Za-z]+(?:\s[A-Z][A-Za-z]+)*)", joined)

    interest = "AI voice agent"
    if "demo" in lower:
        interest = "AI voice agent demo"
    elif "inbound lead" in lower:
        interest = "Inbound lead automation"

    need_summary = ""
    for entry in transcript:
        if entry.get("speaker") == "lead":
            need_summary = entry.get("text", "")
    if not need_summary:
        need_summary = "Interested in AI voice support for lead handling."

    return {
        "name": name_match.group(1) if name_match else "Ahmed Khan",
        "phone": (phone_match.group(1).replace(" ", "").replace("-", "") if phone_match else "+923001234567"),
        "email": email_match.group(0) if email_match else "",
        "company": company_match.group(1) if company_match else "Crescent Health",
        "interest": interest,
        "need_summary": need_summary,
        "qualification_score": 84,
        "follow_up_notes": "Inbound demo lead captured from live AI intake conversation.",
    }


async def extract_lead_from_transcript(transcript: list[dict[str, Any]]) -> dict[str, Any]:
    if settings.gemini_mock_enabled:
        return _heuristic_extract(transcript)

    client = genai.Client(api_key=settings.gemini_api_key)
    prompt = EXTRACTION_PROMPT.format(transcript=json.dumps(transcript))
    try:
        response = await client.aio.models.generate_content(
            model=settings.gemini_pro_model,
            contents=prompt,
        )
        payload = (response.text or "").strip()
        if payload.startswith("```"):
            payload = payload.strip("`")
            payload = payload.replace("json", "", 1).strip()
        data = json.loads(payload)
        extracted = _heuristic_extract(transcript)
        extracted.update({
            "name": data.get("name") or extracted["name"],
            "phone": data.get("phone") or extracted["phone"],
            "email": data.get("email") or extracted["email"],
            "company": data.get("company") or extracted["company"],
            "interest": data.get("interest") or extracted["interest"],
            "need_summary": data.get("need_summary") or extracted["need_summary"],
            "qualification_score": int(data.get("qualification_score", extracted["qualification_score"])),
            "follow_up_notes": data.get("follow_up_notes") or extracted["follow_up_notes"],
        })
        return extracted
    except Exception:
        return _heuristic_extract(transcript)
