from agent.conversation import LeadContext
from db.models import Lead, SettingsModel


def load_lead_context(lead: Lead, settings: SettingsModel) -> LeadContext:
    return LeadContext(
        name=lead.name,
        email=lead.email,
        phone=lead.phone,
        company=lead.company or "",
        interest=lead.interest or "",
        source=lead.source or "",
        message=lead.message or "",
        business_name=settings.business_name,
        agent_name=settings.agent_name,
        qualification_questions=settings.qualification_questions,
        demo_mode="outbound",
    )


def load_inbound_demo_context(settings: SettingsModel) -> LeadContext:
    return LeadContext(
        name="there",
        email="",
        phone="",
        company="",
        interest="your services",
        source="inbound_demo",
        message="The caller is a new inbound prospect.",
        business_name=settings.business_name,
        agent_name=settings.agent_name,
        qualification_questions=settings.qualification_questions,
        demo_mode="inbound",
    )
