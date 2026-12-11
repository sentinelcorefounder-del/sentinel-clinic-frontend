import { ensureCsrf } from "@/lib/auth";
import type {
  OnwardEligibility,
  OnwardReferral,
  OnwardResponsibility,
  RegisteredHospital,
} from "@/types/onward-referral";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const ROOT = `${API_BASE}/api/onward-referrals`;
export type AssistedReferralScope = { grantId: number; encounterId: number };
const scopedRoot = (scope?: AssistedReferralScope) => scope
  ? `${ROOT}/assisted/${scope.grantId}/encounters/${scope.encounterId}` : ROOT;

function safeMessage(value: unknown, fallback: string) {
  if (!value || typeof value !== "object") return fallback;
  const detail = (value as { detail?: unknown }).detail;
  const messages = typeof detail === "string" ? [detail] : Array.isArray(detail) ? detail : [];
  const safe = messages.filter(
    (item): item is string =>
      typeof item === "string" && item.length <= 400 &&
      !/[<>\r\n]/.test(item) && !/(traceback|stacktrace|exception|internal_error)/i.test(item)
  );
  return safe.length ? safe.join(" ") : fallback;
}

async function request<T>(path: string, options?: RequestInit, scope?: AssistedReferralScope): Promise<T> {
  const method = options?.method || "GET";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (method !== "GET") {
    const { csrfToken } = await ensureCsrf();
    headers["X-CSRFToken"] = csrfToken;
  }
  const response = await fetch(`${scopedRoot(scope)}${path}`, {
    ...options, headers: { ...headers, ...(options?.headers || {}) },
    credentials: "include", cache: "no-store",
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(safeMessage(data, `Onward-referral request failed (${response.status}).`));
  return data as T;
}

export const fetchOnwardEligibility = (encounterId: number, scope?: AssistedReferralScope) =>
  request<OnwardEligibility>(scope ? "/eligibility/" : `/encounters/${encounterId}/eligibility/`, undefined, scope);
export const fetchOnwardResponsibility = (encounterId: number) =>
  request<OnwardResponsibility | null>(`/encounters/${encounterId}/responsibility/`);
export const acceptOnwardResponsibility = (encounterId: number, data: Record<string, string>, scope?: AssistedReferralScope) =>
  request<OnwardResponsibility>(scope ? "/responsibility/" : `/encounters/${encounterId}/responsibility/`, { method: "POST", body: JSON.stringify(data) }, scope);
export const fetchOnwardReferrals = (scope?: AssistedReferralScope) => request<OnwardReferral[]>("/", undefined, scope);
export const fetchOnwardReferral = (uuid: string) => request<OnwardReferral>(`/${uuid}/`);
export const fetchRegisteredHospitals = (scope?: AssistedReferralScope) => request<RegisteredHospital[]>("/registered-hospitals/", undefined, scope);
export const createOnwardReferral = (data: Record<string, unknown>, scope?: AssistedReferralScope) =>
  request<OnwardReferral>("/", { method: "POST", body: JSON.stringify(data) }, scope);
export const updateOnwardReferral = (uuid: string, data: Record<string, unknown>, scope?: AssistedReferralScope) =>
  request<OnwardReferral>(`/${uuid}/`, { method: "PATCH", body: JSON.stringify(data) }, scope);
export const finalizeOnwardReferral = (uuid: string, scope?: AssistedReferralScope) =>
  request<OnwardReferral>(`/${uuid}/finalize/`, { method: "POST", body: "{}" }, scope);
export const supersedeOnwardReferral = (uuid: string, reason: string, scope?: AssistedReferralScope) =>
  request<OnwardReferral>(`/${uuid}/supersede/`, { method: "POST", body: JSON.stringify({ reason }) }, scope);
export const makeOnwardReferralAvailable = (uuid: string, version: number, scope?: AssistedReferralScope) =>
  request<{ state: string; granted_at: string }>(`/${uuid}/availability/`, {
    method: "POST", body: JSON.stringify({ idempotency_key: `portal-${uuid}-v${version}` }),
  }, scope);
export const onwardDocumentUrl = (path: string) => `${API_BASE}${path}`;
export const onwardPreviewUrl = (uuid: string, scope?: AssistedReferralScope) => `${scopedRoot(scope)}/${uuid}/preview/`;

export type OnwardFollowUp = { stage: string; recorded_at: string; note?: string; appointment_date?: string };
export function onwardFollowUp(uuid: string, version: number, update?: { stage: string; note: string; appointment_date?: string }, scope?: AssistedReferralScope) {
  return request<OnwardFollowUp[]>(`/${uuid}/versions/${version}/follow-up/`, update && {
    method: "POST", body: JSON.stringify(update),
  }, scope);
}
