"use client";

import { useState } from "react";

type Pathway = "diabetic" | "targeted" | "ocular";
type Phrase = readonly [code: string, wording: string];

export const CLINICAL_WORDING_VERSION = "clinical-wording-v2";

const findings: readonly Phrase[] = [
  ["not_assessed", "This area was not assessed."],
  ["unable_to_assess", "This area could not be assessed."],
  ["inconclusive", "The recorded findings are inconclusive."],
];

const pathwayFindings: Record<Pathway, readonly Phrase[]> = {
  diabetic: [
    ["ungradable", "The retinal image is ungradable."],
    ["retinal_haemorrhage", "Retinal haemorrhage was observed."],
    ["retinal_exudate", "Retinal exudate was observed."],
    ["cotton_wool_spot", "A cotton-wool spot was observed."],
    ["macula_not_gradable", "The macula could not be graded from the available image."],
  ],
  targeted: [
    ["disc_haemorrhage", "Optic disc haemorrhage was observed."],
    ["rim_thinning_notching", "Optic disc rim thinning or notching was observed."],
    ["unreliable_field", "The recorded visual field was unreliable."],
    ["asymmetrical_cupping", "Asymmetrical optic-disc cupping was observed."],
    ["av_nicking", "Arteriovenous nicking was observed."],
    ["limited_fundus", "The available fundus image was significantly limited."],
  ],
  ocular: [
    ["disc_haemorrhage", "Optic disc haemorrhage was observed."],
    ["retinal_haemorrhage", "Retinal haemorrhage was observed."],
    ["unreliable_field", "The recorded visual field was unreliable."],
    ["anterior_not_examined", "The anterior segment was not examined."],
    ["tonometry_not_recorded", "An intraocular pressure measurement was not recorded."],
    ["oct_not_performed", "OCT was not performed."],
  ],
};

const management: Record<Pathway, readonly Phrase[]> = {
  diabetic: [
    ["surveillance", "Continue diabetic retinal surveillance under the established diabetic programme."],
    ["repeat_imaging", "Repeat retinal imaging."],
    ["ophthalmology", "Seek ophthalmology assessment."],
  ],
  targeted: [
    ["comprehensive_exam", "Arrange a comprehensive eye examination with an optometrist."],
    ["repeat_field", "Repeat visual-field testing to confirm reliability and reproducibility."],
    ["pressure_review", "Recheck intraocular pressure using an appropriate clinical method."],
  ],
  ocular: [
    ["ophthalmology", "Seek ophthalmology assessment."],
    ["urgent_ophthalmology", "Seek urgent ophthalmology assessment."],
    ["repeat_field", "Repeat visual-field testing to confirm reliability and reproducibility."],
  ],
};

export function appendClinicalWording(value: string, wording: string) {
  const prior = value.trimEnd();
  return prior ? `${prior}\n${wording}` : wording;
}

export default function ClinicalWordingPicker({ pathway, kind, disabled, onInsert }: {
  pathway: Pathway;
  kind: "finding" | "management";
  disabled: boolean;
  onInsert: (wording: string) => void;
}) {
  const [code, setCode] = useState("");
  const [eye, setEye] = useState("right");
  const options = kind === "finding" ? [...findings, ...pathwayFindings[pathway]] : management[pathway];
  const selected = options.find(([key]) => key === code);

  return (
    <fieldset disabled={disabled} data-wording-version={CLINICAL_WORDING_VERSION} className="flex flex-wrap items-end gap-2 rounded border p-2">
      <legend className="px-1 text-xs font-medium">
        {kind === "finding" ? "Insert a recorded finding" : "Insert a recommendation"}
      </legend>
      {kind === "finding" && (
        <select aria-label="Finding laterality" value={eye} onChange={(event) => setEye(event.target.value)} className="rounded border p-1 text-sm">
          <option value="right">Right eye (RE/OD)</option>
          <option value="left">Left eye (LE/OS)</option>
          <option value="both">Both eyes</option>
        </select>
      )}
      <select aria-label={kind === "finding" ? "Finding wording" : "Management wording"} value={code} onChange={(event) => setCode(event.target.value)} className="max-w-full rounded border p-1 text-sm">
        <option value="">Choose wording</option>
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
      <button type="button" disabled={!selected} className="rounded border px-2 py-1 text-sm disabled:opacity-50" onClick={() => {
        if (!selected) return;
        const prefix = eye === "right" ? "RE/OD" : eye === "left" ? "LE/OS" : "Both eyes";
        onInsert(kind === "finding" ? `${prefix}: ${selected[1]}` : selected[1]);
        setCode("");
      }}>Insert</button>
    </fieldset>
  );
}
