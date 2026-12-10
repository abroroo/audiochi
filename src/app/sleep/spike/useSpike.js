"use client";
// Owns the spike controller for the page: opens the store, closes sessions a killed page left
// open (logged as gaps), and exposes start/stop/report/export to the views.
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { createSpikeController } from "@/sleep/spike/controller";
import { createIdbStore } from "@/sleep/spike/idbStore";
import { createMemoryStore } from "@/sleep/spike/memoryStore";
import { createRealClock } from "@/sleep/spike/clock";
import { recoverOrphans } from "@/sleep/spike/sessions";
import { createWebPlatform, detectSupport } from "@/sleep/spike/webPlatform";
import { buildExport, deliverExport, exportFileName } from "@/sleep/spike/exportData";

export default function useSpike() {
  const ref = useRef(null);
  const [, bump] = useReducer((n) => n + 1, 0);
  const [state, setState] = useState({
    view: "loading", sessions: [], orphans: [], reportId: null, error: null, support: null,
    persistentStore: true,
  });
  const patch = (p) => setState((s) => ({ ...s, ...p }));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const clock = createRealClock();
      let store;
      let persistentStore = true;
      try {
        store = await createIdbStore(window.indexedDB);
      } catch (err) {
        console.error("[sleep-spike] IndexedDB unavailable, logging to memory only", err);
        store = createMemoryStore();
        persistentStore = false;
      }
      const orphans = await recoverOrphans({ store, now: clock.now() });
      const platform = createWebPlatform();
      const controller = createSpikeController({ store, clock, platform, onChange: bump });
      if (cancelled) return;
      ref.current = { store, clock, controller, platform };
      navigator.storage?.persist?.().catch(() => {});
      patch({
        view: "start", orphans, sessions: await store.listSessions(), support: detectSupport(),
        persistentStore,
      });
    })().catch((err) => patch({ view: "start", error: String(err?.message || err) }));
    return () => {
      cancelled = true;
      ref.current?.controller.stop("unmount");
    };
  }, []);

  const refresh = useCallback(async () => {
    patch({ sessions: await ref.current.store.listSessions() });
  }, []);

  const start = useCallback(async (flags) => {
    patch({ error: null });
    try {
      await ref.current.controller.start(flags);
      patch({ view: "night", orphans: [] });
    } catch (err) {
      patch({ error: `Could not start: ${err?.name || ""} ${err?.message || err}` });
      await refresh();
    }
  }, [refresh]);

  const stop = useCallback(async () => {
    const s = await ref.current.controller.stop("user");
    await refresh();
    patch({ view: s ? "morning" : "start", reportId: s?.id ?? null });
  }, [refresh]);

  const openReport = useCallback((id) => patch({ view: "morning", reportId: id }), []);
  const back = useCallback(() => patch({ view: "start", reportId: null }), []);
  const loadEntries = useCallback((id) => ref.current.store.listEntries(id), []);

  const exportJson = useCallback(async (ids) => {
    const { store, clock, platform } = ref.current;
    const sessions = (await store.listSessions()).filter((s) => !ids || ids.includes(s.id));
    const entriesBySession = {};
    for (const s of sessions) entriesBySession[s.id] = await store.listEntries(s.id);
    const now = clock.now();
    const data = buildExport({ sessions, entriesBySession, now, ua: platform.ua });
    const fileName = exportFileName(now, ids?.length === 1 ? "night" : "all");
    return deliverExport({ data, fileName, nav: navigator, doc: document });
  }, []);

  return {
    ...state,
    status: ref.current?.controller.status() ?? null,
    start, stop, openReport, back, loadEntries, exportJson,
  };
}
