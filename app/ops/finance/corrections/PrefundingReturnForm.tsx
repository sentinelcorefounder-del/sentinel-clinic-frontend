"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { financeWrite } from "@/lib/finance-api";

export type PrefundingPool = {
  id: number;
  wallet: number;
  currency: string;
  organization: string;
  reference: string;
  available: string | null;
  blocker: string;
};

export default function PrefundingReturnForm({ pools, canRequest }: { pools: PrefundingPool[]; canRequest: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const available = pools.filter(pool => pool.available !== null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const pool = available.find(item => String(item.id) === data.get("credit"));
    if (!pool) return;
    setBusy(true);
    setMessage("");
    try {
      await financeWrite("/api/finance/action-requests/", "POST", {
        action_type: "prefunding_return", wallet: pool.wallet, related_entry: pool.id,
        amount: data.get("amount"), reason: data.get("reason"),
        external_reference: data.get("reference"), idempotency_key: crypto.randomUUID(),
      });
      setMessage("Return submitted for independent approval.");
      form.reset();
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to request the return.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="space-y-3 rounded-2xl border bg-white p-5">
    <h2 className="text-xl font-semibold">Unused Treasury prefunding returns</h2>
    {canRequest && available.length > 0 && <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
      <label>Original funding credit <select name="credit" className="block rounded border p-2" required defaultValue="">
        <option value="" disabled>Select credit</option>
        {available.map(pool => <option key={pool.id} value={pool.id}>
          {pool.organization} · {pool.reference || `Ledger ${pool.id}`} · {pool.currency} {pool.available} available
        </option>)}
      </select></label>
      <label>Return amount <input name="amount" type="number" min="0.01" step="0.01" className="block rounded border p-2" required /></label>
      <label>Reference <input name="reference" maxLength={120} className="block rounded border p-2" required /></label>
      <label>Reason <input name="reason" className="block rounded border p-2" required /></label>
      <button disabled={busy} className="w-fit rounded bg-blue-700 px-3 py-2 text-white">Request return</button>
    </form>}
    {pools.length === 0 && <p>No unused Treasury prefunding pools.</p>}
    {pools.filter(pool => pool.blocker).map(pool => <p key={pool.id} className="text-sm">
      {pool.organization} · {pool.reference || `Ledger ${pool.id}`} · {pool.blocker}
    </p>)}
    {message && <p role="status">{message}</p>}
  </section>;
}
