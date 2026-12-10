"use client";
/** Night tags as toggle chips (07 "Each night", "Morning review"). */

/** @param {{ tags: { id: string, name: string }[], selected: string[],
 *   onToggle: (id: string) => void, label?: string }} props */
export default function TagChips({ tags, selected, onToggle, label = "Tags for tonight" }) {
  if (!tags.length) return null;
  return (
    <fieldset>
      <legend className="panel-label mb-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {tags.map((t) => (
          <button
            key={t.id}
            type="button"
            className="chip"
            aria-pressed={selected.includes(t.id)}
            onClick={() => onToggle(t.id)}
          >
            {t.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
