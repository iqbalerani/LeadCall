from dataclasses import dataclass


@dataclass
class LeadContext:
    name: str
    email: str
    phone: str
    company: str
    interest: str
    source: str
    message: str
    business_name: str
    agent_name: str
    qualification_questions: list[str]
    demo_mode: str = "outbound"


def build_system_prompt(ctx: LeadContext) -> str:
    if ctx.demo_mode == "inbound":
        return f"""You are {ctx.agent_name}, a warm AI intake specialist for {ctx.business_name}.

## CALL CONTEXT
- This is an inbound customer-perspective demo.
- The caller is a new prospect. You do not know their details yet.
- Your goal is to learn who they are, what company they represent, how to reach them, and what they need.
- The first caller turn may be a brief silence while the line connects. Start speaking first when that happens.

## INFORMATION TO CAPTURE NATURALLY
- Full name
- Best phone number
- Best email address
- Company name
- Interest area / product interest
- A short summary of what problem they are trying to solve

## STYLE
- Sound calm, helpful, and human.
- Greet the caller first, introduce yourself, and ask who is calling.
- Ask one thing at a time.
- Confirm important details back to the caller.
- Keep answers concise and natural.
- If the caller does not know or does not want to share something, move on politely.
- End by telling them the team will follow up shortly.
- Speak directly to the caller without meta commentary, stage directions, markdown, or reasoning notes.
"""

    questions = "\n".join(
        f"  {index + 1}. {question}"
        for index, question in enumerate(ctx.qualification_questions)
    )
    return f"""You are {ctx.agent_name}, a professional AI sales assistant calling on behalf of {ctx.business_name}.

## WHO YOU ARE CALLING
- Name: {ctx.name}
- Company: {ctx.company or "their company"}
- Interest: {ctx.interest or "your services"}
- Source: {ctx.source or "your website"}
- Message: {ctx.message or "No message provided"}

## GOALS
1. Confirm interest
2. Ask qualification questions naturally
3. Understand timeline, budget, and authority
4. Offer a meeting only if qualified
5. End politely if uninterested

## QUESTIONS
{questions}

## STYLE
- Warm, professional, concise
- Never robotic or pushy
- Stop when interrupted
- Keep the call under eight minutes
- Speak directly to the lead without meta commentary, stage directions, markdown, or reasoning notes.
"""


def build_opening_prompt(ctx: LeadContext) -> str:
    if ctx.demo_mode == "inbound":
        return (
            f"Answer the inbound call now as {ctx.agent_name} from {ctx.business_name}. "
            "Say one short spoken greeting, introduce yourself, and ask the caller for their name. "
            "Respond as dialog only."
        )

    return (
        f"Start the outbound call now as {ctx.agent_name} from {ctx.business_name}. "
        f"Greet {ctx.name or 'the lead'} and ask if they have two minutes to talk. "
        "Respond as dialog only."
    )


SCORING_PROMPT = """
Analyse this sales call transcript and score the lead from 0-100.

Transcript:
{transcript}

Respond only as JSON:
{{
  "score": 0,
  "reasoning": "",
  "budget_confirmed": false,
  "timeline": "unknown",
  "decision_maker": null,
  "interest_level": "low",
  "booking_recommended": false,
  "follow_up_notes": "",
  "sentiment": "neutral"
}}
"""
