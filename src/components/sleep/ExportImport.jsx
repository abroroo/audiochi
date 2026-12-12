"use client";
/**
 * Export all nights as one JSON file, or a ZIP that also holds the audio clips still on the
 * phone; import either back (06 "Export and import").
 */
import { useRef } from "react";
import { Status } from "./SettingsClips";

/** @param {{ s: any }} props  s = useSettings() */
export default function ExportImport({ s }) {
  const file = useRef(null);
  return (
    <section aria-labelledby="data-h" className="flex flex-col gap-2">
      <h2 id="data-h" className="panel-label">
        Backup
      </h2>
      <p className="text-xs text-white/55">
        JSON has every night&apos;s numbers, labels and tags. ZIP adds the audio clips, so it is
        bigger; clips may hold voices, so share it with care.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn" onClick={() => s.exportData("json")}>
          Export JSON
        </button>
        <button type="button" className="btn" onClick={() => s.exportData("zip")}>
          Export ZIP with clips
        </button>
        <button type="button" className="btn col-span-2" onClick={() => file.current?.click()}>
          Import JSON or ZIP…
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="application/json,.json,application/zip,.zip"
        className="hidden"
        aria-label="Import file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) s.importData(f);
        }}
      />
      <Status st={s.status.export} />
      <Status st={s.status.import} />
    </section>
  );
}
