"use client";
/** Delete all data, typed to confirm (07 "Settings"; 01 "You can delete everything"). */
import { useState } from "react";
import { DELETE_WORD, confirmsDelete } from "../../hooks/sleep/viewText";
import { Status } from "./SettingsClips";

/** @param {{ s: any }} props  s = useSettings() */
export default function DeleteData({ s }) {
  const [text, setText] = useState("");
  const ok = confirmsDelete(text) && !s.recording;
  return (
    <section
      aria-labelledby="delete-h"
      className="flex flex-col gap-2 border border-red-400/25 p-3"
    >
      <h2 id="delete-h" className="panel-label text-red-200/80">
        Delete all data
      </h2>
      <p className="text-xs text-white/60">
        Every night, clip, label and tag on this device. To delete one night, open its report.
        {s.recording && " Stop tonight's recording first."}
      </p>
      <label className="flex flex-col gap-1 text-xs text-white/70">
        Type &quot;{DELETE_WORD}&quot; to confirm
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          className="min-h-[44px] border border-white/20 bg-transparent px-2 text-sm"
        />
      </label>
      <button
        type="button"
        className="btn btn--danger"
        disabled={!ok}
        onClick={async () => {
          await s.deleteAll();
          setText("");
        }}
      >
        Delete everything
      </button>
      <Status st={s.status.delete} />
    </section>
  );
}
