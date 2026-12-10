"use client";

import ClinicalWordingPicker, { appendClinicalWording } from "@/components/ClinicalWordingPicker";
import StructuredFindingsFields from "@/components/StructuredFindingsFields";
import VerifiedPatientDelivery from "@/components/VerifiedPatientDelivery";

import { eyeDisplayLabel, eyeDisplayOrder } from "@/lib/laterality";

import { useState } from "react";
import OcularDraftConflict from "@/components/OcularDraftConflict";
import { useOcularDraft } from "@/lib/use-ocular-draft";

import { getOcularAssessmentPdfUrl, updateOcularAssessment } from "@/lib/api";
import { ensureCsrf } from "@/lib/auth";
import type { OcularDiagnosticAssessment, OcularInvestigation } from "@/types/encounter";
import type { ImageUpload } from "@/types/upload";

type Props = {
  encounterId: number;
  assessment: OcularDiagnosticAssessment | null | undefined;
  onSaved: (assessment: OcularDiagnosticAssessment) => void;
  fundusUploads?: Pick<ImageUpload, "id" | "image_type" | "eye_laterality">[];
  ocularInvestigations?: Pick<OcularInvestigation, "id" | "investigation_type" | "laterality" | "original_filename" | "test_type">[];
  assistedGrantId?: number;
  canEdit?: boolean;
  canSign?: boolean;
};

