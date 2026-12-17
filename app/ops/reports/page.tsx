import Link from "next/link";
import { serverFetch } from "@/lib/server-api";

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };
type QueueRow = {
  kind: "diabetic" | "eye_health" | "ocular" | "historical";
  id: number;
  encounter_id: number;
  encounter_reference: string;
  patient_id: number;
  patient_reference: string;
  patient_name: string;
  clinic_name: string;
  hospital_name: string;
  status: string;
  submitted_at?: string | null;
  report_reference?: string;
  report_date?: string;
  document_url?: string;
  programme?: string;
  amendment_awaiting_review?: boolean;
  signer_snapshot?: Record<string, unknown>;
};

function valueOf(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] || "" : value || ""; }
function badgeClass(status: string) {
  const value = (status || "").toLowerCase();
  if (["issued", "approved", "ops_approved"].includes(value)) return "bg-emerald-100 text-emerald-800";
  if (["submitted_to_ops", "awaiting_ops", "pending", "under_review"].includes(value)) return "bg-amber-100 text-amber-800";
  if (["ops_rejected", "returned_to_clinic", "rejected"].includes(value)) return "bg-red-100 text-red-800";
  return "bg-slate-100 text-slate-700";
}
function label(value: string) { return (value || "-").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function reviewHref(row: QueueRow) {
  if (row.kind === "eye_health") return `/ops/reports/eye-health/${row.id}`;
  if (row.kind === "ocular") return `/ops/reports/ocular/${row.encounter_id}`;
  return `/ops/reports/${row.id}`;
}

export default async function OpsReportsPage({ searchParams }: Props) {
  const params = (await searchParams) || {};
  const status = valueOf(params.status) || "all";
  const search = valueOf(params.search);
  const ordering = valueOf(params.ordering) || "-submitted_at";
  const qs = new URLSearchParams(); qs.set("status", status); qs.set("ordering", ordering); if (search) qs.set("search", search);
  const reports = await serverFetch(`/api/ops/clinical-reports/?${qs.toString()}`) as QueueRow[];

  return <div className="space-y-6">
    <div><h1 className="text-3xl font-bold">Ops Clinical Reports Register</h1><p className="mt-1 text-slate-600">Review diabetic retinal, retinal/glaucoma-risk, combined and comprehensive ocular reports, and find historical PDFs.</p></div>
    <form className="grid gap-3 rounded-xl bg-white p-4 shadow xl:grid-cols-5">
      <input aria-label="Search clinical reports" name="search" defaultValue={search} placeholder="Patient, encounter or report" className="min-h-11 min-w-0 rounded border px-3 py-2 text-sm lg:min-h-0 xl:col-span-2" />
      <select aria-label="Report status" name="status" defaultValue={status} className="min-h-11 min-w-0 rounded border px-3 py-2 text-sm lg:min-h-0"><option value="awaiting_ops">Awaiting Ops review</option><option value="amendment_review">Signed amendments awaiting review</option><option value="issued">Issued</option><option value="returned_to_clinic">Returned to clinic</option><option value="historical">Historical documents</option><option value="all">All statuses</option></select>
      <select aria-label="Sort reports" name="ordering" defaultValue={ordering} className="min-h-11 min-w-0 rounded border px-3 py-2 text-sm lg:min-h-0"><option value="-submitted_at">Newest submitted</option><option value="submitted_at">Oldest submitted</option><option value="name">Patient A–Z</option><option value="-name">Patient Z–A</option><option value="clinic">Clinic A–Z</option><option value="status">Status A–Z</option></select>
      <button className="min-h-11 rounded bg-slate-950 px-4 py-2 lg:min-h-0 text-sm font-semibold text-white">Apply filters</button>
    </form>
    <section className="overflow-hidden rounded-xl bg-white shadow">
      {!reports.length ? <p className="p-6 text-sm text-slate-500">No clinical reports found.</p> : <div className="overflow-x-auto"><table role="table" className="sentinel-mobile-table w-full text-sm"><thead role="rowgroup" className="bg-slate-100 text-left"><tr role="row"><th scope="col" role="columnheader" className="p-3">Portfolio</th><th scope="col" role="columnheader" className="p-3">Patient</th><th scope="col" role="columnheader" className="p-3">Encounter</th><th scope="col" role="columnheader" className="p-3">Hospital</th><th scope="col" role="columnheader" className="p-3">Clinic</th><th scope="col" role="columnheader" className="p-3">Status</th><th scope="col" role="columnheader" className="p-3">Submitted / report date</th><th scope="col" role="columnheader" className="p-3">Actions</th></tr></thead><tbody role="rowgroup">{reports.map((row) => <tr role="row" key={`${row.kind}-${row.id}`} className="border-t"><td role="cell" data-label="Portfolio" className="p-3 font-medium">{row.kind === "diabetic" ? "Diabetic retinal" : row.kind === "eye_health" ? "Retinal / glaucoma-risk assessment" : row.kind === "historical" ? "Historical uploaded report" : "Comprehensive ocular"}{row.kind !== "historical" && row.programme === "combined_assessment" && <div className="text-xs text-slate-500">Combined component</div>}{row.report_reference && <div className="text-xs text-slate-500">{row.report_reference}</div>}</td><td role="cell" data-label="Patient" className="p-3"><Link href={`/ops/patients/${row.patient_id}`} className="text-blue-700 underline">{row.patient_name}</Link><div className="text-xs text-slate-500">{row.patient_reference}</div></td><td role="cell" data-label="Encounter" className="p-3">{row.encounter_reference}</td><td role="cell" data-label="Hospital" className="p-3">{row.hospital_name || "-"}</td><td role="cell" data-label="Clinic" className="p-3">{row.clinic_name || "-"}</td><td role="cell" data-label="Status" className="p-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${badgeClass(row.status)}`}>{label(row.status)}</span>{row.amendment_awaiting_review && <p className="mt-1 text-xs">Amendment awaiting review</p>}</td><td role="cell" data-label="Date" className="p-3">{row.submitted_at ? new Date(row.submitted_at).toLocaleString() : row.report_date || "-"}</td><td role="cell" data-label="Actions" className="p-3">{row.kind === "historical" && row.document_url
        ? <a href={row.document_url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-blue-700 underline lg:inline lg:min-h-0">Open historical PDF</a>
        : <Link href={reviewHref(row)} className="inline-flex min-h-11 items-center rounded-lg bg-slate-950 px-3 py-2 lg:inline lg:min-h-0 text-xs font-semibold !text-white">Open review</Link>}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
