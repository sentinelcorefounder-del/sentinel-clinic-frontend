import Link from "next/link";
import AssistedAssessmentEvidence, { type EvidencePhoto, type OcularFinding } from "@/components/AssistedAssessmentEvidence";
import { serverFetch } from "@/lib/server-api";
import EyeHealthScreeningReportForm from "@/components/EyeHealthScreeningReportForm";
import { AssistedOcularReportControls } from "@/components/OcularReportControls";
import ReportForm from "@/components/ReportForm";
import SecurePatientAccess from "@/components/SecurePatientAccess";
import OnwardReferralManager from "@/components/OnwardReferralManager";
import { assistedDiabeticPath, assistedOcularPath } from "@/lib/api";
import type { FindingsCatalogue, OcularDiagnosticAssessment, OcularInvestigation } from "@/types/encounter";
import type { StructuredReport } from "@/types/report";

type Grant = { id: number; clinic: string; branch: string; purpose: string; expires_at: string;
  can_draft_reports: boolean; can_sign_reports: boolean; can_deliver_reports: boolean; can_refer_patients: boolean };
type Encounter = { id: number; encounter_id: string; encounter_date: string; programme: string; screening_status: string };
type Measurements = { unaided: string; corrected: string; method: string; iop_before: string; iop_after: string };
type EncounterDetail = {
  id: number;
  reference: string; date: string; programme: string; status: string; patient_name: string; patient_reference: string;
  measurements: Record<"right" | "left", Measurements>;
  includes_targeted: boolean;
  includes_ocular: boolean;
  includes_diabetic: boolean;
  patient_id: number;
  workflow_route: "clinic_managed" | "sentinel_managed";
  diabetic_findings_catalogue: FindingsCatalogue | null;
  uploads?: EvidencePhoto[];
  ocular_ai_findings?: OcularFinding[];
  investigations?: Pick<OcularInvestigation, "id" | "investigation_type" | "laterality" | "test_type" | "original_filename">[];
  patient_delivery_options?: { pathway: string; versions: Record<string, number> }[];
};
const endpoint = "/api/organizations/assisted-workspace/";

