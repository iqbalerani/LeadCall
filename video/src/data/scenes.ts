import type { SceneSpec, VoiceoverManifest } from "../types";
import voiceoverManifest from "./voiceover-manifest.json";

export const FPS = 30;
export const TRANSITION_DURATION_IN_FRAMES = 18;

export const SCENES: SceneSpec[] = [
  {
    id: "cold-open",
    label: "Problem",
    title: "Most inbound leads go cold before a human ever calls back.",
    caption:
      "LeadCall compresses first response time from hours to under one minute and turns the first touch into a live Gemini voice conversation.",
    narration:
      "Sales teams lose momentum in the gap between a form submit and the first response. LeadCall closes that gap by calling a new lead in sixty seconds and turning that first touch into a live Gemini conversation.",
    fallbackDurationInFrames: 360,
    accent: "#38bdf8",
    tone: "problem",
    transition: "fade",
    stats: [
      { label: "Response time", value: "60 sec" },
      { label: "Live medium", value: "Voice first" },
      { label: "Judge hook", value: "Beyond chat" }
    ]
  },
  {
    id: "product-reveal",
    label: "LeadCall",
    title: "An AI lead-response desk built for the Gemini Live Agent Challenge.",
    caption:
      "The app pairs a polished operator dashboard with a real-time voice agent that speaks, listens, handles interruptions, and scores every conversation.",
    narration:
      "This is LeadCall, an AI voice agent built for the Gemini Live Agent Challenge. It combines a clean operator dashboard with a real-time workflow that speaks, listens, handles interruptions, and records every important detail.",
    fallbackDurationInFrames: 420,
    accent: "#60a5fa",
    tone: "product",
    transition: "slide-left",
    capture: {
      still: "captures/demo-outbound-still.png"
    },
    stats: [
      { label: "Frontend", value: "React + Vite" },
      { label: "Backend", value: "FastAPI + WS" },
      { label: "AI", value: "Gemini Live" }
    ]
  },
  {
    id: "outbound-hero",
    label: "Outbound Flow",
    title: "A fresh lead hits the form. LeadCall triggers the call, speaks first, and starts qualifying in real time.",
    caption:
      "This section is the hero sequence: form submit, countdown, call banner, transcript turns, and a live qualification conversation.",
    narration:
      "Here is the core experience. A prospect submits the demo form, Cloud Tasks schedules the outreach, and the agent starts the call automatically. While the conversation is happening, the transcript streams live and the lead is being qualified in real time.",
    fallbackDurationInFrames: 1050,
    accent: "#22d3ee",
    tone: "live",
    transition: "wipe",
    capture: {
      still: "captures/demo-outbound-still.png"
    },
    callAudio: "audio/calls/tmp_inbound_browser.wav",
    stats: [
      { label: "Trigger", value: "Form submit" },
      { label: "Channel", value: "Live voice" },
      { label: "Output", value: "Transcript + score" }
    ]
  },
  {
    id: "qualification-payoff",
    label: "Qualification",
    title: "Every call resolves into something useful: score, reasoning, booking signal, and dashboard visibility.",
    caption:
      "The UI turns the conversation into a decision-ready record instead of leaving the sales team with a raw call log.",
    narration:
      "When the call ends, LeadCall turns raw conversation into clear sales signal. The team sees the lead score, the reasoning, the booking status, and the updated pipeline without listening back to the entire call.",
    fallbackDurationInFrames: 540,
    accent: "#34d399",
    tone: "analysis",
    transition: "fade",
    capture: {
      still: "captures/dashboard-still.png"
    },
    callAudio: "audio/calls/tmp_inbound_call.wav",
    stats: [
      { label: "Score", value: "88 / 100" },
      { label: "Booked", value: "Yes" },
      { label: "Reasoning", value: "Budget + urgency" }
    ]
  },
  {
    id: "inbound-perspective",
    label: "Inbound Demo",
    title: "LeadCall also works from the caller's perspective, answering inbound voice and auto-building the lead card.",
    caption:
      "This makes the experience feel like a real AI front desk, not just a turn-based dashboard demo.",
    narration:
      "LeadCall also works from the other direction. For inbound conversations, the AI answers like a live front desk, captures contact details, understands the request, and fills the lead record while the caller is still speaking.",
    fallbackDurationInFrames: 870,
    accent: "#818cf8",
    tone: "inbound",
    transition: "slide-up",
    capture: {
      still: "captures/demo-inbound-still.png",
      fallbackStill: "captures/demo-inbound-fallback.png"
    },
    callAudio: "audio/calls/tmp_inbound_voice.wav",
    stats: [
      { label: "Mode", value: "Inbound intake" },
      { label: "Lead card", value: "Auto-filled live" },
      { label: "Voice", value: "Aoede" }
    ]
  },
  {
    id: "product-montage",
    label: "Operator View",
    title: "The rest of the product rounds out the story: calls, leads, settings, and a dashboard tuned for a demo-worthy operator experience.",
    caption:
      "This sequence shows breadth fast, without losing the main live-agent narrative.",
    narration:
      "Around that live flow is the rest of the operating surface: dashboard analytics, call history, lead management, and settings for voice, brand, and qualification behavior.",
    fallbackDurationInFrames: 450,
    accent: "#f59e0b",
    tone: "montage",
    transition: "slide-left",
    capture: {
      still: "captures/calls-still.png"
    },
    stats: [
      { label: "Calls", value: "History + modal" },
      { label: "Leads", value: "Drawer + transcript" },
      { label: "Settings", value: "Brand + voice" }
    ]
  },
  {
    id: "architecture-close",
    label: "Architecture",
    title: "Frontend, Cloud Run, Gemini Live, Firestore, Cloud Tasks, and Calendar connect into one fast lead-qualification system.",
    caption:
      "The close ties the live demo back to the stack judges care about and ends on a clear submission-ready message.",
    narration:
      "Under the hood, the app runs on Google Cloud with a React frontend, a FastAPI backend on Cloud Run, Gemini Live for the conversation, and Firestore, Cloud Tasks, and Calendar completing the workflow. LeadCall turns a cold form fill into a fast, human-feeling sales conversation.",
    fallbackDurationInFrames: 510,
    accent: "#f472b6",
    tone: "architecture",
    transition: "fade",
    capture: {
      still: "architecture/leadcall-architecture.svg"
    },
    stats: [
      { label: "Hosted on", value: "Google Cloud" },
      { label: "Model", value: "Gemini Live" },
      { label: "Category", value: "Live Agents" }
    ]
  }
];

export const DEFAULT_VOICEOVER_MANIFEST = voiceoverManifest as VoiceoverManifest;

export const getSceneDurationInFrames = (
  scene: SceneSpec,
  manifest: VoiceoverManifest = DEFAULT_VOICEOVER_MANIFEST
) => {
  const entry = manifest.scenes[scene.id];
  if (!entry?.audioFile) {
    return scene.fallbackDurationInFrames;
  }

  return Math.max(FPS * 6, Math.round(entry.durationSeconds * FPS) + Math.round(FPS * 0.75));
};

export const getTotalDurationInFrames = (
  manifest: VoiceoverManifest = DEFAULT_VOICEOVER_MANIFEST
) => {
  const total = SCENES.reduce(
    (sum, scene) => sum + getSceneDurationInFrames(scene, manifest),
    0
  );

  return total - TRANSITION_DURATION_IN_FRAMES * (SCENES.length - 1);
};
