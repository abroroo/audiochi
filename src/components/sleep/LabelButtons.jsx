"use client";
/**
 * Who or what was it (12 M3 "Added after review", D51): Me, each person in the room by name,
 * "+ Someone" to add a person right here, Not this, and Something else… with a name. Stored
 * now; the app learns from them later (M5). Undo clears it.
 */
import { useState } from "react";
import PersonForm from "./PersonForm";

const BTN = "btn btn--small btn--primary px-1";

/**
 * @param {{ row: any, people: { id: string, name: string }[], onLabel: Function,
 *   onUnlabel: Function, onAddPerson: Function, error?: string|null }} props
 *   onLabel(row, verdict, relabel, personId); onAddPerson(row, { name, relation }) adds the
 *   person and labels the clip with them, resolving true when it worked
 */
export default function LabelButtons(props) {
  const { row, people = [], onLabel, onUnlabel, onAddPerson, error } = props;
  const [open, setOpen] = useState(null); // null | "thing" | "person"
  const [name, setName] = useState(row.relabel || "");
  const toggle = (what) => setOpen((x) => (x === what ? null : what));
  const saveThing = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onLabel(row, "other", name.trim(), null);
    setOpen(null);
  };
  const addPerson = async (p) => {
    if (await onAddPerson(row, p)) setOpen(null);
  };
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={`Label the ${row.clsLabel.toLowerCase()} at ${row.time}`}
        className="grid grid-cols-2 gap-1 sm:grid-cols-4"
      >
        <button
          type="button"
          className={BTN}
          aria-pressed={row.verdict === "me"}
          onClick={() => onLabel(row, "me", null, null)}
        >
          Me
        </button>
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`${BTN} truncate`}
            aria-pressed={row.verdict === "partner" && row.personId === p.id}
            onClick={() => onLabel(row, "partner", null, p.id)}
          >
            {p.name}
          </button>
        ))}
        {onAddPerson && (
          <button
            type="button"
            className={BTN}
            aria-expanded={open === "person"}
            onClick={() => toggle("person")}
          >
            + Someone
          </button>
        )}
        <button
          type="button"
          className={BTN}
          aria-pressed={row.verdict === "notThis"}
          onClick={() => onLabel(row, "notThis", null, null)}
        >
          Not this
        </button>
        <button
          type="button"
          className={BTN}
          aria-pressed={row.verdict === "other"}
          aria-expanded={open === "thing"}
          onClick={() => toggle("thing")}
        >
          {row.verdict === "other" && row.relabel ? row.relabel : "Something else…"}
        </button>
      </div>
      {open === "person" && (
        <PersonForm saveText="Add" onSave={addPerson} onCancel={() => setOpen(null)} />
      )}
      {open === "person" && error && <p className="text-xs text-amber-200/90">{error}</p>}
      {open === "thing" && (
        <form onSubmit={saveThing} className="flex gap-2">
          <label className="sr-only" htmlFor={`name-${row.id}`}>
            What was it?
          </label>
          <input
            id={`name-${row.id}`}
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="It was… (fan, dog, door)"
            className="min-h-[44px] min-w-0 flex-1 border border-white/20 bg-transparent px-2"
          />
          <button type="submit" className="btn btn--small" disabled={!name.trim()}>
            Save
          </button>
        </form>
      )}
      {row.verdict && (
        <p className="flex items-center justify-between text-xs text-white/55">
          <span>Labelled: {row.verdictText}</span>
          <button
            type="button"
            className="btn btn--small border-transparent"
            onClick={() => onUnlabel(row)}
          >
            Undo
          </button>
        </p>
      )}
    </div>
  );
}