export default function OcularReportControls({
  encounterId,
  assessment,
  onSaved,
  fundusUploads = [],
  ocularInvestigations = [],
  assistedGrantId,
  canEdit = true,
  canSign = false,
}: Props) {
  const { form, setForm, patch, conflicts, acknowledge, resolveConflicts } = useOcularDraft({
    presenting_complaint: assessment?.presenting_complaint || "",
    ocular_history: assessment?.ocular_history || "",
    anterior_eye_findings: assessment?.anterior_eye_findings || "",
    fundus_findings: assessment?.fundus_findings || "",
    visual_field_summary: assessment?.visual_field_summary || "",
    tonometry_summary: assessment?.tonometry_summary || "",
    structured_findings: assessment?.structured_findings || {},
    impression: assessment?.impression || "",
    management_plan: assessment?.management_plan || "",
    management_outcome: assessment?.management_outcome || "",
    report_layout: assessment?.report_layout || "text_only",
    selected_fundus_upload_ids: assessment?.selected_fundus_upload_ids || [],
    selected_ocular_investigation_ids: assessment?.selected_ocular_investigation_ids || [],
    attachment_captions: assessment?.attachment_captions || {},
  });
  const [signoff, setSignoff] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editingCorrection, setEditingCorrection] = useState(false);
  const [correctionReason, setCorrectionReason] = useState("");
  const [requestedAmendmentId, setRequestedAmendmentId] = useState<number | null>(null);

  if (!assessment) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Save the Comprehensive Ocular Assessment clinical record before configuring its report.
      </div>
    );
  }

  const amendmentDraft = !assistedGrantId && Boolean(assessment.amendment_request && !assessment.amendment_candidate);
  const reportLocked = !canEdit || (!amendmentDraft && ["awaiting_ops", "issued", "ops_approved"].includes(assessment.report_status || ""));
  const availableFundus = new Set(
    fundusUploads.filter((item) => item.image_type === "fundus").map((item) => item.id)
  );
  const availableInvestigations = new Set(ocularInvestigations.map((item) => item.id));
  const unavailableAttachments = form.selected_fundus_upload_ids.some((id) => !availableFundus.has(id))
    || form.selected_ocular_investigation_ids.some((id) => !availableInvestigations.has(id));

  function clearUnavailableAttachments() {
    setForm((current) => {
      const fundusIds = current.selected_fundus_upload_ids.filter((id) => availableFundus.has(id));
      const investigationIds = current.selected_ocular_investigation_ids.filter((id) => availableInvestigations.has(id));
      const captionKeys = new Set([
        ...fundusIds.map((id) => `fundus:${id}`),
        ...investigationIds.map((id) => `investigation:${id}`),
      ]);
      return {
        ...current,
        selected_fundus_upload_ids: fundusIds,
        selected_ocular_investigation_ids: investigationIds,
        attachment_captions: Object.fromEntries(Object.entries(current.attachment_captions).filter(
          ([key]) => captionKeys.has(key)
        )),
      };
    });
  }

  async function save() {
    try {
      if (conflicts.length) return;
      setSaving(true);
      setError("");
      setMessage("");
      const saved = await updateOcularAssessment(encounterId, { ...patch, expected_updated_at: assessment?.updated_at }, assistedGrantId);
      acknowledge(patch);
      setSignoff(false);
      onSaved(saved);
      setMessage("Comprehensive ocular report saved.");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save ocular report configuration.");
    } finally {
      setSaving(false);
    }
  }

  async function signAssistedReport() {
    if (!assessment || !assistedGrantId || !canSign || !signoff) return;
    setSaving(true);
    setError("");
    try {
      const signed = await updateOcularAssessment(encounterId, {
        expected_updated_at: assessment.updated_at, mark_complete: true,
      }, assistedGrantId);
      onSaved(signed);
      setSignoff(false);
      setMessage("Report signed.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not sign the saved report.");
    } finally {
      setSaving(false);
    }
  }

  async function openCorrection(requestAmendment = false, openApprovedAmendment = false, withdraw = false) {
    const reason = correctionReason.trim();
    if ((!reason && !openApprovedAmendment) || !assessment?.current_version) return;
    setSaving(true);
    setError("");
    try {
      const { csrfToken } = await ensureCsrf();
      const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const response = await fetch(`${base}/api/encounters/${encounterId}/ocular-assessment/correction/`, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
        body: JSON.stringify({
          reason: reason || undefined, expected_version: assessment.current_version,
          request_amendment: requestAmendment, open_approved_amendment: openApprovedAmendment,
          withdraw_amendment: withdraw, amendment_request_id: assessment.amendment_request || requestedAmendmentId || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Unable to open a correction.");
      if (requestAmendment) setRequestedAmendmentId(data.amendment_request_id);
      else onSaved(data);
      if (withdraw) setRequestedAmendmentId(null);
      setEditingCorrection(false);
      setCorrectionReason("");
      setMessage(withdraw ? "Amendment withdrawn." : requestAmendment ? "Amendment request recorded for review." : "Correction draft opened.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to open a correction.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Comprehensive Ocular Assessment report</h3>
        <p className="mt-1 text-sm text-slate-600">
          Compose the clinician-facing ocular report here. These fields use the same clinical record that is preserved in the signed immutable report version.
        </p>
      </div>

      {assessment.report_status ? <div className={`rounded-lg border p-4 text-sm ${assessment.report_status === "awaiting_ops" ? "border-blue-200 bg-blue-50 text-blue-950" : assessment.report_status === "returned_to_clinic" ? "border-amber-200 bg-amber-50 text-amber-950" : assessment.report_status === "issued" ? "border-emerald-200 bg-emerald-50 text-emerald-950" : "bg-slate-50"}`}><strong>Report workflow:</strong> {assessment.report_status.replaceAll("_", " ")}{assessment.report_status === "awaiting_ops" ? " — signed by the clinician and awaiting Sentinel Ops review." : assessment.report_status === "returned_to_clinic" ? " — returned for clinician correction." : assessment.report_status === "issued" ? " — clinically issued." : ""}{assessment.ops_review_note ? <p className="mt-2"><strong>Ops note:</strong> {assessment.ops_review_note}</p> : null}</div> : null}

      {assessment.findings_catalogue && <StructuredFindingsFields catalogue={assessment.findings_catalogue}
        findings={form.structured_findings} disabled={reportLocked || saving}
        onChange={(structured_findings) => setForm((current) => ({ ...current, structured_findings }))}
        onInsertSummary={(wording) => setForm((current) => ({
          ...current, impression: appendClinicalWording(current.impression, wording),
        }))} />}

      <div className="rounded-lg border bg-white p-4">
        <h4 className="font-semibold">Clinical report composer</h4>
        <p className="mt-1 text-sm text-slate-600">Record the findings and professional impression that should appear in the Comprehensive Ocular Assessment report.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {([
            ["presenting_complaint", "Presenting complaint / reason for assessment"],
            ["ocular_history", "Relevant ocular history"],
            ["anterior_eye_findings", "Anterior segment findings"],
            ["fundus_findings", "Posterior segment / fundus findings"],
            ["visual_field_summary", "Visual-field findings"],
            ["tonometry_summary", "Intraocular pressure / tonometry findings"],
            ["impression", "Clinical impression / assessment"],
            ["management_plan", "Management, recommendations and referral plan"],
          ] as const).map(([field, label]) => (
            <label key={field} className={field === "impression" || field === "management_plan" ? "md:col-span-2" : ""}>
              <span className="text-sm font-medium">{label}</span>
              <textarea rows={3} disabled={reportLocked} value={form[field]} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} className="mt-1 w-full rounded border px-3 py-2 text-sm" />
            </label>
          ))}
          <ClinicalWordingPicker pathway="ocular" kind="finding" disabled={reportLocked} onInsert={(wording) =>
            setForm((current) => ({ ...current, impression: appendClinicalWording(current.impression, wording) }))
          } />
          <ClinicalWordingPicker pathway="ocular" kind="management" disabled={reportLocked} onInsert={(wording) =>
            setForm((current) => ({ ...current, management_plan: appendClinicalWording(current.management_plan, wording) }))
          } />
          <label className="md:col-span-2">
            <span className="text-sm font-medium">Outcome / urgency</span>
            <select disabled={reportLocked} value={form.management_outcome} onChange={(event) => setForm((current) => ({ ...current, management_outcome: event.target.value }))} className="mt-1 w-full rounded border px-3 py-2 text-sm">
              <option value="">Select outcome</option>
              <option value="routine">Routine care</option>
              <option value="monitor">Monitor / review</option>
              <option value="refer_routine">Routine referral</option>
              <option value="refer_urgent">Urgent referral</option>
              <option value="refer_emergency">Emergency referral</option>
            </select>
          </label>
        </div>
      </div>

      <div className="rounded-lg border bg-slate-50 p-4">
        <p className="font-medium">Report content</p>
        <div className="mt-3 flex flex-wrap gap-5">
          {(["text_only", "with_investigations"] as const).map((layout) => (
            <label key={layout} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                disabled={reportLocked}
                checked={form.report_layout === layout}
                onChange={() => setForm((current) => ({
                  ...current,
                  report_layout: layout,
                  ...(layout === "text_only" ? {
                    selected_fundus_upload_ids: [],
                    selected_ocular_investigation_ids: [],
                  } : {}),
                }))}
              />
              {layout === "text_only" ? "Text only" : "Include selected investigations"}
            </label>
          ))}
        </div>

        {form.report_layout === "with_investigations" ? (
          <div className="mt-4 space-y-3">
            {[
              ...fundusUploads.filter((item) => availableFundus.has(item.id))
                .sort((a, b) => eyeDisplayOrder(a.eye_laterality) - eyeDisplayOrder(b.eye_laterality))
                .map((item) => ({ id: item.id, kind: "fundus" as const, label: `Fundus photograph — ${eyeDisplayLabel(item.eye_laterality)}` })),
              ...[...ocularInvestigations]
                .sort((a, b) => eyeDisplayOrder(a.laterality) - eyeDisplayOrder(b.laterality))
                .map((item) => ({ id: item.id, kind: "investigation" as const, label: `${item.investigation_type.replaceAll("_", " ")} — ${eyeDisplayLabel(item.laterality)}` })),
            ].map((item) => {
              const field = item.kind === "fundus" ? "selected_fundus_upload_ids" : "selected_ocular_investigation_ids";
              const selected = form[field].includes(item.id);
              const captionKey = `${item.kind}:${item.id}`;
              return (
                <div key={captionKey} className="rounded border bg-white p-3">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      disabled={reportLocked}
                      checked={selected}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        [field]: event.target.checked ? [...current[field], item.id] : current[field].filter((id) => id !== item.id),
                      }))}
                    />
                    {item.label}
                  </label>
                  {selected ? (
                    <input
                      disabled={reportLocked}
                      value={form.attachment_captions[captionKey] || ""}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        attachment_captions: { ...current.attachment_captions, [captionKey]: event.target.value },
                      }))}
                      placeholder="Optional clinician caption"
                      className="mt-2 w-full rounded border px-3 py-2 text-sm"
                    />
                  ) : null}
                </div>
              );
            })}
            {!fundusUploads.length && !ocularInvestigations.length ? (
              <p className="text-sm text-slate-500">No supporting files have been uploaded.</p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3">
        {!reportLocked && unavailableAttachments && (
          <div role="alert" className="space-y-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm">
            <p>Some selected attachments are unavailable. Clear those selections before choosing replacements.</p>
            <button type="button" onClick={clearUnavailableAttachments} className="rounded border px-2 py-1">
              Clear unavailable selections
            </button>
          </div>
        )}
        <button type="button" disabled={saving || reportLocked || unavailableAttachments || conflicts.length > 0} onClick={() => void save()} className="rounded-lg border px-4 py-2 font-semibold disabled:opacity-50">
          {saving ? "Saving..." : "Save report"}
        </button>
        {(["patient", "clinician"] as const).filter((audience) =>
          !assistedGrantId || (reportLocked ? assessment.report_status === "issued" && audience === "clinician" : true)
        ).map((audience) => (
          <a
            key={audience}
            href={`${getOcularAssessmentPdfUrl(encounterId, assistedGrantId)}?report_format=${audience}${reportLocked ? "" : "&preview=1"}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-blue-700 px-4 py-2 font-semibold text-blue-700"
          >
            {reportLocked ? "Open" : "Preview saved draft"} {audience} PDF
          </a>
        ))}
        {assistedGrantId && canSign && !reportLocked && <>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={signoff}
            onChange={(event) => setSignoff(event.target.checked)} /> I reviewed the saved clinician PDF and confirm sign-off.</label>
          <button type="button" className="rounded bg-slate-950 px-3 py-2 text-white"
            disabled={saving || !signoff || Object.keys(patch).length > 0 || unavailableAttachments}
            onClick={() => void signAssistedReport()}>Sign and finalize ocular report</button>
        </>}
        {amendmentDraft && <p className="text-sm">Save and preview the amendment, then sign it in the clinical record.</p>}
        {amendmentDraft && <a href={`${getOcularAssessmentPdfUrl(encounterId)}?report_format=patient`}
          target="_blank" rel="noreferrer" className="rounded border px-4 py-2 font-semibold">Open current issued patient PDF</a>}
        {assessment.amendment_candidate && <p className="text-sm">Signed amendment awaiting independent review.</p>}
        {!assistedGrantId && (assessment.amendment_request || requestedAmendmentId) && (
          <button type="button" disabled={saving} onClick={() => setEditingCorrection(true)}
            className="rounded border px-3 py-1 disabled:opacity-50">Amendment actions</button>
        )}
        {!assistedGrantId && assessment.report_status === "issued" && assessment.current_version && !assessment.amendment_request && (
          <button type="button" disabled={saving} onClick={() => setEditingCorrection(true)}
            className="rounded-lg border px-4 py-2 font-semibold disabled:opacity-50">
            Open correction
          </button>
        )}
      </div>
      {editingCorrection && (
        <div className="space-y-2 rounded border p-3">
          <label className="block text-sm font-medium">
            Clinical reason for correction
            <textarea value={correctionReason} maxLength={1000} disabled={saving}
              onChange={(event) => setCorrectionReason(event.target.value)} className="mt-1 w-full rounded border p-2" />
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={saving || !correctionReason.trim()} onClick={() => void openCorrection()}
              className="rounded border px-3 py-1 disabled:opacity-50">Open correction draft</button>
            <button type="button" disabled={saving || !correctionReason.trim()} onClick={() => void openCorrection(true)}
              className="rounded border px-3 py-1 disabled:opacity-50">Request formal amendment</button>
            <button type="button" disabled={saving} onClick={() => void openCorrection(false, true)}
              className="rounded border px-3 py-1 disabled:opacity-50">Open approved amendment</button>
            {(assessment.amendment_request || requestedAmendmentId) && (
              <button type="button" disabled={saving || !correctionReason.trim()} onClick={() => void openCorrection(false, false, true)}
                className="rounded border px-3 py-1 disabled:opacity-50">Withdraw amendment</button>
            )}
            <button type="button" disabled={saving} onClick={() => setEditingCorrection(false)}
              className="rounded border px-3 py-1">Cancel</button>
          </div>
        </div>
      )}
      <OcularDraftConflict fields={conflicts} resolve={resolveConflicts} />
      {!assistedGrantId && assessment.report_status === "issued" && assessment.current_version && <VerifiedPatientDelivery
        key={assessment.current_version} encounterId={encounterId} pathway="ocular" versions={{ ocular: assessment.current_version }} />}
      {message ? <p className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p> : null}
      {error ? <p className="rounded bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
    </div>
  );
}


export function AssistedOcularReportControls({ assessment, ...props }: Omit<Props, "onSaved">) {
  const [current, setCurrent] = useState(assessment);
  return <OcularReportControls {...props} assessment={current} onSaved={setCurrent} />;
}
