"use client";

import { useEffect, useState } from "react";
import { onwardFollowUp, type AssistedReferralScope, type OnwardFollowUp } from "@/lib/onward-referrals-api";

const followUpStages = ["acknowledged", "booked", "attended", "outcome_recorded", "closed"];

export default function ReferralFollowUp({ uuid, version, canUpdate, recipient = false, scope }: {
  uuid: string; version: number; canUpdate: boolean; recipient?: boolean; scope?: AssistedReferralScope;
}) {
  const [history, setHistory] = useState<OnwardFollowUp[] | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    onwardFollowUp(uuid, version, undefined, scope).then(setHistory).catch(() => setError("Could not load referral follow-up."));
  }, [uuid, version, scope]);
  const next = history && followUpStages[history.length];
  const requiresNote = next === "outcome_recorded" || next === "closed";

  async function record(stage: string, appointmentDate: string) {
    setBusy(true);
    setError("");
    try {
      setHistory(await onwardFollowUp(uuid, version, {
        stage, note: note.trim(), ...(stage === "booked" && { appointment_date: appointmentDate }),
      }, scope));
      setNote("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update follow-up.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="space-y-2 rounded border p-4">
    <h4 className="font-semibold">Referral follow-up</h4>
    {history?.length ? <ol className="text-sm">{history.map((entry) => <li key={entry.stage}>
      <span className="capitalize">{entry.stage.replaceAll("_", " ")}</span> · {new Date(entry.recorded_at).toLocaleString()}
      {entry.appointment_date && <p className="ml-3 text-slate-700">Appointment date {entry.appointment_date}</p>}
      {entry.note && <p className="ml-3 text-slate-700">{entry.note}</p>}
    </li>)}</ol> : history && <p className="text-sm">No follow-up recorded.</p>}
    {next && canUpdate && (!recipient || !requiresNote) && <form className="space-y-2" onSubmit={(event) => {
      event.preventDefault();
      const appointmentDate = String(new FormData(event.currentTarget).get("appointment_date") || "");
      void record(next, appointmentDate);
    }}>
      {next === "booked" && <label className="block text-sm">Appointment date
        <input name="appointment_date" type="date" required className="ml-2 rounded border p-1" />
      </label>}
      {requiresNote && <label className="block text-sm">{next === "closed" ? "Closure reason" : "Outcome"}
        <input className="ml-2 rounded border p-1" maxLength={255} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>}
      <button type="submit" className="rounded border px-3 py-1" disabled={busy || (requiresNote && !note.trim())}>Record {next.replaceAll("_", " ")}</button>
    </form>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </section>;
}
