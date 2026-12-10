import Link from "next/link";
import { serverFetch } from "@/lib/server-api";

type Grant = { id: number; clinic: string; branch: string; purpose: string; expires_at: string };
type Encounter = { encounter_id: string; encounter_date: string; programme: string; screening_status: string };
const endpoint = "/api/organizations/assisted-workspace/";

export default async function AssistedClinicsPage({ searchParams }: { searchParams: Promise<{ grant?: string }> }) {
  const { grant: selected } = await searchParams;
  const grants: Grant[] | null = await serverFetch(endpoint).catch(() => null);
  if (!grants) return <p role="alert">Assisted clinic access is unavailable for this account.</p>;
  if (selected) {
    const active = grants.find((grant) => String(grant.id) === selected);
    const workspace: { grant: Grant; encounters: Encounter[] } | null = active
      ? await serverFetch(`${endpoint}${active.id}/`).catch(() => null)
      : null;
    return <main className="space-y-4">
      <Link href="/ops/assisted-clinics" className="underline">Exit assisted workspace</Link>
      {workspace ? <>
        <header className="rounded border border-amber-300 bg-amber-50 p-4">
          <h1 className="text-xl font-bold">Assisted clinic workspace</h1>
          <p>{workspace.grant.clinic} · {workspace.grant.branch} · Read only</p>
          <p className="text-sm">{workspace.grant.purpose}</p>
        </header>
        <h2 className="font-semibold">Recent consented assessments</h2>
        {workspace.encounters.length ? <ul className="divide-y rounded border bg-white">
          {workspace.encounters.map((encounter) => <li key={encounter.encounter_id} className="p-3">
            {encounter.encounter_id} · {encounter.encounter_date} · {encounter.programme.replaceAll("_", " ")} · {encounter.screening_status}
          </li>)}
        </ul> : <p>No eligible assessments in this branch.</p>}
      </> : <p role="alert">This grant is unavailable or has expired.</p>}
    </main>;
  }
  return <main className="space-y-4">
    <h1 className="text-2xl font-bold">Assisted clinics</h1>
    {grants.length ? <ul className="divide-y rounded border bg-white">{grants.map((grant) => <li key={grant.id} className="p-3">
      <Link prefetch={false} className="font-semibold underline" href={`/ops/assisted-clinics?grant=${grant.id}`}>{grant.clinic} · {grant.branch}</Link>
      <p className="text-sm">{grant.purpose}</p>
    </li>)}</ul> : <p>No active clinic grants.</p>}
  </main>;
}
