"use client";
/**
 * Settings (07 "Settings"): retention days, keep talk clips, storage usage and persistence,
 * export (JSON, or ZIP with clips) / import, delete all data. Each action reports its own
 * status line.
 */
import { useCallback, useEffect, useState } from "react";
import {
  importError,
  importText,
  installLine,
  retentionOptions,
  storageRows,
} from "../../sleep/view";
import useSleepEngine from "./useSleepEngine";
import useSessionState from "./useSessionState";
import useBanners from "./useBanners";
import { patchLaunch } from "./engineStore";

export default function useSettings() {
  const { engine, launch } = useSleepEngine();
  const st = useSessionState(engine);
  const shell = useBanners({ engine, launch, st });
  const [prefs, setPrefs] = useState(null);
  const [storage, setStorage] = useState(null);
  const [status, setStatus] = useState({});
  const note = (key, text, tone = "ok") => setStatus((s) => ({ ...s, [key]: { text, tone } }));

  const refresh = useCallback(async () => {
    if (!engine) return;
    setPrefs(await engine.prefs.load());
    setStorage(storageRows(await engine.data.storageInfo()));
  }, [engine]);

  useEffect(() => {
    refresh().catch((e) => note("load", `Could not read settings: ${e.message}`, "bad"));
  }, [refresh]);

  const guard =
    (key, fn) =>
    async (...args) => {
      try {
        await fn(...args);
      } catch (e) {
        note(key, e?.message || String(e), "bad");
      }
    };
  const recording = !["idle", "ready", "checking", "stopped", "failed"].includes(st.name);
  return {
    ...shell,
    prefs,
    storage,
    status,
    diagnostics: engine ? installLine(engine.platform.installInfo()) : null,
    recording,
    retentionOptions: retentionOptions(prefs?.clipDays),
    setClipDays: guard("clips", async (days) => {
      setPrefs(await engine.prefs.set("clipDays", Number(days)));
      note("clips", `Clips are now kept ${days} days.`);
    }),
    setKeepTalk: guard("clips", async (on) => {
      setPrefs(await engine.prefs.set("keepTalk", on));
      note("clips", on ? "Talk clips will be kept from the next night." : "Talk clips are off.");
    }),
    exportData: guard("export", async (kind = "json") => {
      if (kind === "zip") note("export", "Packing the clips…");
      const how = await engine.data.exportFile(kind);
      if (how === "cancelled") setStatus((st) => ({ ...st, export: null }));
      else note("export", how === "shared" ? "Shared." : "Downloaded.");
    }),
    importData: async (file) => {
      try {
        note("import", importText(await engine.data.importFile(file)));
        await refresh();
      } catch (e) {
        note("import", importError(e), "bad");
      }
    },
    deleteAll: guard("delete", async () => {
      await engine.data.deleteAll();
      patchLaunch({ historyCleared: false });
      note("delete", "All nights and clips were deleted.");
      await refresh();
    }),
  };
}
