from pathlib import Path
import sys

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import app


client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200


def test_create_lead_and_list():
    response = client.post(
        "/api/leads",
        headers={"x-demo-api-key": "leadcall-demo-2026"},
        json={
            "name": "Ahmed Khan",
            "email": "ahmed@example.com",
            "phone": "+923001234567",
            "company": "TechStartup PK",
            "interest": "Enterprise Plan",
        },
    )
    assert response.status_code == 200
    lead_id = response.json()["id"]

    lead_response = client.get(f"/api/leads/{lead_id}")
    assert lead_response.status_code == 200

    list_response = client.get("/api/leads")
    assert list_response.status_code == 200


def test_dashboard_stats():
    response = client.get("/api/dashboard/stats")
    assert response.status_code == 200
    assert "today" in response.json()


def test_inbound_demo_endpoint_available_when_gemini_configured():
    response = client.post("/api/demo/inbound-call")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "initiated"
    assert body["call_id"]
    assert body["auth_token"].startswith("auth_tokens/")
    assert body["agent_name"]
    assert body["business_name"]
    assert body["agent_voice"]


def test_settings_round_trip():
    original = client.get("/api/settings")
    assert original.status_code == 200

    response = client.patch(
        "/api/settings",
        json={
            "business_name": "LeadCall Labs",
            "agent_voice": "Kore",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["business_name"] == "LeadCall Labs"
    assert body["agent_voice"] == "Kore"
