import type { FindingsCatalogue, StructuredFindings } from "@/types/encounter";

export default function StructuredFindingsFields({ catalogue, findings, disabled, onChange, onInsertSummary, insertLabel = "Insert selected findings into the impression" }: {
  catalogue: FindingsCatalogue;
  findings: StructuredFindings;
  disabled: boolean;
  onChange: (findings: StructuredFindings) => void;
  onInsertSummary: (wording: string) => void;
  insertLabel?: string;
}) {
  function selectFinding(scope: string, category: string, code: string) {
    const selections = { ...findings[scope] };
    if (code) selections[category] = code;
    else delete selections[category];
    const next = { ...findings };
    if (Object.keys(selections).length) next[scope] = selections;
    else delete next[scope];
    onChange(next);
  }

  const wording = catalogue.scopes.flatMap(([scope, label]) =>
    catalogue.categories.flatMap(([category, title, choices]) => {
      const choice = choices.find(([code]) => code === findings[scope]?.[category]);
      return choice ? [`${label} · ${title}: ${choice[1]}`] : [];
    }),
  ).join("\n");

  return <details className="rounded-lg border p-4">
    <summary className="cursor-pointer font-semibold">Structured clinical findings</summary>
    <div className="mt-3 grid gap-3 md:grid-cols-3">
      {catalogue.scopes.map(([scope, label]) => (
        <fieldset key={scope} disabled={disabled} className="space-y-2 rounded border p-3">
          <legend className="px-1 text-sm font-semibold">{label}</legend>
          {catalogue.categories.map(([category, title, choices]) => {
            const conflicts = scope === "both"
              ? findings.right?.[category] || findings.left?.[category]
              : findings.both?.[category];
            return <label key={category} className="block text-sm">
              {title}
              <select className="mt-1 w-full rounded border p-1" disabled={Boolean(conflicts)}
                value={findings[scope]?.[category] ?? ""}
                onChange={(event) => selectFinding(scope, category, event.target.value)}>
                <option value="">{conflicts ? "Recorded in another eye section" : "No selection"}</option>
                {choices.map(([code, wording]) => <option key={code} value={code}>{wording}</option>)}
              </select>
            </label>;
          })}
        </fieldset>
      ))}
    </div>
    <button type="button" disabled={disabled || !wording} onClick={() => onInsertSummary(wording)}
      className="mt-3 rounded border px-2 py-1 text-sm disabled:opacity-50">
      {insertLabel}
    </button>
  </details>;
}
