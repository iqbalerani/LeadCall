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

Rules:
- Never invent or guess facts that were not explicitly stated.
- Leave fields empty if the caller has not said them yet.
- Do not create placeholder phone numbers, names, or email addresses.
"""


def _compact_text(value: str) -> str:
    return re.sub(r"[^a-z0-9+@]", "", (value or "").lower())


def _looks_supported_by_transcript(candidate: str, transcript_text: str) -> bool:
    compact_candidate = _compact_text(candidate)
    if not compact_candidate:
        return False
    return compact_candidate in _compact_text(transcript_text)


def _sanitize_phone(raw_phone: str) -> str:
    cleaned = re.sub(r"[^\d+]", "", raw_phone or "")
    if cleaned.count("+") > 1:
        cleaned = cleaned.replace("+", "")
    if cleaned and not cleaned.startswith("+") and cleaned.startswith("92"):
        cleaned = f"+{cleaned}"
    return cleaned


def _coalesce_need_summary(transcript: list[dict[str, Any]]) -> str:
    lead_turns = [entry.get("text", "").strip() for entry in transcript if entry.get("speaker") == "lead"]
    if not lead_turns:
        return ""
    summary = lead_turns[-1]
    if len(summary) >= 24:
        return summary
    return " ".join(turn for turn in lead_turns if turn).strip()


def _heuristic_extract(transcript: list[dict[str, Any]]) -> dict[str, Any]:
    lead_entries = [entry for entry in transcript if entry.get("speaker") == "lead"]
    joined = " ".join(entry.get("text", "") for entry in lead_entries)
    lower = joined.lower()
    compact_joined = re.sub(r"\s+", "", joined)
    email_match = re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", compact_joined)
    phone_match = re.search(r"(\+?\d[\d\s-]{8,}\d)", joined)
    name_match = re.search(r"(?:my name is|this is|i am)\s+([A-Za-z]+(?:\s+[A-Za-z]+){0,2})", joined, re.IGNORECASE)
    company_match = re.search(r"from\s+([A-Za-z][A-Za-z\s&.-]{1,60})", joined, re.IGNORECASE)

    interest = ""
    if "ai voice" in lower or "voice agent" in lower:
        interest = "AI voice agent"
    elif "demo" in lower:
        interest = "Demo request"
    elif "lead" in lower:
        interest = "Lead response automation"

    need_summary = _coalesce_need_summary(transcript)
    follow_up_notes = (
        "Continue the intake and confirm contact details."
        if not need_summary
        else "Lead captured from a live inbound intake conversation."
    )

    return {
        "name": name_match.group(1).strip().title() if name_match else "",
        "phone": _sanitize_phone(phone_match.group(1)) if phone_match else "",
        "email": email_match.group(0) if email_match else "",
        "company": company_match.group(1).strip().title() if company_match else "",
        "interest": interest,
        "need_summary": need_summary,
        "qualification_score": 0,
        "follow_up_notes": follow_up_notes,
    }


async def extract_lead_from_transcript(transcript: list[dict[str, Any]]) -> dict[str, Any]:
    lead_text = " ".join(entry.get("text", "") for entry in transcript if entry.get("speaker") == "lead")
    extracted = _heuristic_extract(transcript)
    if settings.gemini_mock_enabled:
        return extracted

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
        candidate_name = (data.get("name") or "").strip()
        candidate_phone = _sanitize_phone(data.get("phone") or "")
        candidate_email = (data.get("email") or "").replace(" ", "").strip()
        candidate_company = (data.get("company") or "").strip()

        if candidate_name and _looks_supported_by_transcript(candidate_name, lead_text):
            extracted["name"] = candidate_name
        if candidate_phone and re.search(r"\d{7,}", lead_text):
            extracted["phone"] = candidate_phone
        if candidate_email and ("@" in lead_text or ".com" in lead_text.lower()):
            extracted["email"] = candidate_email
        if candidate_company and _looks_supported_by_transcript(candidate_company, lead_text):
            extracted["company"] = candidate_company

        extracted["interest"] = (data.get("interest") or extracted["interest"] or "").strip()
        extracted["need_summary"] = (data.get("need_summary") or extracted["need_summary"] or "").strip()
        extracted["follow_up_notes"] = (
            (data.get("follow_up_notes") or extracted["follow_up_notes"] or "").strip()
        )
        extracted["qualification_score"] = int(
            data.get("qualification_score", extracted["qualification_score"] or 0)
        )
        return extracted
    except Exception:
        return extracted
