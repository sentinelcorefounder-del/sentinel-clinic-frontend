"use client";

import { useEffect, useState } from "react";
import {
  decideOpsReportAmendment, fetchOpsDiabeticAmendment, opsReportReplacementReviewUrl,
  reviewOpsReportReplacement,
} from "@/lib/clinical-report-ops";

type AmendmentReview = {
  amendment_request: {
    id: number; version: number; version_id: number; reason: string;
    decision?: string; decision_reason?: string; can_decide: boolean;
  } | null;
  amendment_candidate: { id: number; can_review: boolean } | null;
  hospital_redistribution_required: boolean;
};

export default function DiabeticAmendmentReview({ reportId }: { reportId: number }) {
  const [data, setData] = useState<AmendmentReview | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    fetchOpsDiabeticAmendment(reportId).then((value) => {
      if (active) setData(value);
    }).catch((failure) => {
      if (active) setError(failure.message);
    });
    return () => { active = false; };
  }, [reportId]);

  const amendment = data?.amendment_request;
  const candidate = data?.amendment_candidate;
  async function decide(decision: "approved" | "rejected" | "issue" | "return") {
    setBusy(true);
    setError("");
    try {
      if (decision === "issue" || decision === "return") {
        if (candidate) await reviewOpsReportReplacement("diabetic", reportId, candidate.id, decision, reason.trim());
      } else if (amendment) {
        await decideOpsReportAmendment("diabetic", reportId, amendment.id, amendment.version_id, decision, reason.trim());
      }
      setData(await fetchOpsDiabeticAmendment(reportId));
      setReason("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to record the decision.");
    } finally {
      setBusy(false);
    }
  }

  if (!amendment && !data?.hospital_redistribution_required && !error) return null;
  return <section className="space-y-3 rounded border bg-white p-4">
    <h2 className="font-semibold">Formal amendment</h2>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {amendment && <p className="whitespace-pre-wrap">Version {amendment.version} · {amendment.reason}</p>}
    {amendment?.decision && <p className="whitespace-pre-wrap">{amendment.decision} · {amendment.decision_reason}</p>}
    {data?.hospital_redistribution_required && <p>The replacement is awaiting hospital redistribution.</p>}
    {candidate?.can_review && <a className="block underline" target="_blank" rel="noreferrer"
      href={opsReportReplacementReviewUrl("diabetic", reportId, candidate.id)}>Open signed replacement PDF</a>}
    {(amendment?.can_decide || candidate?.can_review) && <>
      <label className="block">Clinical decision reason
        <textarea className="mt-1 block w-full rounded border p-2" value={reason} maxLength={1000}
          disabled={busy} onChange={(event) => setReason(event.target.value)} />
      </label>
      <div className="flex gap-2">
        {(candidate?.can_review
          ? [["issue", "Authorise and issue replacement"], ["return", "Return for edits"]] as const
          : [["approved", "Approve amendment request"], ["rejected", "Reject amendment request"]] as const
        ).map(([decision, label]) => <button key={decision} type="button" className="rounded border px-3 py-2"
          disabled={busy || !reason.trim()} onClick={() => void decide(decision)}>{label}</button>)}
      </div>
    </>}
  </section>;
}
