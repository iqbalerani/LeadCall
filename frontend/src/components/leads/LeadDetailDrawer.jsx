import Modal from "../shared/Modal";

export default function LeadDetailDrawer({ lead, open, onClose }) {
  if (!lead) return null;
  return (
    <Modal open={open} onClose={onClose}>
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-semibold">{lead.name}</h2>
          <p className="mt-2 text-slate-400">{lead.company || "Independent"} · {lead.email}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-[24px] border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-slate-400">Interest</p>
            <p className="mt-2 text-sm">{lead.interest || "Not specified"}</p>
          </div>
          <div className="rounded-[24px] border border-white/10 bg-white/5 p-4">
            <p className="text-sm text-slate-400">Message</p>
            <p className="mt-2 text-sm">{lead.message || "No message"}</p>
          </div>
        </div>
        <div>
          <p className="mb-3 text-sm text-slate-400">Call history</p>
          <div className="space-y-3">
            {(lead.calls || []).map((call) => (
              <div key={call.id} className="rounded-[24px] border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{call.status}</p>
                  <p className="text-sm text-slate-400">Score {call.lead_score || 0}</p>
                </div>
                <p className="mt-2 text-sm text-slate-300">{call.score_reasoning || "Transcript available after live call."}</p>
                {(call.transcript || []).length > 0 ? (
                  <div className="mt-3 rounded-[20px] bg-slate-950/40 p-3">
                    <p className="mb-2 text-xs uppercase tracking-[0.2em] text-slate-500">Transcript</p>
                    <div className="space-y-2">
                      {call.transcript.map((entry, index) => (
                        <p key={`${call.id}-${index}`} className="text-sm text-slate-300">
                          <span className="font-semibold text-white">{entry.speaker}:</span> {entry.text}
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
