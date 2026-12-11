import Link from "next/link";
import { serverFetch } from "@/lib/server-api";

type UrgentReferral = {
  referral_uuid: string; referral_reference: string; encounter__encounter_id: string;
  encounter__encounter_date: string;
  originating_clinic__name: string; current_version__urgency: string; lifecycle: string; follow_up: string | null;
  appointment_date: string | null;
};
type Delivery = { id: number; encounter__encounter_id: string; encounter__encounter_date: string; clinic__name: string; pathway: string; email_failed: boolean };
type Pagination = { page: number; pages: number; count: number };
type Filters = Partial<Record<"search" | "from_date" | "to_date" | "appointment_before" | "referral_page" | "delivery_page", string>>;
const reportLink = (encounter: string) => `/ops/reports?status=all&search=${encodeURIComponent(encounter)}`;

export default async function ClinicalExceptionsPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["search", "from_date", "to_date", "appointment_before", "referral_page", "delivery_page"] as const) {
    if (filters[key]) query.set(key, filters[key]);
  }
  const data: {
    urgent_onward: UrgentReferral[]; secure_delivery: Delivery[];
    referral_pagination: Pagination; delivery_pagination: Pagination;
  } | null = await serverFetch(`/api/ops/clinical-exceptions/?${query}`).catch(() => null);
  if (!data) return <p role="alert">Clinical exceptions are unavailable for this account.</p>;
  return <main className="space-y-6">
    <h1 className="text-2xl font-bold">Clinical exceptions</h1>
    <form className="flex flex-wrap items-end gap-3 rounded border bg-white p-4" action="/ops/clinical-exceptions">
      <label>Assessment from <input type="date" name="from_date" defaultValue={filters.from_date} className="block rounded border p-2" /></label>
      <label>Assessment to <input type="date" name="to_date" defaultValue={filters.to_date} className="block rounded border p-2" /></label>
      <label>Referral booked before <input type="date" name="appointment_before" defaultValue={filters.appointment_before} className="block rounded border p-2" /></label>
      <label>Clinic or reference <input name="search" defaultValue={filters.search} maxLength={120} className="block rounded border p-2" /></label>
      <button className="rounded bg-slate-900 px-4 py-2 text-white">Filter</button>
      <Link className="px-2 py-2 underline" href="/ops/clinical-exceptions">Clear</Link>
    </form>
    <section id="urgent-onward" className="space-y-3">
      <h2 className="text-lg font-semibold">Urgent onward referrals</h2>
      {data.urgent_onward.length ? <ul className="divide-y rounded border bg-white">
        {data.urgent_onward.map((item) => <li className="p-4" key={item.referral_uuid}>
          <p className="font-semibold">{item.referral_reference}</p>
          <p className="text-sm">{item.originating_clinic__name} · {item.encounter__encounter_date} · <span className="capitalize">{item.current_version__urgency}</span>
            {" · "}{(item.follow_up || item.lifecycle).replaceAll("_", " ")}</p>
          {item.appointment_date && <p className="text-sm">Appointment date {item.appointment_date}</p>}
          <Link className="text-sm underline" href={reportLink(item.encounter__encounter_id)}>
            Reports for {item.encounter__encounter_id}
          </Link>
        </li>)}
      </ul> : <p>{filters.appointment_before ? "No dated urgent referrals awaiting attendance before the chosen date." : "No outstanding urgent onward referrals."}</p>}
      <QueuePagination pagination={data.referral_pagination} param="referral_page" anchor="urgent-onward" query={query} />
    </section>
    <section id="secure-delivery" className="space-y-3">
      <h2 className="text-lg font-semibold">Secure emails not submitted</h2>
      {data.secure_delivery.length ? <ul className="divide-y rounded border bg-white">
        {data.secure_delivery.map((item) => <li className="p-4" key={item.id}>
          <p className="font-semibold">{item.clinic__name} · {item.encounter__encounter_date} · <span className="capitalize">{item.pathway}</span></p>
          <p className="text-sm">{item.email_failed ? "Email submission failed" : "Awaiting email submission"}</p>
          <Link className="text-sm underline" href={reportLink(item.encounter__encounter_id)}>
            Reports for {item.encounter__encounter_id}
          </Link>
        </li>)}
      </ul> : <p>No active links awaiting email submission.</p>}
      <QueuePagination pagination={data.delivery_pagination} param="delivery_page" anchor="secure-delivery" query={query} />
    </section>
  </main>;
}

function QueuePagination({ pagination, param, anchor, query }: {
  pagination: Pagination; param: string; anchor: string; query: URLSearchParams;
}) {
  const href = (page: number) => {
    const next = new URLSearchParams(query);
    next.set(param, String(page));
    return `/ops/clinical-exceptions?${next}#${anchor}`;
  };
  if (!pagination.count) return null;
  return <nav aria-label={anchor === "urgent-onward" ? "Urgent referral pages" : "Delivery exception pages"} className="flex items-center gap-4 text-sm">
    {pagination.page > 1 && <Link className="underline" href={href(pagination.page - 1)}>Previous</Link>}
    <span>{pagination.count} results · Page {pagination.page} of {pagination.pages}</span>
    {pagination.page < pagination.pages && <Link className="underline" href={href(pagination.page + 1)}>Next</Link>}
  </nav>;
}
