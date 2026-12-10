"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { downloadFinanceFile, financeWrite, financeWriteForm } from "@/lib/finance-api";

export type PatientReceipt = {
  id: number;
  status: string;
  receipt: { reference: string; amount: string; currency: string; received_date: string; evidence_description: string };
  submitted_by: number;
  decision_reason: string;
};

export default function PatientReceiptActions({ recordId, currency, canSubmit, canDecide, receipts }: {
  recordId: number;
  currency: string;
  canSubmit: boolean;
  canDecide: boolean;
  receipts: PatientReceipt[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const root = `/api/finance/financial-records/${recordId}`;

  async function run(action: () => Promise<unknown>, success = "") {
    setBusy(true);
    setMessage("");
    try {
      await action();
      if (success) {
        setMessage(success);
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Receipt action failed.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("currency", currency);
    void run(() => financeWriteForm(`${root}/submit-patient-receipt/`, form), "Receipt submitted for independent approval.");
  }

  return <div className="space-y-4">
    {canSubmit && !receipts.some(item => item.status === "pending") && <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
      <label>Amount ({currency}) <input className="block rounded border p-2" name="amount" type="number" step="0.01" min="0.01" required /></label>
      <label>Date received <input className="block rounded border p-2" name="received_date" type="date" required /></label>
      <label>Method <select className="block rounded border p-2" name="method"><option value="bank_transfer">Bank transfer</option><option value="pos">Sentinel POS</option></select></label>
      <label>External reference <input className="block rounded border p-2" name="reference" minLength={6} maxLength={120} required /></label>
      <label>Evidence description <textarea className="block rounded border p-2" name="evidence_description" minLength={12} maxLength={2000} required /></label>
      <label>Evidence file <input className="block rounded border p-2" name="evidence" type="file" required /></label>
      <button className="w-fit rounded bg-blue-700 px-3 py-2 text-white" disabled={busy}>Submit receipt</button>
    </form>}
    {message && <p role="status">{message}</p>}
    {receipts.map(item => <article className="space-y-2 rounded border p-4" key={item.id}>
      <p className="font-medium">{item.receipt.currency} {item.receipt.amount} · {item.receipt.reference} · {item.status}</p>
      <p>{item.receipt.received_date} · {item.receipt.evidence_description}</p>
      {item.decision_reason && <p>{item.decision_reason}</p>}
      <button disabled={busy} className="underline" onClick={() => void run(() => downloadFinanceFile(`${root}/patient-receipts/${item.id}/evidence/`, "receipt-evidence"))}>Download submitted evidence</button>
      {canDecide && item.status === "pending" && <form className="space-y-2" onSubmit={event => {
        event.preventDefault();
        const reason = new FormData(event.currentTarget).get("reason");
        void run(() => financeWrite(`${root}/verify-patient-receipt/`, "POST", { receipt_id: item.id, decision: "reject", reason }), "Receipt rejected.");
      }}>
        <button type="button" className="rounded bg-green-700 px-3 py-2 text-white" disabled={busy} onClick={() => void run(
          () => financeWrite(`${root}/verify-patient-receipt/`, "POST", { receipt_id: item.id, decision: "approve" }), "Verified receipt posted.",
        )}>Approve and post</button>
        <label className="block">Rejection reason <input className="rounded border p-2" name="reason" required /></label>
        <button className="rounded border px-3 py-2" disabled={busy}>Reject receipt</button>
      </form>}
    </article>)}
  </div>;
}
