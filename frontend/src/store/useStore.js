import { create } from "zustand";
import { API_BASE_URL } from "../config/constants";

const SETTINGS_STORAGE_KEY = "leadcall.settings";

const DEFAULT_SETTINGS = {
  businessName: "Acme Corp",
  agentVoice: "Aoede via Gemini Live",
};

const VOICE_LABEL_SUFFIX = " via Gemini Live";

function voiceIdToLabel(voiceId) {
  return `${voiceId || "Aoede"}${VOICE_LABEL_SUFFIX}`;
}

function voiceLabelToId(voiceLabel) {
  return (voiceLabel || DEFAULT_SETTINGS.agentVoice).replace(VOICE_LABEL_SUFFIX, "").trim() || "Aoede";
}

function readStoredSettings() {
  if (typeof window === "undefined") {
    return DEFAULT_SETTINGS;
  }

  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_SETTINGS;
    }

    const parsed = JSON.parse(raw);
    return {
      businessName:
        typeof parsed?.businessName === "string" && parsed.businessName.trim()
          ? parsed.businessName.trim()
          : DEFAULT_SETTINGS.businessName,
      agentVoice:
        typeof parsed?.agentVoice === "string" && parsed.agentVoice.trim()
          ? parsed.agentVoice.trim()
          : DEFAULT_SETTINGS.agentVoice,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function persistSettings(settings) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

const initialSettings = readStoredSettings();

function mergeTranscriptText(existing, incoming) {
  const current = (existing || "").trim();
  const next = (incoming || "").trim();

  if (!next) return current;
  if (!current) return next;
  if (next.startsWith(current)) return next;
  if (current.endsWith(next)) return current;
  if (next.startsWith("'") || next.startsWith(",") || next.startsWith(".") || next.startsWith("?") || next.startsWith("!")) {
    return `${current}${next}`;
  }
  return `${current} ${next}`;
}

const useStore = create((set) => ({
  leads: [],
  calls: [],
  dashboardStats: null,
  callVolume: [],
  activeCall: null,
  transcripts: {},
  leadScores: {},
  settings: initialSettings,
  settingsDraft: initialSettings,
  settingsSavedAt: null,
  loadSettings: async () => {
    const storedSettings = readStoredSettings();
    set({
      settings: storedSettings,
      settingsDraft: storedSettings,
    });

    try {
      const response = await fetch(`${API_BASE_URL}/api/settings`);
      if (!response.ok) {
        throw new Error("Unable to fetch settings.");
      }
      const payload = await response.json();
      const nextSettings = {
        businessName: payload.business_name || DEFAULT_SETTINGS.businessName,
        agentVoice: voiceIdToLabel(payload.agent_voice),
      };
      persistSettings(nextSettings);
      set({
        settings: nextSettings,
        settingsDraft: nextSettings,
      });
    } catch {
      return storedSettings;
    }
  },
  updateSettingsDraft: (partial) =>
    set((state) => ({
      settingsDraft: {
        ...state.settingsDraft,
        ...partial,
      },
    })),
  saveSettings: async () => {
    const state = useStore.getState();
    const nextSettings = {
      businessName:
        state.settingsDraft.businessName.trim() || DEFAULT_SETTINGS.businessName,
      agentVoice:
        state.settingsDraft.agentVoice.trim() || DEFAULT_SETTINGS.agentVoice,
    };
    const response = await fetch(`${API_BASE_URL}/api/settings`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        business_name: nextSettings.businessName,
        agent_voice: voiceLabelToId(nextSettings.agentVoice),
      }),
    });
    if (!response.ok) {
      throw new Error("Unable to save settings.");
    }
    persistSettings(nextSettings);
    set({
      settings: nextSettings,
      settingsDraft: nextSettings,
      settingsSavedAt: Date.now(),
    });
    return nextSettings;
  },
  resetSettings: async () => {
    const response = await fetch(`${API_BASE_URL}/api/settings`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        business_name: DEFAULT_SETTINGS.businessName,
        agent_voice: voiceLabelToId(DEFAULT_SETTINGS.agentVoice),
      }),
    });
    if (!response.ok) {
      throw new Error("Unable to reset settings.");
    }
    persistSettings(DEFAULT_SETTINGS);
    set({
      settings: DEFAULT_SETTINGS,
      settingsDraft: DEFAULT_SETTINGS,
      settingsSavedAt: Date.now(),
    });
    return DEFAULT_SETTINGS;
  },
  setLeads: (leads) => set({ leads }),
  setCalls: (calls) => set({ calls }),
  setDashboardStats: (dashboardStats) => set({ dashboardStats }),
  setCallVolume: (callVolume) => set({ callVolume }),
  setActiveCall: (activeCall) => set({ activeCall }),
  prependLead: (lead) =>
    set((state) => ({
      leads: [lead, ...state.leads.filter((item) => item.id !== lead.id)],
    })),
  prependCall: (call) =>
    set((state) => ({
      calls: [call, ...state.calls.filter((item) => item.id !== call.id)],
    })),
  addTranscriptEntry: (callId, entry) =>
    set((state) => ({
      transcripts: {
        ...state.transcripts,
        [callId]: (() => {
          const currentEntries = [...(state.transcripts[callId] || [])];
          const lastEntry = currentEntries[currentEntries.length - 1];

          if (lastEntry && lastEntry.speaker === entry.speaker) {
            currentEntries[currentEntries.length - 1] = {
              ...lastEntry,
              text: mergeTranscriptText(lastEntry.text, entry.text),
            };
            return currentEntries;
          }

          return [...currentEntries, entry];
        })(),
      },
    })),
  clearTranscript: (callId) =>
    set((state) => ({
      transcripts: {
        ...state.transcripts,
        [callId]: [],
      },
    })),
  setLeadScore: (callId, score) =>
    set((state) => ({
      leadScores: { ...state.leadScores, [callId]: score },
    })),
  setCallStatus: (callId, status) =>
    set((state) => ({
      calls: state.calls.map((call) =>
        call.id === callId ? { ...call, status } : call
      ),
      activeCall:
        state.activeCall?.id === callId
          ? { ...state.activeCall, status }
          : state.activeCall,
    })),
}));

export default useStore;
export { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, voiceIdToLabel, voiceLabelToId };
