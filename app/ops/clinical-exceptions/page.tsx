import Link from "next/link";
import { serverFetch } from "@/lib/server-api";

type UrgentReferral = {
  referral_uuid: string; referral_reference: string; encounter__encounter_id: string;
  originating_clinic__name: string; current_version__urgency: string; lifecycle: string; follow_up: string | null;
};
type Delivery = { id: number; encounter__encounter_id: string; clinic__name: string; pathway: string; email_failed: boolean };
const reportLink = (encounter: string) => `/ops/reports?status=all&search=${encodeURIComponent(encounter)}`;

export default async function ClinicalExceptionsPage() {
  const data: { urgent_onward: UrgentReferral[]; secure_delivery: Delivery[] } | null =
    await serverFetch("/api/ops/clinical-exceptions/").catch(() => null);
  if (!data) return <p role="alert">Clinical exceptions are unavailable for this account.</p>;
  return <main className="space-y-6">
    <h1 className="text-2xl font-bold">Clinical exceptions</h1>
    <section id="urgent-onward" className="space-y-3">
      <h2 className="text-lg font-semibold">Urgent onward referrals</h2>
      {data.urgent_onward.length ? <ul className="divide-y rounded border bg-white">
        {data.urgent_onward.map((item) => <li className="p-4" key={item.referral_uuid}>
          <p className="font-semibold">{item.referral_reference}</p>
          <p className="text-sm">{item.originating_clinic__name} · <span className="capitalize">{item.current_version__urgency}</span>
            {" · "}{(item.follow_up || item.lifecycle).replaceAll("_", " ")}</p>
          <Link className="text-sm underline" href={reportLink(item.encounter__encounter_id)}>
            Reports for {item.encounter__encounter_id}
          </Link>
        </li>)}
      </ul> : <p>No outstanding urgent onward referrals.</p>}
    </section>
    <section id="secure-delivery" className="space-y-3">
      <h2 className="text-lg font-semibold">Secure emails not submitted</h2>
      {data.secure_delivery.length ? <ul className="divide-y rounded border bg-white">
        {data.secure_delivery.map((item) => <li className="p-4" key={item.id}>
          <p className="font-semibold">{item.clinic__name} · <span className="capitalize">{item.pathway}</span></p>
          <p className="text-sm">{item.email_failed ? "Email submission failed" : "Awaiting email submission"}</p>
          <Link className="text-sm underline" href={reportLink(item.encounter__encounter_id)}>
            Reports for {item.encounter__encounter_id}
          </Link>
        </li>)}
      </ul> : <p>No active links awaiting email submission.</p>}
    </section>
  </main>;
}
