"use client";

import { useState } from "react";
import { ensureCsrf } from "@/lib/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type AccessLink = {
  id: number;
  versions: Record<string, number>;
  expires_at: string;
  submitted_at: string | null;
  opened_at: string | null;
  revoked_at: string | null;
};

export default function SecurePatientAccess({ encounterId, pathway, versions, assistedGrantId }: {
  encounterId: number;
  pathway: string;
  versions: Record<string, number>;
  assistedGrantId?: number;
}) {
  const endpoint = assistedGrantId
    ? `${API_BASE}/api/organizations/assisted-workspace/${assistedGrantId}/encounters/${encounterId}/patient-access/`
    : `${API_BASE}/api/reports/encounter/${encounterId}/patient-access/`;
  const [links, setLinks] = useState<AccessLink[]>([]);
  const [email, setEmail] = useState("");
  const [verified, setVerified] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch(`${endpoint}?pathway=${encodeURIComponent(pathway)}`, {
      credentials: "include", cache: "no-store",
    });
    if (!response.ok) throw new Error("Could not load secure report links.");
    const data = await response.json();
    setLinks(data.links);
  }

  async function change(method: "POST" | "PATCH" | "DELETE", id?: number) {
    setBusy(true);
    setError("");
    if (method !== "PATCH") setCode("");
    try {
      const { csrfToken } = await ensureCsrf();
      const response = await fetch(method === "DELETE" ? `${endpoint}?id=${id}` : endpoint, {
        method, credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
        body: method === "POST" ? JSON.stringify({
          pathway, versions, recipient: email.trim(), recipient_confirmed: verified, consent_confirmed: verified,
        }) : method === "PATCH" ? JSON.stringify({ id }) : undefined,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(typeof data?.detail === "string" ? data.detail : "Could not update secure report access.");
      }
      if (method === "POST") {
        const data = await response.json();
        setCode(data.access_code);
        setVerified(false);
      }
      await load();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update secure report access.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="space-y-3 rounded border p-3" onToggle={(event) => {
    if (event.currentTarget.open) void load().catch((failure) => setError(failure.message));
  }}>
    <summary className="cursor-pointer font-semibold">Send secure patient report link</summary>
    <label className="block text-sm">Patient email on record
      <input type="email" className="ml-2 rounded border p-1" value={email} disabled={busy}
        maxLength={254} onChange={(event) => { setEmail(event.target.value); setVerified(false); }} />
    </label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={verified} disabled={busy}
      onChange={(event) => setVerified(event.target.checked)} />
      I verified the patient’s identity and this email address, and confirmed consent for electronic report delivery.
    </label>
    <button type="button" className="rounded border px-3 py-1" disabled={busy || !verified || !email.trim()}
      onClick={() => void change("POST")}>Issue secure link</button>
    {code && <div role="status" className="rounded border p-3 text-sm">
      <p>Give this code to the verified patient through a separate approved channel.</p>
      <p className="font-mono font-semibold">{code}</p>
      <button type="button" className="underline" onClick={() => setCode("")}>Hide code</button>
    </div>}
    {links.length > 0 && <ul className="space-y-2 text-sm">{links.map((link) => {
      const expired = new Date(link.expires_at).getTime() <= Date.now();
      const state = link.revoked_at ? "Revoked" : expired ? "Expired" : link.opened_at ? "Accessed by patient" :
        link.submitted_at ? "Email submitted" : "Email not submitted";
      return <li key={link.id}>
        {state} · {Object.entries(link.versions).map(([kind, version]) => `${kind} version ${version}`).join(", ")}
        {!expired && !link.revoked_at && !link.submitted_at && <button type="button" className="ml-2 underline" disabled={busy}
          onClick={() => void change("PATCH", link.id)}>Retry email</button>}
        {!expired && !link.revoked_at && <button type="button" className="ml-2 underline" disabled={busy}
          onClick={() => void change("DELETE", link.id)}>Revoke link</button>}
      </li>;
    })}</ul>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </details>;
}
