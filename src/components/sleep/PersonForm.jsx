"use client";
/**
 * A person's name and optional relation (D51), for adding someone from a clip, in Settings
 * or during onboarding. Calls onSave({ name, relation }); the parent shows errors.
 */
import { useId, useState } from "react";
import { PERSON_INPUT_MAX, RELATION_CHOICES } from "../../hooks/sleep/viewText";

/**
 * @param {{ initial?: { name: string, relation: string|null }, onSave: Function,
 *   onCancel?: Function, saveText?: string, placeholder?: string }} props
 */
export default function PersonForm({ initial, onSave, onCancel, saveText = "Save", placeholder }) {
  const id = useId();
  const [name, setName] = useState(initial?.name ?? "");
  const [relation, setRelation] = useState(initial?.relation ?? null);
  const submit = (e) => {
    e.preventDefault();
    if (name.trim()) onSave({ name: name.trim(), relation });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <label className="sr-only" htmlFor={`${id}-name`}>
          Their name
        </label>
        <input
          id={`${id}-name`}
          value={name}
          maxLength={PERSON_INPUT_MAX}
          onChange={(e) => setName(e.target.value)}
          placeholder={placeholder || "Their name, e.g. Sam"}
          className="min-h-[44px] min-w-0 flex-1 border border-white/20 bg-transparent px-2"
        />
        <button type="submit" className="btn btn--small shrink-0 px-3" disabled={!name.trim()}>
          {saveText}
        </button>
        {onCancel && (
          <button type="button" className="btn btn--small shrink-0 px-3" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      <div role="group" aria-label="Who they are (optional)" className="flex flex-wrap gap-1.5">
        {RELATION_CHOICES.map((r) => (
          <button
            key={r.key}
            type="button"
            className="chip"
            aria-pressed={relation === r.key}
            onClick={() => setRelation((x) => (x === r.key ? null : r.key))}
          >
            {r.label}
          </button>
        ))}
      </div>
    </form>
  );
}
