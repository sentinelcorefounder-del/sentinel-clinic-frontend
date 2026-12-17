import Link from "next/link";
import { serverFetch } from "@/lib/server-api";

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };
function valueOf(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] || "" : value || ""; }

export default async function OpsClinicsPage({ searchParams }: Props) {
  const params = (await searchParams) || {};
  const ordering = valueOf(params.ordering) || "name";
  const clinics = await serverFetch(`/api/ops/clinics/?ordering=${encodeURIComponent(ordering)}`);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold">Clinics</h1>
        <form className="flex w-full flex-wrap items-end gap-2 sm:w-auto sm:items-center">
          <label className="min-w-0 grow text-sm font-medium sm:grow-0">Sort
            <select name="ordering" defaultValue={ordering} className="block min-h-11 w-full rounded border px-3 py-2 text-sm sm:ml-2 sm:inline-block sm:min-h-0 sm:w-auto">
              <option value="name">Name A–Z</option><option value="-name">Name Z–A</option><option value="-created_at">Newest onboarded</option><option value="created_at">Oldest onboarded</option><option value="code">Clinic code A–Z</option>
            </select>
          </label>
          <button className="min-h-11 rounded bg-slate-950 px-4 py-2 sm:min-h-0 text-sm font-semibold text-white">Apply</button>
        </form>
      </div>
      <div className="bg-white rounded-xl shadow overflow-hidden">
        <table role="table" className="sentinel-mobile-table w-full text-sm"><thead role="rowgroup" className="bg-slate-100 text-left"><tr role="row"><th scope="col" role="columnheader" className="p-3">Code</th><th scope="col" role="columnheader" className="p-3">Clinic</th><th scope="col" role="columnheader" className="p-3">Email</th><th scope="col" role="columnheader" className="p-3">Onboarded</th><th scope="col" role="columnheader" className="p-3">Assigned Referrals</th><th scope="col" role="columnheader" className="p-3">Reports</th><th scope="col" role="columnheader" className="p-3">View</th></tr></thead>
          <tbody role="rowgroup">{clinics.map((c: any) => <tr role="row" key={c.id} className="border-t"><td role="cell" data-label="Code" className="p-3">{c.code}</td><td role="cell" data-label="Clinic" className="p-3">{c.name}</td><td role="cell" data-label="Email" className="p-3">{c.contact_email || "-"}</td><td role="cell" data-label="Onboarded" className="p-3">{c.created_at ? new Date(c.created_at).toLocaleDateString() : "-"}</td><td role="cell" data-label="Assigned referrals" className="p-3">{c.assigned_referrals}</td><td role="cell" data-label="Reports" className="p-3">{c.reports_count}</td><td role="cell" data-label="Manage" className="p-3"><Link href={`/ops/clinics/${c.id}`} className="inline-flex min-h-11 items-center text-blue-600 underline lg:inline lg:min-h-0">Open</Link></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