export default async function AssistedClinicsPage({ searchParams }: { searchParams: Promise<{ grant?: string; encounter?: string }> }) {
  const { grant: selected, encounter } = await searchParams;
  const grants: Grant[] | null = await serverFetch(endpoint).catch(() => null);
  if (!grants) return <p role="alert">Assisted clinic access is unavailable for this account.</p>;
  if (selected) {
    const active = grants.find((grant) => String(grant.id) === selected);
    const path = active && (!encounter || /^\d+$/.test(encounter))
      ? `${endpoint}${active.id}/${encounter ? `encounters/${encounter}/` : ""}` : null;
    const workspace: { grant: Grant; encounters?: Encounter[]; encounter?: EncounterDetail } | null = path
      ? await serverFetch(path).catch(() => null)
      : null;
    const ocular: OcularDiagnosticAssessment | null = workspace?.encounter?.includes_ocular
      ? await serverFetch("/api" + assistedOcularPath(workspace.grant.id, workspace.encounter.id)).catch(() => null)
      : null;
    const diabetic: StructuredReport[] | null = workspace?.encounter?.includes_diabetic
      ? await serverFetch("/api" + assistedDiabeticPath({ grantId: workspace.grant.id, encounterId: workspace.encounter.id })).catch(() => null)
      : null;
    return <main className="min-w-0 space-y-4 max-lg:[&_fieldset]:min-w-0 max-lg:[&_select]:max-w-full">
      <Link href="/ops/assisted-clinics" className="underline">Exit assisted workspace</Link>
      {workspace ? <>
        <header className="rounded border border-amber-300 bg-amber-50 p-4">
          <h1 className="text-xl font-bold">Assisted clinic workspace</h1>
          <p>{workspace.grant.clinic} · {workspace.grant.branch} · {workspace.grant.can_sign_reports
            ? "Drafting and signing" : workspace.grant.can_draft_reports ? "Drafting" : "Assessment review"}
            {workspace.grant.can_deliver_reports ? " · Secure patient report sending" : ""}
            {workspace.grant.can_refer_patients ? " · Onward referral" : ""}</p>
          <p className="text-sm">{workspace.grant.purpose}</p>
        </header>
        {workspace.encounter ? <>
          <Link href={`/ops/assisted-clinics?grant=${workspace.grant.id}`} className="underline" prefetch={false}>Back to assessments</Link>
          <EncounterMeasurements encounter={workspace.encounter} />
          <AssistedAssessmentEvidence root={`${endpoint}${workspace.grant.id}/encounters/${workspace.encounter.id}/evidence`}
            photos={workspace.encounter.uploads || []} investigations={workspace.encounter.investigations || []}
            ocularFindings={workspace.encounter.ocular_ai_findings || []} />
          {workspace.encounter.patient_delivery_options?.map(option => <section key={option.pathway} className="rounded border bg-white p-4">
            <h2 className="font-semibold capitalize">{option.pathway} patient report</h2>
            <SecurePatientAccess encounterId={workspace.encounter!.id} assistedGrantId={workspace.grant.id}
              pathway={option.pathway} versions={option.versions} />
          </section>)}
          {workspace.encounter.includes_diabetic && (diabetic ? <ReportForm
            key={`diabetic:${workspace.grant.id}:${workspace.encounter.id}`} assistedGrantId={workspace.grant.id}
            encounterId={workspace.encounter.id} patientId={workspace.encounter.patient_id} patientConsentStatus="completed"
            existingReport={diabetic[0]} workflowRoute={workspace.encounter.workflow_route} programme={workspace.encounter.programme}
            fundusUploads={workspace.encounter.uploads} ocularInvestigations={workspace.encounter.investigations}
            encounter={{
              right_unaided_va: workspace.encounter.measurements.right.unaided, left_unaided_va: workspace.encounter.measurements.left.unaided,
              right_corrected_pinhole_va: workspace.encounter.measurements.right.corrected,
              left_corrected_pinhole_va: workspace.encounter.measurements.left.corrected,
              diabetic_findings_catalogue: workspace.encounter.diabetic_findings_catalogue,
            }} canDraftAssisted={workspace.grant.can_draft_reports} canSignAssisted={workspace.grant.can_sign_reports} />
            : <p role="alert">The diabetic report could not be loaded.</p>)}
          {workspace.encounter.includes_targeted && <EyeHealthScreeningReportForm
            key={`${workspace.grant.id}:${workspace.encounter.id}`} assistedGrantId={workspace.grant.id}
            encounterId={workspace.encounter.id} uploads={workspace.encounter.uploads || []}
            investigations={workspace.encounter.investigations || []} combined={workspace.encounter.includes_diabetic}
            canEdit={workspace.grant.can_draft_reports} canSign={workspace.grant.can_sign_reports} />}
          {workspace.grant.can_refer_patients && <OnwardReferralManager assistedGrantId={workspace.grant.id}
            encounterId={workspace.encounter.id} encounterReference={workspace.encounter.reference} user={null} />}
          {workspace.encounter.includes_targeted && workspace.encounter.includes_diabetic && <a className="underline"
            href={`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}${endpoint}${workspace.grant.id}/encounters/${workspace.encounter.id}/combined/pdf/?report_format=clinician`}
            target="_blank" rel="noreferrer">Open released combined clinician PDF</a>}
          {workspace.encounter.includes_ocular && <AssistedOcularReportControls
            key={`ocular:${workspace.grant.id}:${workspace.encounter.id}`} assistedGrantId={workspace.grant.id}
            encounterId={workspace.encounter.id} assessment={ocular} fundusUploads={workspace.encounter.uploads}
            ocularInvestigations={workspace.encounter.investigations}
            canEdit={workspace.grant.can_draft_reports} canSign={workspace.grant.can_sign_reports} />}
        </> : <>
        <h2 className="font-semibold">Recent consented assessments</h2>
        {workspace.encounters?.length ? <ul className="divide-y rounded border bg-white">
          {workspace.encounters.map((encounter) => <li key={encounter.encounter_id} className="p-3">
            <Link href={`/ops/assisted-clinics?grant=${workspace.grant.id}&encounter=${encounter.id}`} className="underline" prefetch={false}>
              {encounter.encounter_id}
            </Link> · {encounter.encounter_date} · {encounter.programme.replaceAll("_", " ")} · {encounter.screening_status}
          </li>)}
        </ul> : <p>No eligible assessments in this branch.</p>}
        </>}
      </> : <p role="alert">This grant is unavailable or has expired.</p>}
    </main>;
  }
  return <main className="space-y-4">
    <h1 className="text-2xl font-bold">Assisted clinics</h1>
    {grants.length ? <ul className="divide-y rounded border bg-white">{grants.map((grant) => <li key={grant.id} className="p-3">
      <Link prefetch={false} className="font-semibold underline" href={`/ops/assisted-clinics?grant=${grant.id}`}>{grant.clinic} · {grant.branch}</Link>
      <p className="text-sm">{grant.purpose}</p>
    </li>)}</ul> : <p>No active clinic grants. An authorised administrator for the clinic branch can grant access to your existing Sentinel username from Staff &amp; Permissions. Once granted, return here to open the clinic workspace.</p>}
  </main>;
}

function EncounterMeasurements({ encounter }: { encounter: EncounterDetail }) {
  const rows: Array<[string, keyof Measurements]> = [
    ["Unaided visual acuity", "unaided"], ["Corrected or pinhole visual acuity", "corrected"], ["Recorded acuity method", "method"],
    ["IOP before dilation", "iop_before"], ["IOP after dilation", "iop_after"],
  ];
  return <section className="space-y-3">
    <h2 className="text-lg font-semibold">{encounter.reference} · {encounter.date}</h2>
    <p>{encounter.patient_name} · {encounter.patient_reference}</p>
    <p className="text-sm">{encounter.programme.replaceAll("_", " ")} · {encounter.status.replaceAll("_", " ")}</p>
    <div className="overflow-x-auto rounded border bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-100"><tr><th className="p-3" scope="col">Measurement</th>
          <th className="p-3" scope="col">RE</th><th className="p-3" scope="col">LE</th></tr></thead>
        <tbody>{rows.map(([label, field]) => <tr className="border-t" key={field}>
          <th scope="row" className="p-3">{label}</th><td className="p-3">{encounter.measurements.right[field] || "—"}</td>
          <td className="p-3">{encounter.measurements.left[field] || "—"}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}
