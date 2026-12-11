"use client";
/** /sleep/nights (07 "All nights", D35): every recorded night, newest first, a page at a time. */
import { useCallback, useEffect, useState } from "react";
import { nightCards } from "../../sleep/view";
import useSleepEngine from "./useSleepEngine";
import useSessionState from "./useSessionState";
import useBanners from "./useBanners";

export const NIGHTS_PAGE = 20;

export default function useAllNights() {
  const { engine, launch } = useSleepEngine();
  const st = useSessionState(engine);
  const shell = useBanners({ engine, launch, st });
  const [limit, setLimit] = useState(NIGHTS_PAGE);
  const [state, setState] = useState({ nights: null, more: false, error: null });

  const load = useCallback(async () => {
    if (!engine) return;
    try {
      const r = await engine.reports.recent(limit);
      setState({ nights: nightCards(r), more: r.length === limit, error: null });
    } catch (err) {
      setState((s) => ({ ...s, nights: s.nights ?? [], error: err?.message || String(err) }));
    }
  }, [engine, limit]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    ...shell,
    ...state,
    showMore: () => setLimit((l) => l + NIGHTS_PAGE),
    retry: load,
  };
}
