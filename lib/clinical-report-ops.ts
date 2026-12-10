const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function cookie(name: string) {
  if (typeof document === "undefined") return "";
  return document.cookie.split("; ").find((part) => part.startsWith(`${name}=`))?.split("=").slice(1).join("=") || "";
}
async function headers() {
  await fetch(`${API_BASE}/api/auth/csrf/`, { credentials: "include" });
  return { "Content-Type": "application/json", "X-CSRFToken": decodeURIComponent(cookie("csrftoken")) };
}
async function json(response: Response, fallback: string) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || data.error || fallback);
  return data;
}
export async function fetchOpsEyeHealthReport(id: string | number) {
  return json(await fetch(`${API_BASE}/api/ops/clinical-reports/eye-health/${id}/`, { credentials: "include", cache: "no-store" }), "Unable to load targeted report.");
}
export async function reviewOpsEyeHealthReport(id: string | number, decision: "approve" | "return", note: string) {
  const path = decision === "approve" ? "ops-approve" : "ops-return";
  const body = decision === "approve" ? { note } : { reason: note };
  return json(await fetch(`${API_BASE}/api/reports/eye-health/${id}/${path}/`, { method: "POST", credentials: "include", headers: await headers(), body: JSON.stringify(body) }), "Unable to complete Ops review.");
}
export async function fetchOpsOcularReport(encounterId: string | number) {
  return json(await fetch(`${API_BASE}/api/ops/clinical-reports/ocular/${encounterId}/`, { credentials: "include", cache: "no-store" }), "Unable to load ocular report.");
}
export async function reviewOpsOcularReport(encounterId: string | number, decision: "approve" | "return", note: string) {
  return json(await fetch(`${API_BASE}/api/encounters/${encounterId}/ocular-assessment/ops-review/`, { method: "POST", credentials: "include", headers: await headers(), body: JSON.stringify({ decision, note }) }), "Unable to complete Ops review.");
}

export async function decideOpsOcularAmendment(encounterId: string | number, amendmentId: number, versionId: number, decision: "approved" | "rejected", reason: string) {
  return decideOpsReportAmendment("ocular", encounterId, amendmentId, versionId, decision, reason);
}

export async function decideOpsReportAmendment(pathway: "ocular" | "eye-health" | "diabetic", reportId: string | number, amendmentId: number, versionId: number, decision: "approved" | "rejected", reason: string) {
  return json(await fetch(`${API_BASE}/api/ops/clinical-reports/${pathway}/${reportId}/amendment-decision/`, {
    method: "POST", credentials: "include", headers: await headers(),
    body: JSON.stringify({ amendment_request_id: amendmentId, expected_version: versionId, decision, reason }),
  }), "Unable to record the clinical amendment decision.");
}

export async function reviewOpsOcularReplacement(encounterId: string | number, versionId: number, decision: "issue" | "return", reason: string) {
  return reviewOpsReportReplacement("ocular", encounterId, versionId, decision, reason);
}

export async function reviewOpsReportReplacement(pathway: "ocular" | "eye-health" | "diabetic", reportId: string | number, versionId: number, decision: "issue" | "return", reason: string) {
  return json(await fetch(`${API_BASE}/api/ops/clinical-reports/${pathway}/${reportId}/amendment-release/`, {
    method: "POST", credentials: "include", headers: await headers(),
    body: JSON.stringify({ candidate_version: versionId, decision, reason }),
  }), "Unable to review the signed amendment.");
}

export function opsOcularReplacementReviewUrl(encounterId: string | number, versionId: number) {
  return opsReportReplacementReviewUrl("ocular", encounterId, versionId);
}

export function opsReportReplacementReviewUrl(pathway: "ocular" | "eye-health" | "diabetic", reportId: string | number, versionId: number) {
  return `${API_BASE}/api/ops/clinical-reports/${pathway}/${reportId}/amendment-release/?candidate_version=${versionId}`;
}

export async function fetchOpsDiabeticAmendment(reportId: string | number) {
  return json(await fetch(`${API_BASE}/api/ops/clinical-reports/diabetic/${reportId}/amendment-decision/`, {
    credentials: "include", cache: "no-store",
  }), "Unable to load the amendment.");
}

export async function updateDiabeticAmendment(reportId: number, expectedVersion: number, action: "request" | "open" | "withdraw" | "sign", options: {
  reason?: string; amendment_request_id?: number; signoff_confirmed?: boolean;
} = {}) {
  return json(await fetch(`${API_BASE}/api/reports/${reportId}/amendment/`, {
    method: "POST", credentials: "include", headers: await headers(),
    body: JSON.stringify({ action, expected_version: expectedVersion, ...options }),
  }), "Unable to update the amendment.");
}

export async function recordPatientRedistribution(encounterId: number, pathway: string, versions: Record<string, number>, channel: string) {
  return json(await fetch(`${API_BASE}/api/reports/encounter/${encounterId}/patient-redistribution/`, {
    method: "POST", credentials: "include", headers: await headers(),
    body: JSON.stringify({ pathway, versions, channel, recipient_confirmed: true, consent_confirmed: true }),
  }), "Unable to record confirmed patient delivery.");
}

export async function fetchPendingPatientCorrections(encounterId: number, pathway: string): Promise<{ pending: unknown[] }> {
  const query = new URLSearchParams({ pathway });
  return json(await fetch(`${API_BASE}/api/reports/encounter/${encounterId}/patient-redistribution/?${query}`, {
    credentials: "include", cache: "no-store",
  }), "Unable to load pending patient corrections.");
}
