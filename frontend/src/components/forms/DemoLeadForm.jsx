import { useState } from "react";
import Button from "../shared/Button";

const initialForm = {
  name: "",
  email: "demo@leadcall.ai",
  phone: "+923001234567",
  company: "",
  interest: "",
  source: "website_contact_form",
  message: "",
};

export default function DemoLeadForm({ onSubmit, submitting }) {
  const [form, setForm] = useState(initialForm);

  return (
    <form
      className="glass-panel rounded-[32px] p-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(form);
      }}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {[
          ["name", "Name"],
          ["phone", "Phone"],
          ["company", "Company"],
          ["interest", "Interest"],
        ].map(([key, label]) => (
          <label key={key} className="text-sm">
            <span className="mb-2 block text-slate-400">{label}</span>
            <input
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none ring-0 placeholder:text-slate-500"
              value={form[key]}
              onChange={(event) => setForm({ ...form, [key]: event.target.value })}
              placeholder={`Enter ${label.toLowerCase()}`}
              required={key === "name" || key === "phone"}
            />
          </label>
        ))}
      </div>
      <label className="mt-4 block text-sm">
        <span className="mb-2 block text-slate-400">Message</span>
        <textarea
          className="min-h-28 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none placeholder:text-slate-500"
          value={form.message}
          onChange={(event) => setForm({ ...form, message: event.target.value })}
          placeholder="I need AI calling for my sales team."
        />
      </label>
      <Button className="mt-6 w-full justify-center" disabled={submitting}>
        {submitting ? "Submitting..." : "Submit & Trigger AI Call"}
      </Button>
    </form>
  );
}
