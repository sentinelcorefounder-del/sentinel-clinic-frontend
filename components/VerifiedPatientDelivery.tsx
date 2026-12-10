"use client";

import { useEffect, useState } from "react";
import { fetchPendingPatientCorrections, recordPatientRedistribution } from "@/lib/clinical-report-ops";
import SecurePatientAccess from "@/components/SecurePatientAccess";

export default function VerifiedPatientDelivery({ encounterId, pathway, versions }: {
  encounterId: number;
  pathway: "diabetic" | "targeted" | "ocular" | "combined";
  versions: Record<string, number>;
}) {
  const [channel, setChannel] = useState<"in_person" | "approved_secure_channel">("in_person");
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [hasPendingCorrection, setHasPendingCorrection] = useState(false);
  useEffect(() => {
    let current = true;
    fetchPendingPatientCorrections(encounterId, pathway).then(({ pending }) => {
      if (current) setHasPendingCorrection(Boolean(pending.length));
    }).catch(() => { if (current) setHasPendingCorrection(false); });
    return () => { current = false; };
  }, [encounterId, pathway]);
  async function record() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await recordPatientRedistribution(encounterId, pathway, versions, channel);
      setHasPendingCorrection(false);
      setVerified(false);
      setMessage("Delivery recorded for the selected issued version.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to record delivery.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-2"><SecurePatientAccess encounterId={encounterId} pathway={pathway} versions={versions} />
  <details className="space-y-2 rounded border p-3">
    <summary className="cursor-pointer font-semibold">
      {hasPendingCorrection ? "Patient correction notification and redistribution required" :
        `Record confirmed patient delivery${pathway === "combined" ? " of the combined bundle" : ""}`}
    </summary>
    <label className="block text-sm">Delivery channel
      <select value={channel} onChange={(event) => setChannel(event.target.value as typeof channel)}
        disabled={busy} className="ml-2 rounded border p-1">
        <option value="in_person">In person</option>
        <option value="approved_secure_channel">Approved secure channel</option>
      </select>
    </label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={verified} disabled={busy}
      onChange={(event) => setVerified(event.target.checked)} />
      I verified the patient’s identity and consent, and confirmed they received the selected issued report.
    </label>
    <button type="button" className="rounded border px-3 py-1 disabled:opacity-50"
      disabled={!verified || busy} onClick={() => void record()}>Record delivery</button>
    {message && <p role="status" className="text-sm text-green-800">{message}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </details></div>;
}
