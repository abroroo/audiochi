"use client";
/** Night tags and a short note (07 "Morning review"), saved on change / on blur. */
import { useEffect, useState } from "react";
import TagChips from "./TagChips";

/** @param {{ tags: any[], selected: string[], notes: string, onToggle: Function,
 *   onSaveNotes: (t: string) => void }} props */
export default function NightNotes({ tags, selected, notes, onToggle, onSaveNotes }) {
  const [text, setText] = useState(notes);
  useEffect(() => setText(notes), [notes]);
  return (
    <section aria-label="Tags and notes" className="flex flex-col gap-3">
      <TagChips tags={tags} selected={selected} onToggle={onToggle} label="Tags for this night" />
      <label className="flex flex-col gap-1">
        <span className="panel-label">Notes</span>
        <textarea
          value={text}
          maxLength={500}
          rows={2}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => text !== notes && onSaveNotes(text)}
          className="min-h-[44px] border border-white/15 bg-transparent p-2 text-sm"
          placeholder="Anything worth remembering"
        />
      </label>
    </section>
  );
}
