"use client";
/**
 * Who or what was it (12 M3 "Added after review"): Me / Partner / Not this / Something
 * else… with a name. Stored now; the app learns from them later (M5). Undo clears it.
 */
import { useState } from "react";

const VERDICTS = [
  { key: "me", text: "Me" },
  { key: "partner", text: "Partner" },
  { key: "notThis", text: "Not this" },
];

/** @param {{ row: any, onLabel: Function, onUnlabel: Function }} props */
export default function LabelButtons({ row, onLabel, onUnlabel }) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(row.relabel || "");
  const save = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onLabel(row, "other", name.trim());
    setNaming(false);
  };
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={`Label the ${row.clsLabel.toLowerCase()} at ${row.time}`}
        className="grid grid-cols-2 gap-1 sm:grid-cols-4"
      >
        {VERDICTS.map((v) => (
          <button
            key={v.key}
            type="button"
            className="btn btn--small btn--primary px-1"
            aria-pressed={row.verdict === v.key}
            onClick={() => onLabel(row, v.key, null)}
          >
            {v.text}
          </button>
        ))}
        <button
          type="button"
          className="btn btn--small btn--primary px-1"
          aria-pressed={row.verdict === "other"}
          aria-expanded={naming}
          onClick={() => setNaming((x) => !x)}
        >
          {row.verdict === "other" && row.relabel ? row.relabel : "Something else…"}
        </button>
      </div>
      {naming && (
        <form onSubmit={save} className="flex gap-2">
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
