"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { decideOpsOcularAmendment, fetchOpsOcularReport, opsOcularReplacementReviewUrl, reviewOpsOcularReplacement, reviewOpsOcularReport } from "@/lib/clinical-report-ops";

const outcomeLabels: Record<string,string> = { routine:"Routine care", monitor:"Monitor / review", refer_routine:"Routine referral", refer_urgent:"Urgent referral", refer_emergency:"Emergency referral" };
export default function OpsOcularReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState(""); const [data, setData] = useState<any>(null); const [note, setNote] = useState(""); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState("");
  async function load(value:string){ setData(await fetchOpsOcularReport(value)); }
  useEffect(()=>{ params.then(({id})=>{setId(id);load(id).catch((e)=>setMessage(e instanceof Error?e.message:"Unable to load report."));}); },[params]);
  async function act(decision:"approve"|"return"){ if(decision==="return"&&!note.trim()) return setMessage("A return reason is required."); setBusy(true);setMessage("");try{await reviewOpsOcularReport(id,decision,note);await load(id);setNote("");setMessage(decision==="approve"?"Clinician-signed ocular report approved and issued by Ops.":"Ocular report returned to clinic for correction.");}catch(e){setMessage(e instanceof Error?e.message:"Review failed.");}finally{setBusy(false);} }
  async function decideAmendment(decision: "approved" | "rejected") {
    const reason = amendmentReason.trim();
    if (!reason) return;
    setBusy(true);
    setMessage("");
    try {
      const request = data.amendment_request;
      await decideOpsOcularAmendment(id, request.id, request.version_id, decision, reason);
      await load(id);
      setAmendmentReason("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to record the amendment decision.");
    } finally {
      setBusy(false);
    }
  }
  async function reviewReplacement(decision: "issue" | "return") {
    const reason = amendmentReason.trim();
    if (!reason) return;
    setBusy(true);
    setMessage("");
    try {
      await reviewOpsOcularReplacement(id, data.amendment_candidate.id, decision, reason);
      await load(id);
      setAmendmentReason("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to review the signed amendment.");
    } finally {
      setBusy(false);
    }
  }
  if(!data) return <main className="p-8">{message||"Loading ocular report..."}</main>;
  const assessment=data.assessment||{}; const snapshot=data.signed_snapshot||{}; const clinician=data.signed_clinician||{}; const context=data.context||{}; const awaiting=assessment.report_status==="awaiting_ops";
  return <main className="space-y-6"><div className="flex justify-between gap-4"><div><h1 className="text-3xl font-bold">Comprehensive Ocular Report Review</h1><p className="text-slate-600">{context.encounter_reference} · {context.patient_name}</p></div><Link href="/ops/reports" className="rounded border bg-white px-4 py-2">Back to queue</Link></div>
    {message?<div className="rounded border bg-white p-3 text-sm">{message}</div>:null}
    {data.amendment_request && <Card title="Formal amendment requested">
      <p>Signed version {data.amendment_request.version} · {data.amendment_request.requested_by}</p>
      <p>{data.amendment_request.requested_at}</p>
      <p className="whitespace-pre-wrap">{data.amendment_request.reason}</p>
      {data.amendment_request.decision && <p className="whitespace-pre-wrap">
        Decision {data.amendment_request.decision} · {data.amendment_request.decision_reason}
      </p>}
      {data.amendment_request.can_decide && <div className="space-y-2">
        <label className="block">Clinical decision reason
          <textarea className="mt-1 block w-full rounded border p-2" maxLength={1000}
            value={amendmentReason} onChange={(event) => setAmendmentReason(event.target.value)} disabled={busy} />
        </label>
        <div className="flex gap-2">
          <button type="button" className="rounded border px-3 py-2 disabled:opacity-50"
            disabled={busy || !amendmentReason.trim()} onClick={() => void decideAmendment("approved")}>Approve amendment</button>
          <button type="button" className="rounded border px-3 py-2 disabled:opacity-50"
            disabled={busy || !amendmentReason.trim()} onClick={() => void decideAmendment("rejected")}>Reject amendment</button>
        </div>
      </div>}
    </Card>}
    {data.amendment_candidate && <Card title="Signed replacement awaiting clinical review">
      <dl className="space-y-2">
        {Object.entries(data.amendment_candidate.snapshot).map(([key, value]) => (
          <div key={key}>
            <dt className="font-medium">{key.replaceAll("_", " ")}</dt>
            <dd className="whitespace-pre-wrap">{typeof value === "string" ? value : JSON.stringify(value)}</dd>
          </div>
        ))}
      </dl>
      {data.amendment_candidate.can_review && <>
      <a href={opsOcularReplacementReviewUrl(id, data.amendment_candidate.id)} target="_blank" rel="noreferrer"
        className="inline-block underline">Open signed replacement PDF for review</a>
      <label className="block">Review reason
        <textarea className="mt-1 block w-full rounded border p-2" maxLength={1000}
          value={amendmentReason} onChange={(event) => setAmendmentReason(event.target.value)} disabled={busy} />
      </label>
      <div className="flex gap-2">
        <button type="button" className="rounded border px-3 py-2 disabled:opacity-50"
          disabled={busy || !amendmentReason.trim()} onClick={() => void reviewReplacement("issue")}>Authorise and issue replacement</button>
        <button type="button" className="rounded border px-3 py-2 disabled:opacity-50"
          disabled={busy || !amendmentReason.trim()} onClick={() => void reviewReplacement("return")}>Return replacement for edits</button>
      </div>
      </>}
    </Card>}
    <section className="grid gap-4 md:grid-cols-3"><Card title="Context"><p>Clinic: {context.clinic_name||"-"}</p><p>Hospital: {context.hospital_name||"-"}</p></Card><Card title="Status"><p>{assessment.report_status}</p><p>Submitted: {assessment.submitted_to_ops_at||"-"}</p><p>Version: {assessment.current_version||"-"}</p></Card><Card title="Responsible clinician"><p>{clinician.signature_name||clinician.display_name||"-"}</p><p>{clinician.professional_role||"-"}</p><p>{[clinician.registration_body,clinician.registration_number].filter(Boolean).join(" ")||"-"}</p></Card></section>
    <section className="rounded-xl bg-white p-6 shadow"><h2 className="mb-4 text-xl font-bold">Signed clinical version</h2><div className="space-y-3 text-sm">{[["Presenting complaint","presenting_complaint"],["Ocular history","ocular_history"],["Anterior eye findings","anterior_eye_findings"],["Fundus findings","fundus_findings"],["Visual-field interpretation","visual_field_summary"],["Tonometry interpretation","tonometry_summary"],["Clinical impression / diagnosis","impression"],["Management and referral plan","management_plan"]].map(([label,key])=><div key={key}><p className="font-semibold">{label}</p><p className="whitespace-pre-wrap text-slate-700">{snapshot[key]||"-"}</p></div>)}<div><p className="font-semibold">Outcome</p><p>{outcomeLabels[snapshot.management_outcome]||snapshot.management_outcome||"-"}</p></div></div></section>
    <section className="rounded-xl bg-white p-6 shadow"><h2 className="mb-3 text-xl font-bold">Ops review action</h2><p className="mb-4 text-sm text-slate-600">Review the exact immutable clinician-signed version. Ops does not become the clinical signer.</p><textarea disabled={!awaiting||busy} value={note} onChange={(e)=>setNote(e.target.value)} placeholder="Ops review note / required correction" className="w-full rounded border p-3" rows={4}/><div className="mt-4 flex gap-3"><button disabled={!awaiting||busy||!note.trim()} onClick={()=>void act("return")} className="rounded bg-amber-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Return to clinic</button><button disabled={!awaiting||busy} onClick={()=>void act("approve")} className="rounded bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Approve & issue</button></div></section>
  </main>;
}
function Card({title,children}:{title:string;children:React.ReactNode}){return <div className="rounded-xl border bg-white p-4"><h2 className="font-semibold">{title}</h2><div className="mt-2 space-y-1 text-sm text-slate-700">{children}</div></div>}
