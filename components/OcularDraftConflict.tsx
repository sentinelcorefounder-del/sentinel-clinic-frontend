export default function OcularDraftConflict({ fields, resolve }: {
  fields: string[];
  resolve: (keepLocal: boolean) => void;
}) {
  if (!fields.length) return null;
  return (
    <div role="alert" className="space-y-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm">
      <p>Saved changes overlap with your edits to {fields.map((field) => field.replaceAll("_", " ")).join(", ")}.</p>
      <button type="button" className="mr-3 underline" onClick={() => resolve(true)}>Keep my edits</button>
      <button type="button" className="underline" onClick={() => resolve(false)}>Use saved values</button>
    </div>
  );
}
