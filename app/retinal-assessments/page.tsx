"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { fetchMyOrganizationCapabilities, type OrganizationCapabilityProfile } from "@/lib/api";
import { ensureCsrf } from "@/lib/auth";
import { diabetesStatusLabels, type AssessmentProgramme, type Encounter, type EncounterWorkingNote } from "@/types/encounter";

type PathwayFilter = "all" | AssessmentProgramme;

const pathwayDetails: Record<
  AssessmentProgramme,
  { label: string; classes: string }
> = {
  diabetic_screening: {
    label: "Diabetic",
    classes: "bg-blue-100 text-blue-800",
  },
  eye_health_screening: {
    label: "Targeted retinal / glaucoma risk",
    classes: "bg-cyan-100 text-cyan-800",
  },
  ocular_diagnostics: {
    label: "Ocular",
    classes: "bg-emerald-100 text-emerald-800",
  },
  combined_assessment: {
    label: "Combined",
    classes: "bg-violet-100 text-violet-800",
  },
};

function pretty(value?: string) {
  return value
    ? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    : "—";
}

function ActivityTime({ value, zone = "UTC" }: { value: string; zone?: string }) {
  return <time dateTime={value}>
    {new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium", timeStyle: "short", timeZone: zone,
    }).format(new Date(value))} {zone}
  </time>;
}

