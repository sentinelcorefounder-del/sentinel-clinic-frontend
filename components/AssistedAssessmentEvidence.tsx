import { resolveApiAssetUrl } from "@/lib/api-asset-url";
import { eyeDisplayLabel, eyeDisplayOrder } from "@/lib/laterality";
import type { OcularInvestigation } from "@/types/encounter";
import type { ImageUpload } from "@/types/upload";

export type EvidencePhoto = Pick<ImageUpload, "id" | "image_type" | "eye_laterality"> & {
  ai_analysis?: {
    provider: string;
    status: string;
    prediction?: string;
    severity?: string;
    quality?: string;
    message?: string;
    disclaimer?: string;
  };
};

export type OcularFinding = {
  supporting_findings: string[];
  suggested_urgency?: string;
  limitations?: string[];
  completed_at?: string;
};

type Investigation = Pick<OcularInvestigation, "id" | "investigation_type" | "laterality" | "test_type" | "original_filename">;

function FundusEvidence({ photo, root }: { photo: EvidencePhoto; root: string }) {
  const url = resolveApiAssetUrl(`${root}/fundus/${photo.id}/`);
  const ai = photo.ai_analysis;
  return (
    <div className="space-y-2">
      <a href={url} target="_blank" rel="noreferrer" className="block underline">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} loading="lazy" alt={`Fundus photograph · ${eyeDisplayLabel(photo.eye_laterality)}`} className="w-full rounded border" />
        Open full-size photograph
      </a>
      {ai && <details className="break-words rounded border p-2 text-sm">
        <summary>Recorded {ai.provider === "sentinel" ? "Sentinel AI" : "external AI"} findings</summary>
        <p>{[ai.status, ai.prediction, ai.severity, ai.quality].filter(Boolean).join(" · ")}</p>
        {ai.message && <p>{ai.message}</p>}
        {ai.disclaimer && <p>{ai.disclaimer}</p>}
      </details>}
    </div>
  );
}

export default function AssistedAssessmentEvidence({ root, photos, investigations, ocularFindings }: {
  root: string;
  photos: EvidencePhoto[];
  investigations: Investigation[];
  ocularFindings: OcularFinding[];
}) {
  const orderedInvestigations = [...investigations].sort((a, b) => eyeDisplayOrder(a.laterality) - eyeDisplayOrder(b.laterality));

  return (
    <section className="space-y-3 rounded border bg-white p-4" aria-labelledby="assisted-evidence">
      <h2 id="assisted-evidence" className="text-lg font-semibold">Clinical evidence</h2>
      <p className="text-sm">Open an image to enlarge or zoom using your browser. PDF attachments are selected separately in the report.</p>
      <div className="grid grid-cols-2 gap-3">
        {(["right", "left"] as const).map((eye) => {
          const eyePhotos = photos.filter(photo => photo.eye_laterality === eye);
          return <div key={eye} className="min-w-0 space-y-2">
            <h3 className="font-medium">{eyeDisplayLabel(eye)}</h3>
            {!eyePhotos.length && <p className="text-sm">No photograph recorded.</p>}
            {eyePhotos.map(photo => <FundusEvidence key={photo.id} photo={photo} root={root} />)}
          </div>;
        })}
      </div>
      {photos.filter(photo => !["right", "left"].includes(photo.eye_laterality)).map(photo => (
        <div key={photo.id}><p>{eyeDisplayLabel(photo.eye_laterality)}</p><FundusEvidence photo={photo} root={root} /></div>
      ))}
      <h3 className="font-medium">Investigations</h3>
      {orderedInvestigations.length ? <ul className="space-y-2">{orderedInvestigations.map(item => (
        <li key={item.id}>
          <a href={resolveApiAssetUrl(`${root}/investigations/${item.id}/`)} target="_blank" rel="noreferrer" className="break-words underline">
            {item.investigation_type.replaceAll("_", " ")} · {eyeDisplayLabel(item.laterality)} · {item.original_filename || item.test_type || "Open investigation"}
          </a>
        </li>
      ))}</ul> : <p className="text-sm">No investigations recorded.</p>}
      {ocularFindings.map((review, index) => (
        <details key={index} className="rounded border p-2">
          <summary>Recorded ocular AI review{review.completed_at ? ` · ${review.completed_at.slice(0, 10)}` : ""}</summary>
          {(review.supporting_findings || []).map((finding, item) => <p key={item}>{finding}</p>)}
          {review.suggested_urgency && <p>Suggested urgency: {review.suggested_urgency}</p>}
          {(review.limitations || []).map((limitation, item) => <p key={item}>{limitation}</p>)}
        </details>
      ))}
    </section>
  );
}
