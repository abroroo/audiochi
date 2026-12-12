"use client";
/**
 * Settings › Tags (07 "Settings"): add a tag, rename one in place, archive it (hidden when
 * starting a night, kept on old nights and in trends) or restore it.
 */
import { useState } from "react";
import useTagsManager from "../../hooks/sleep/useTagsManager";
import { Status } from "./SettingsClips";
import TagRow from "./TagRow";

export default function TagsManager() {
  const m = useTagsManager();
  const [name, setName] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const add = async (e) => {
    e.preventDefault();
    if (await m.add(name)) setName("");
  };
  return (
    <section aria-labelledby="tags-h" className="flex flex-col gap-3">
      <h2 id="tags-h" className="panel-label">
        Tags
      </h2>
      <p className="-mt-1 text-xs text-white/55">
        Tags mark what was different about a night. Trends compare nights with and without each one.
      </p>
      {!m.tags ? (
        <div className="skeleton h-28" aria-label="Loading tags" />
      ) : (
        <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {m.tags.active.map((t) => (
            <TagRow key={t.id} tag={t} max={m.max} onRename={m.rename} onArchive={m.archive} />
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex gap-2">
        <label className="sr-only" htmlFor="tag-new">
          New tag name
        </label>
        <input
          id="tag-new"
          type="text"
          value={name}
          maxLength={m.max}
          onChange={(e) => setName(e.target.value)}
          placeholder="New tag, e.g. Late screen"
          className="min-h-[44px] min-w-0 flex-1 border border-white/20 bg-[var(--panel)] px-3"
        />
        <button type="submit" className="btn shrink-0 px-4">
          Add
        </button>
      </form>
      <Status st={m.status} />
      {m.tags?.archived.length > 0 && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            className="chip self-start"
            aria-expanded={showArchived}
            onClick={() => setShowArchived((v) => !v)}
          >
            Archived ({m.tags.archived.length})
          </button>
          {showArchived && (
            <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {m.tags.archived.map((t) => (
                <li key={t.id} className="flex min-h-[48px] items-center justify-between gap-2">
                  <span className="truncate text-sm text-white/60">{t.name}</span>
                  <button type="button" className="btn btn--small" onClick={() => m.restore(t.id)}>
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
