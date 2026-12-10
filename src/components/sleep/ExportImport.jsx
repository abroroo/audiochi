"use client";
/** Export all nights as one JSON file; import one back (06 "Export and import"). */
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
        The export has every night&apos;s numbers, labels and tags, not the audio clips.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn" onClick={s.exportData}>
          Export
        </button>
        <button type="button" className="btn" onClick={() => file.current?.click()}>
          Import…
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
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
