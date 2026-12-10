import { serverFetch } from "@/lib/server-api";
import Link from "next/link";

export default async function OpsDashboardPage() {
  const data = await serverFetch("/api/ops/dashboard/");

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Ops Dashboard</h1>

      {data.outstanding && <section className="mb-6 space-y-3">
        <h2 className="text-xl font-semibold">Outstanding clinical work</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Link href="/ops/reports?status=awaiting_ops"><Card title="Reports awaiting review" value={data.outstanding.report_reviews} /></Link>
          <Link href="/ops/reports?status=amendment_review"><Card title="Signed amendments awaiting review" value={data.outstanding.amendment_reviews} /></Link>
          <Link href="/ops/recalls"><Card title="Overdue recalls" value={data.outstanding.overdue_recalls} /></Link>
          <Link href="/ops/clinical-exceptions#urgent-onward"><Card title="Urgent onward referrals" value={data.outstanding.urgent_onward} /></Link>
          <Link href="/ops/clinical-exceptions#secure-delivery"><Card title="Secure emails not submitted" value={data.outstanding.pending_secure_delivery} /></Link>
        </div>
      </section>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card title="Patients" value={data.network.patients} />
        <Card title="Total Referrals" value={data.referrals.total} />
        <Card title="Matched Referrals" value={data.referrals.clinic_matched} />
        <Card title="Paid Payments" value={data.payments.paid} />
        <Card title="Pending Payments" value={data.payments.pending} />
        <Link href="/ops/payments"><Card title="Payment exceptions" value={data.payments.exception} /></Link>
        {!data.outstanding && <Card title="Diabetic reports awaiting Ops" value={data.reports.submitted_to_ops} />}
        <Card title="Clinics" value={data.network.clinics} />
        <Card title="Hospitals" value={data.network.hospitals} />
      </div>
    </div>
  );
}

function Card({ title, value }: { title: string; value: number }) {
  return (
    <div className="bg-white rounded-xl shadow p-6">
      <p className="text-sm text-slate-500">{title}</p>
      <p className="text-3xl font-bold mt-2">{value}</p>
    </div>
  );
}
