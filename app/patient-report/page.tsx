"use client";

import { useEffect, useState, type FormEvent } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function PatientReportPage() {
  const [token, setToken] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const fragment = window.location.hash.slice(1);
    if (fragment) {
      setToken(fragment);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`${API_BASE}/api/reports/patient-access/redeem/`, {
        method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, code: code.trim() }),
      });
      if (!response.ok) throw new Error("The link or access code is unavailable. Contact your clinic if you need help.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "Sentinel-report.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setCode("");
      setMessage("Your report download has started.");
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : "Unable to download the report.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="sentinel-page mx-auto max-w-lg space-y-4">
    <h1 className="text-2xl font-bold">Download your Sentinel report</h1>
    {token ? <form onSubmit={download} className="space-y-4">
      <label className="block">Access code provided by your clinic
        <input className="mt-1 block w-full rounded border px-3 py-2" type="password" autoComplete="off"
          value={code} maxLength={64} disabled={busy} onChange={(event) => setCode(event.target.value)} />
      </label>
      <button className="rounded bg-slate-950 px-4 py-2 font-semibold text-white" disabled={busy || !code.trim()}>
        {busy ? "Checking access…" : "Download report"}
      </button>
    </form> : <p>Open the original link from your email or contact your clinic for help.</p>}
    {message && <p role="status">{message}</p>}
  </main>;
}