function PathwayBadge({ programme }: { programme: AssessmentProgramme }) {
  const details = pathwayDetails[programme] || {
    label: pretty(programme),
    classes: "bg-slate-100 text-slate-800",
  };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${details.classes}`}>
      {details.label}
    </span>
  );
}

function WorkingNoteEditor({ row, onSave }: {
  row: Encounter;
  onSave: (note: EncounterWorkingNote) => void;
}) {
  const [body, setBody] = useState(row.working_note?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const latest = row.working_note;

  async function save() {
    setSaving(true);
    setError("");
    try {
      const { csrfToken } = await ensureCsrf();
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const response = await fetch(`${baseUrl}/api/encounters/${row.id}/working-note/`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
        body: JSON.stringify({ body, previous_id: latest?.id ?? null }),
      });
      if (response.status === 409) {
        throw new Error("The note changed. Reload before editing it.");
      }
      if (!response.ok) throw new Error("Unable to save the working note.");
      onSave(await response.json());
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save the working note.");
    } finally {
      setSaving(false);
    }
  }

  if (!row.can_edit_working_note) return <span>—</span>;
  return (
    <div className="min-w-52 space-y-2">
      <textarea
        aria-label={`Working note for ${row.encounter_id}`}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        maxLength={4000}
        rows={2}
        className="w-full rounded border p-2"
      />
      <button
        type="button"
        onClick={() => void save()}
        disabled={saving || body.trim() === (latest?.body ?? "")}
        className="rounded border px-2 py-1 text-sm disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save note"}
      </button>
      {latest && (
        <div className="text-xs text-slate-600">
          {latest.modified_by} · <ActivityTime value={latest.created_at} zone={row.clinical_activity?.timezone} />
        </div>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

export default function RetinalAssessmentsPage() {
  const [rows, setRows] = useState<Encounter[]>([]);
  const [profile, setProfile] = useState<OrganizationCapabilityProfile | null>(null);
  const [source, setSource] = useState("all");
  const [pathway, setPathway] = useState<PathwayFilter>("all");
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reportStatus, setReportStatus] = useState("");
  const [outcome, setOutcome] = useState("");
  const [delivery, setDelivery] = useState("");
  const [diabetesStatus, setDiabetesStatus] = useState("");
  const [branch, setBranch] = useState("");
  const [ordering, setOrdering] = useState("assessment");
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [options, setOptions] = useState<Record<"status" | "outcome" | "delivery", string[]> & {
    branches: { id: number; name: string }[];
  }>({
    status: [], outcome: [], delivery: [], branches: [],
  });

  useEffect(() => {
    fetchMyOrganizationCapabilities().then(setProfile).catch(() => setProfile(null));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      const query = new URLSearchParams({ page: String(page), ordering });
      for (const [key, value] of Object.entries({
        search: search.trim(), source, programme: pathway, from_date: fromDate, to_date: toDate,
        report_status: reportStatus, outcome, delivery, diabetes_status: diabetesStatus, branch,
      })) {
        if (value && value !== "all") query.set(key, value);
      }
      try {
        const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const response = await fetch(`${base}/api/encounters/worklist/?${query}`, {
          credentials: "include", cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) throw new Error("Unable to load retinal assessments.");
        const result = await response.json();
        if (controller.signal.aborted) return;
        setRows(result.results);
        setCount(result.count);
        setHasNext(Boolean(result.next));
        setOptions(result.filters);
      } catch (error) {
        if (!controller.signal.aborted) {
          setRows([]);
          setCount(0);
          setHasNext(false);
          setError(error instanceof Error ? error.message : "Unable to load retinal assessments.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [page, ordering, search, source, pathway, fromDate, toDate, reportStatus, outcome, delivery, diabetesStatus, branch, reload]);

  const reportFilters = [
    { label: "Report progress", key: "status", value: reportStatus, set: setReportStatus },
    { label: "Clinical outcome", key: "outcome", value: outcome, set: setOutcome },
    { label: "Patient delivery", key: "delivery", value: delivery, set: setDelivery },
  ] as const;

  return (
    <main className="sentinel-page space-y-6">
      <div className="flex justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Retinal Assessments</h1>
          <p className="text-sm text-slate-600">
            Diabetic, targeted retinal, ocular and combined assessments.
          </p>
        </div>
        {profile?.can_create_direct_patients &&
        (profile?.clinic_direct_screening_enabled ||
          profile?.ocular_diagnostics_enabled) ? (
          <Link
            href="/retinal-assessments/new"
            className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white"
          >
            New Assessment
          </Link>
        ) : null}
      </div>

      {error ? <p className="text-red-700">{error}</p> : null}

      <div className="flex flex-wrap gap-3 rounded-2xl border bg-white p-4">
        <label className="text-sm font-medium text-slate-700">
          <span className="mb-1 block">Patient or encounter</span>
          <input
            type="search"
            value={search}
            onChange={(event) => { setPage(1); setSearch(event.target.value); }}
            className="rounded-xl border px-3 py-2"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          <span className="mb-1 block">Assessment from</span>
          <input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => { setPage(1); setFromDate(event.target.value); }} className="rounded-xl border px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          <span className="mb-1 block">Assessment through</span>
          <input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => { setPage(1); setToDate(event.target.value); }} className="rounded-xl border px-3 py-2" />
        </label>
        <label className="text-sm font-medium text-slate-700">
          <span className="mb-1 block">Source</span>
          <select
            value={source}
            onChange={(event) => { setPage(1); setSource(event.target.value); }}
            className="rounded-xl border px-3 py-2"
          >
            <option value="all">All sources</option>
            <option value="clinic_direct">Clinic Direct</option>
            <option value="hospital_referral">Hospital Referral</option>
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          <span className="mb-1 block">Assessment pathway</span>
          <select
            value={pathway}
            onChange={(event) => { setPage(1); setPathway(event.target.value as PathwayFilter); }}
            className="rounded-xl border px-3 py-2"
          >
            <option value="all">All pathways</option>
            <option value="diabetic_screening">Diabetic</option>
            <option value="eye_health_screening">Targeted retinal / glaucoma risk</option>
            <option value="ocular_diagnostics">Ocular</option>
            <option value="combined_assessment">Combined</option>
          </select>
        </label>
        {reportFilters.map((filter) => (
          <label key={filter.key} className="text-sm font-medium text-slate-700">
            <span className="mb-1 block">{filter.label}</span>
            <select value={filter.value} onChange={(event) => { setPage(1); filter.set(event.target.value); }} className="rounded-xl border px-3 py-2">
              <option value="">All</option>
              {options[filter.key].map((value) => (
                <option key={value} value={value}>{pretty(value)}</option>
              ))}
            </select>
          </label>
        ))}
        <label className="text-sm font-medium text-slate-700">
          <span className="mb-1 block">Diabetes status</span>
          <select value={diabetesStatus} onChange={(event) => { setPage(1); setDiabetesStatus(event.target.value); }} className="rounded-xl border px-3 py-2">
            <option value="">All</option>
            {Object.entries(diabetesStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          <span className="mb-1 block">Branch</span>
          <select value={branch} onChange={(event) => { setPage(1); setBranch(event.target.value); }} className="rounded-xl border px-3 py-2">
            <option value="">All accessible branches</option>
            {options.branches.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          <span className="mb-1 block">Sort by</span>
          <select value={ordering} onChange={(event) => { setPage(1); setOrdering(event.target.value); }} className="rounded-xl border px-3 py-2">
            <option value="assessment">Assessment date, newest first</option>
            <option value="activity_newest">Clinical activity, newest first</option>
            <option value="activity_oldest">Clinical activity, oldest first</option>
            <option value="urgent">Urgent first</option>
            <option value="unfinished">Oldest unfinished first</option>
          </select>
        </label>
      </div>

      <p className="text-sm text-slate-600" aria-live="polite">
        {loading ? "Loading assessments…" : `${count} matching assessments`}
      </p>
      <div className="overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              {[
                "Encounter",
                "Assessment date",
                "Last recorded clinical activity",
                "Patient",
                "Pathway",
                "Source",
                "Hospital",
                "Workflow",
                "Payment",
                "Status",
                "Report progress",
                "Clinical outcome",
                "Patient delivery",
                "Internal working note",
                "Action",
              ].map((heading) => (
                <th key={heading} className="p-4">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!rows.length ? (
              <tr>
                <td colSpan={15} className="p-6 text-slate-600">
                  No assessments match the selected filters.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-4 font-semibold">{row.encounter_id}</td>
                  <td className="whitespace-nowrap p-4">
                    <time dateTime={row.encounter_date}>{row.encounter_date}</time>
                  </td>
                  <td className="whitespace-nowrap p-4">
                    {row.clinical_activity ? (
                      <>
                        <ActivityTime value={row.clinical_activity.modified_at} zone={row.clinical_activity.timezone} />
                        <div className="text-xs text-slate-600">
                          {row.clinical_activity.modified_by || "Actor unrecorded"}
                        </div>
                      </>
                    ) : "—"}
                  </td>
                  <td className="p-4">
                    <div>{row.patient_name || "Name unavailable"}</div>
                    <div className="whitespace-nowrap text-xs text-slate-600">
                      {row.sentinel_patient_id || "Sentinel ID unavailable"}
                    </div>
                    <div className="text-xs text-slate-600">
                      Diabetes status · {diabetesStatusLabels[row.diabetes_status ?? "unknown"]}
                    </div>
                    {row.diabetes_duration && <div className="text-xs text-slate-600">
                      Recorded duration · {row.diabetes_duration}
                    </div>}
                    {row.assessment_location_snapshot?.branch_name && <div className="text-xs text-slate-600">
                      Branch · {row.assessment_location_snapshot.branch_name}
                    </div>}
                  </td>
                  <td className="p-4">
                    <PathwayBadge programme={row.programme} />
                  </td>
                  <td className="p-4">{pretty(row.source_type)}</td>
                  <td className="p-4">{row.source_hospital_name || "—"}</td>
                  <td className="p-4">{pretty(row.workflow_route)}</td>
                  <td className="p-4">{pretty(row.payment_responsibility)}</td>
                  <td className="p-4">{pretty(row.screening_status)}</td>
                  {reportFilters.map(({ key }) => (
                    <td key={key} className="p-4">
                      {Object.entries(row.report_progress ?? {}).map(([component, report]) => (
                        <div key={component} className={key === "outcome" && /urgent|emergency/.test(report.outcome)
                          ? "font-semibold text-red-800"
                          : undefined}>
                          <span className="font-medium">{pretty(component)}</span>{" "}
                          {report[key] ? pretty(report[key]) : "—"}
                        </div>
                      ))}
                    </td>
                  ))}
                  <td className="p-4">
                    <WorkingNoteEditor
                      key={row.working_note?.id ?? "new"}
                      row={row}
                      onSave={() => setReload((value) => value + 1)}
                    />
                  </td>
                  <td className="p-4">
                    <Link
                      className="text-blue-700 underline"
                      href={`/encounters/${row.id}`}
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <nav aria-label="Assessment pages" className="flex items-center gap-3">
        <button type="button" disabled={loading || page === 1} onClick={() => setPage(page - 1)}
          className="rounded border px-3 py-1 disabled:opacity-50">Previous</button>
        <span>Page {page}</span>
        <button type="button" disabled={loading || !hasNext} onClick={() => setPage(page + 1)}
          className="rounded border px-3 py-1 disabled:opacity-50">Next</button>
      </nav>
    </main>
  );
}
