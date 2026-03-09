import { useState } from "react";
import { CheckCircle2, RotateCcw, Save, Sparkles } from "lucide-react";
import Button from "../components/shared/Button";
import useStore, { DEFAULT_SETTINGS } from "../store/useStore";

const VOICE_OPTIONS = [
  "Aoede via Gemini Live",
  "Charon via Gemini Live",
  "Fenrir via Gemini Live",
  "Kore via Gemini Live",
];

export default function Settings() {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const settings = useStore((state) => state.settings);
  const draft = useStore((state) => state.settingsDraft);
  const settingsSavedAt = useStore((state) => state.settingsSavedAt);
  const updateSettingsDraft = useStore((state) => state.updateSettingsDraft);
  const saveSettings = useStore((state) => state.saveSettings);
  const resetSettings = useStore((state) => state.resetSettings);

  const isDirty =
    draft.businessName.trim() !== settings.businessName ||
    draft.agentVoice.trim() !== settings.agentVoice;

  const savedMessage = settingsSavedAt ? "Saved to the backend and this browser" : "Changes sync to the live demo backend";

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      await saveSettings();
    } catch (caughtError) {
      setError(caughtError?.message || "Unable to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    setSaving(true);
    setError("");
    try {
      await resetSettings();
    } catch (caughtError) {
      setError(caughtError?.message || "Unable to reset settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="glass-panel relative overflow-hidden rounded-[32px] border border-cyan-400/15 p-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.16),transparent_30%),radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.12),transparent_32%)]" />
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">Business Profile</p>
            <h2 className="mt-4 font-display text-5xl font-semibold">Make the settings page actually useful</h2>
            <p className="mt-4 text-lg leading-8 text-slate-300">
              Update the business identity your demo surfaces show, keep the values after refresh,
              and control the voice label without touching backend config.
            </p>
          </div>
          <div className="grid gap-3 rounded-[28px] border border-white/10 bg-black/20 p-5 text-sm text-slate-300">
            <div className="flex items-center gap-3">
              <Sparkles size={16} className="text-cyan-300" />
              <span>{savedMessage}</span>
            </div>
            <div className="flex items-center gap-3">
              <CheckCircle2 size={16} className="text-emerald-300" />
              <span>Current business: {settings.businessName}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="glass-panel rounded-[32px] border border-white/10 p-8">
          <div className="flex flex-col gap-2">
            <p className="text-sm uppercase tracking-[0.3em] text-blue-300">Editable Settings</p>
            <h3 className="font-display text-3xl font-semibold">Business identity</h3>
            <p className="text-sm text-slate-400">
              These values now drive the live backend prompt, token payload, and frontend demo copy.
            </p>
          </div>

          <div className="mt-8 grid gap-6">
            <label className="grid gap-3">
              <span className="text-sm font-medium text-slate-200">Business name</span>
              <input
                type="text"
                value={draft.businessName}
                onChange={(event) => updateSettingsDraft({ businessName: event.target.value })}
                placeholder={DEFAULT_SETTINGS.businessName}
                className="rounded-[22px] border border-white/10 bg-black/20 px-5 py-4 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-400/50 focus:bg-black/30"
              />
            </label>

            <label className="grid gap-3">
              <span className="text-sm font-medium text-slate-200">Agent voice</span>
              <select
                value={draft.agentVoice}
                onChange={(event) => updateSettingsDraft({ agentVoice: event.target.value })}
                className="rounded-[22px] border border-white/10 bg-black/20 px-5 py-4 text-white outline-none transition focus:border-cyan-400/50 focus:bg-black/30"
              >
                {!VOICE_OPTIONS.includes(draft.agentVoice) ? (
                  <option value={draft.agentVoice} className="bg-slate-950">
                    {draft.agentVoice}
                  </option>
                ) : null}
                {VOICE_OPTIONS.map((voice) => (
                  <option key={voice} value={voice} className="bg-slate-950">
                    {voice}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button
              className="inline-flex items-center gap-2"
              onClick={handleSave}
              disabled={!isDirty || saving}
            >
              <Save size={16} />
              {saving ? "Saving..." : "Save Settings"}
            </Button>
            <Button
              className="inline-flex items-center gap-2 border-white/10 bg-white/5 hover:bg-white/10"
              onClick={handleReset}
              disabled={saving}
            >
              <RotateCcw size={16} />
              Reset to Defaults
            </Button>
            <p className={`text-sm ${settingsSavedAt ? "text-emerald-300" : "text-slate-400"}`}>
              {savedMessage}
            </p>
          </div>
          {error ? <p className="mt-4 text-sm text-amber-300">{error}</p> : null}
        </section>

        <section className="glass-panel rounded-[32px] border border-cyan-400/10 p-8">
          <p className="text-sm uppercase tracking-[0.3em] text-cyan-300">Live Preview</p>
          <h3 className="mt-4 font-display text-3xl font-semibold">What the app shows now</h3>

          <div className="mt-6 space-y-4">
            <div className="rounded-[28px] border border-white/10 bg-black/20 p-5">
              <p className="text-xs uppercase tracking-[0.28em] text-slate-500">Brand label</p>
              <p className="mt-3 font-display text-2xl font-semibold text-white">{draft.businessName || DEFAULT_SETTINGS.businessName}</p>
              <p className="mt-2 text-sm text-slate-400">Shown in the navigation shell and demo context.</p>
            </div>

            <div className="rounded-[28px] border border-white/10 bg-black/20 p-5">
              <p className="text-xs uppercase tracking-[0.28em] text-slate-500">Voice label</p>
              <p className="mt-3 text-lg text-slate-100">{draft.agentVoice || DEFAULT_SETTINGS.agentVoice}</p>
              <p className="mt-2 text-sm text-slate-400">Used for the inbound live call voice and the demo UI label.</p>
            </div>

            <div className="rounded-[28px] border border-emerald-400/15 bg-emerald-500/10 p-5 text-sm text-emerald-100">
              Use this page during the demo to quickly personalize the app for a different company without restarting anything.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
