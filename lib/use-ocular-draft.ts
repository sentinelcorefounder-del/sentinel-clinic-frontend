"use client";

import { useState } from "react";

type Edit = { original: unknown; value: unknown };
type Edits = Record<string, Edit>;

function same(left: unknown, right: unknown) {
  return Object.is(left, right) || JSON.stringify(left) === JSON.stringify(right);
}

export function useOcularDraft<T extends Record<string, unknown>>(saved: T) {
  const [edits, setEdits] = useState<Edits>({});
  const apply = (changes: Edits) => ({
    ...saved,
    ...Object.fromEntries(Object.entries(changes).map(([field, edit]) => [field, edit.value])),
  }) as T;
  const form = apply(edits);
  const conflicts = Object.keys(edits).filter((field) =>
    !same(saved[field], edits[field].original) && !same(saved[field], edits[field].value)
  );
  const patch = Object.fromEntries(Object.entries(edits)
    .filter(([field, edit]) => !same(saved[field], edit.value))
    .map(([field, edit]) => [field, edit.value]));

  function setForm(update: (current: T) => T) {
    setEdits((current) => {
      const next = update(apply(current));
      const result = { ...current };
      for (const [field, value] of Object.entries(next)) {
        if (same(value, saved[field])) delete result[field];
        else if (!same(value, current[field]?.value)) {
          result[field] = { original: current[field] ? current[field].original : saved[field], value };
        }
      }
      return result;
    });
  }

  function acknowledge(submitted: Record<string, unknown>) {
    setEdits((current) => Object.fromEntries(
      Object.entries(current).filter(([field, edit]) => !same(submitted[field], edit.value))
    ));
  }

  function resolveConflicts(keepLocal: boolean) {
    setEdits((current) => {
      const next = { ...current };
      for (const field of conflicts) {
        if (keepLocal) next[field] = { original: saved[field], value: current[field].value };
        else delete next[field];
      }
      return next;
    });
  }

  return { form, setForm, patch, conflicts, acknowledge, resolveConflicts };
}
