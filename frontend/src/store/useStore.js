import { create } from "zustand";

const SETTINGS_STORAGE_KEY = "leadcall.settings";

const DEFAULT_SETTINGS = {
  businessName: "Acme Corp",
  agentVoice: "Aoede via Gemini Live",
};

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
  if (current.endsWith(".") || current.endsWith("?") || current.endsWith("!") || current.endsWith(",")) {
    return `${current}${next}`;
  }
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
  loadSettings: () => {
    const storedSettings = readStoredSettings();
    set({
      settings: storedSettings,
      settingsDraft: storedSettings,
    });
  },
  updateSettingsDraft: (partial) =>
    set((state) => ({
      settingsDraft: {
        ...state.settingsDraft,
        ...partial,
      },
    })),
  saveSettings: () =>
    set((state) => {
      const nextSettings = {
        businessName:
          state.settingsDraft.businessName.trim() || DEFAULT_SETTINGS.businessName,
        agentVoice:
          state.settingsDraft.agentVoice.trim() || DEFAULT_SETTINGS.agentVoice,
      };
      persistSettings(nextSettings);
      return {
        settings: nextSettings,
        settingsDraft: nextSettings,
        settingsSavedAt: Date.now(),
      };
    }),
  resetSettings: () =>
    set(() => {
      persistSettings(DEFAULT_SETTINGS);
      return {
        settings: DEFAULT_SETTINGS,
        settingsDraft: DEFAULT_SETTINGS,
        settingsSavedAt: Date.now(),
      };
    }),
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
export { DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY };
