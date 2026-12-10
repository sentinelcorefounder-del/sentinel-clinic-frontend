import { serverFetch } from "@/lib/server-api";
import FinanceNotice from "@/components/FinanceNotice";
import type { FinanceActionRequest, FinanceCapabilities, FinanceWallet, FinancialRecord } from "@/types/finance";
import CorrectionActions from "./CorrectionActions";
import PatientReceiptActions, { type PatientReceipt } from "./PatientReceiptActions";
import PrefundingReturnForm, { type PrefundingPool } from "./PrefundingReturnForm";

type ReceiptRecord = FinancialRecord & { payer_type: string; collector_type: string };

export default async function Page({ searchParams }: { searchParams: Promise<{ receipt_record?: string }> }) {
  const { receipt_record: receiptRecord } = await searchParams;
  const [requests, wallets, capabilities, pools]: [FinanceActionRequest[], FinanceWallet[], FinanceCapabilities, PrefundingPool[]] = await Promise.all([
    serverFetch("/api/finance/action-requests/"),
    serverFetch("/api/finance/wallets/"),
    serverFetch("/api/finance/capabilities/"),
    serverFetch("/api/finance/action-requests/prefunding-pools/"),
  ]);
  const roles = capabilities.internal_finance;
  const canReview = roles.can_operate || roles.can_approve || roles.can_administer;
  const records: ReceiptRecord[] = canReview ? await serverFetch("/api/finance/financial-records/") : [];
  const eligible = records.filter(record => record.payer_type === "patient" && record.collector_type === "sentinel");
  const selected = eligible.find(record => String(record.id) === receiptRecord);
  const receipts: PatientReceipt[] = selected ? await serverFetch(`/api/finance/financial-records/${selected.id}/patient-receipts/`) : [];

  return <div className="space-y-6">
    <div><h1 className="text-3xl font-bold">Refunds, reversals &amp; corrections</h1><p className="mt-1 text-slate-600">Request and independently approve compensating transactions.</p></div>
    <FinanceNotice tone="warning">The request maker cannot approve the same request. Historical ledger entries and captured payments remain unchanged.</FinanceNotice>
    <CorrectionActions requests={requests} wallets={wallets} capabilities={capabilities} />
    <PrefundingReturnForm pools={pools} canRequest={capabilities.can_request_corrections} />
    {canReview && <section className="space-y-4 rounded-2xl border bg-white p-5">
      <h2 className="text-xl font-semibold">Verified direct patient receipts</h2>
      <form className="flex flex-wrap items-end gap-2">
        <label>Assessment <select className="block rounded border p-2" name="receipt_record" defaultValue={selected?.id} required>
          <option value="">Select assessment</option>
          {eligible.map(record => <option key={record.id} value={record.id}>{record.encounter_id} · {record.patient_reference}</option>)}
        </select></label>
        <button className="rounded border px-3 py-2">Open receipt history</button>
      </form>
      {selected && <PatientReceiptActions key={selected.id} recordId={selected.id} currency={selected.currency}
        canSubmit={roles.can_operate && selected.status === "awaiting_payment"} canDecide={roles.can_approve} receipts={receipts} />}
    </section>}
  </div>;
}
