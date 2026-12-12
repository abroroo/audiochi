"use client";
/** One tag in the tags manager: its name, Rename (edit in place) and Archive. */
import { useState } from "react";

/**
 * @param {{ tag: { id: string, name: string, kind: string }, max: number,
 *   onRename: (id: string, name: string) => Promise<boolean>,
 *   onArchive: (id: string) => Promise<boolean> }} props
 */
export default function TagRow({ tag, max, onRename, onArchive }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(tag.name);
  if (editing) {
    return (
      <li className="py-2">
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onRename(tag.id, name)) setEditing(false);
          }}
        >
          <input
            type="text"
            aria-label={`New name for ${tag.name}`}
            value={name}
            maxLength={max}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            className="min-h-[44px] min-w-0 flex-1 border border-white/20 bg-[var(--panel)] px-3"
          />
          <button type="submit" className="btn btn--small btn--accent">
            Save
          </button>
          <button
            type="button"
            className="btn btn--small"
            onClick={() => {
              setName(tag.name);
              setEditing(false);
            }}
          >
            Cancel
          </button>
        </form>
      </li>
    );
  }
  return (
    <li className="flex min-h-[48px] items-center justify-between gap-2">
      <span className="min-w-0 truncate text-sm">
        {tag.name}
        {tag.kind && <span className="ml-2 text-xs text-white/45">{tag.kind}</span>}
      </span>
      <span className="flex shrink-0 gap-2">
        <button
          type="button"
          className="btn btn--small"
          aria-label={`Rename ${tag.name}`}
          onClick={() => setEditing(true)}
        >
          Rename
        </button>
        <button
          type="button"
          className="btn btn--small"
          aria-label={`Archive ${tag.name}`}
          onClick={() => onArchive(tag.id)}
        >
          Archive
        </button>
      </span>
    </li>
  );
}
