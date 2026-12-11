"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ensureCsrf } from "@/lib/auth";

const endpoint = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/organizations/me/assistance-grants/`;
type Branch = { id: number; name: string };
type Grant = { id: number; branch: string; grantee: string; purpose: string; expires_at: string; revoked_at: string | null;
  can_draft_reports: boolean; can_sign_reports: boolean; can_deliver_reports: boolean; can_refer_patients: boolean };
const emptyGrant = { branch: "", grantee: "", purpose: "", expires: "", draftReports: false, signReports: false, deliverReports: false, referPatients: false };

async function loadGrants(): Promise<{ branches: Branch[]; grants: Grant[] }> {
  const response = await fetch(endpoint, { credentials: "include", cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load assisted access grants.");
  return response.json();
}

export default function ClinicAssistanceGrants() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [form, setForm] = useState(emptyGrant);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function show(data: { branches: Branch[]; grants: Grant[] }) {
    setBranches(data.branches);
    setGrants(data.grants);
  }

  useEffect(() => {
    loadGrants().then(show).catch((failure) => setError(failure.message));
  }, []);

  async function save(method: "POST" | "DELETE", id?: number) {
    setBusy(true);
    setError("");
    try {
      const { csrfToken } = await ensureCsrf();
      const response = await fetch(id ? `${endpoint}?id=${id}` : endpoint, {
        method, credentials: "include", headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
        body: method === "POST" ? JSON.stringify({
          branch: Number(form.branch), grantee: form.grantee, purpose: form.purpose,
          expires_at: new Date(form.expires).toISOString(),
          can_draft_reports: form.draftReports, can_sign_reports: form.signReports,
          can_deliver_reports: form.deliverReports,
          can_refer_patients: form.referPatients,
        }) : undefined,
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        const validation = Object.values(problem || {}).flat().find((item) => typeof item === "string");
        throw new Error(typeof validation === "string" ? validation : "The grant could not be updated.");
      }
      show(await loadGrants());
      if (method === "POST") setForm(emptyGrant);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The grant could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save("POST");
  }

  return <section className="space-y-4 rounded-xl border bg-white p-5">
    <h2 className="text-xl font-semibold">Sentinel-assisted clinic access</h2>
    <p className="text-sm">Grant a named Sentinel staff member access to consented assessments at one branch.</p>
    {branches.length > 0 && <form className="grid gap-3 sm:grid-cols-2" onSubmit={submit}>
      <label>Branch<select required className="block w-full rounded border p-2" value={form.branch}
        onChange={(event) => setForm({ ...form, branch: event.target.value })}>
        <option value="">Select branch</option>
        {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      </select></label>
      <label>Sentinel username<input required maxLength={150} className="block w-full rounded border p-2" value={form.grantee}
        onChange={(event) => setForm({ ...form, grantee: event.target.value })} /></label>
      <label>Purpose<input required maxLength={255} className="block w-full rounded border p-2" value={form.purpose}
        onChange={(event) => setForm({ ...form, purpose: event.target.value })} /></label>
      <label>Expires (local time)<input required type="datetime-local" className="block w-full rounded border p-2" value={form.expires}
        onChange={(event) => setForm({ ...form, expires: event.target.value })} /></label>
      <label className="flex gap-2"><input type="checkbox" checked={form.draftReports} onChange={(event) =>
        setForm({ ...form, draftReports: event.target.checked, signReports: event.target.checked && form.signReports })} />
        Draft and preview reports</label>
      <label className="flex gap-2"><input type="checkbox" checked={form.signReports} disabled={!form.draftReports}
        onChange={(event) => setForm({ ...form, signReports: event.target.checked })} /> Sign and finalize reports</label>
      <label className="flex gap-2"><input type="checkbox" checked={form.deliverReports}
        onChange={(event) => setForm({ ...form, deliverReports: event.target.checked })} /> Send issued patient reports securely</label>
      <label className="flex gap-2"><input type="checkbox" checked={form.referPatients}
        onChange={(event) => setForm({ ...form, referPatients: event.target.checked })} /> Manage onward referrals as the responsible clinician</label>
      <button disabled={busy} className="justify-self-start rounded bg-slate-950 px-3 py-2 text-white">Grant access</button>
    </form>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {grants.length > 0 && <ul className="divide-y">{grants.map((grant) => {
      const expiry = new Date(grant.expires_at);
      return <li key={grant.id} className="py-2">
        <p className="font-medium">{grant.grantee} · {grant.branch}</p>
        <p className="text-sm">{grant.purpose} · {grant.revoked_at ? "Revoked" : `Expires ${expiry.toLocaleString()}`}</p>
        <p className="text-sm">{grant.can_sign_reports ? "Report drafting and signing" : grant.can_draft_reports ? "Report drafting" : "Assessment review"}
          {grant.can_deliver_reports ? " · Secure patient report sending" : ""}{grant.can_refer_patients ? " · Onward referral" : ""}</p>
        {!grant.revoked_at && expiry.getTime() > Date.now() && <button type="button" disabled={busy}
          onClick={() => void save("DELETE", grant.id)} className="text-sm underline">Revoke access</button>}
      </li>;
    })}</ul>}
  </section>;
}
