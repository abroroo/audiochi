"use client";
/**
 * /sleep/trends (07 "Trends"): the range (7, 30, 90 days or a month), the metric, whether
 * low-coverage nights count, and the loaded nights, heatmap rows and tags turned into the
 * page model. Reloads when the dates change; metric and toggle changes are pure re-renders.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  METRIC_KEYS,
  METRIC_VIEW,
  RANGES,
  WEEKDAYS,
  monthGrid,
  rangeOf,
  shiftMonth,
  trendsView,
} from "../../sleep/view";
import useSleepEngine from "./useSleepEngine";
import useSessionState from "./useSessionState";
import useBanners from "./useBanners";
import { lastNight } from "./deviceDay";

/** Choices for the controls (components read words from hooks, never from the view). */
const OPTIONS = {
  ranges: RANGES.map(({ key, label }) => ({ key, label })),
  metrics: METRIC_KEYS.map((key) => ({ key, label: METRIC_VIEW[key].label })),
  weekdays: WEEKDAYS,
};

export default function useTrends() {
  const { engine, launch } = useSleepEngine();
  const st = useSessionState(engine);
  const shell = useBanners({ engine, launch, st });
  // Ranges end last night, or at the newest recorded night when that is later (a night that
  // began this evening and was already stopped).
  const [endNightOf, setEndNightOf] = useState(lastNight);
  const [choice, setChoice] = useState({
    range: "30",
    month: endNightOf.slice(0, 7),
    metric: "snore",
    includePoor: false,
  });
  const [data, setData] = useState({ status: "loading", error: null });
  const range = rangeOf({ ...choice, endNightOf });
  const { from, to, heatFrom } = range;

  const load = useCallback(async () => {
    if (!engine) return;
    setData((d) => ({ ...d, status: "loading" }));
    try {
      const [nights, heat, tags] = await Promise.all([
        engine.trends.nights({ from, to }),
        engine.trends.heatmap({ from: heatFrom, to }),
        engine.tags.list(),
      ]);
      setData({
        status: "ready",
        nights,
        heat,
        tags,
        error: null,
        key: `${from}:${to}`,
      });
    } catch (err) {
      setData({ status: "error", error: err?.message || String(err) });
    }
  }, [engine, from, to, heatFrom]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    engine?.reports?.recent(1).then(
      (r) => r[0]?.nightOf > endNightOf && setEndNightOf(r[0].nightOf),
      () => {},
    );
  }, [engine, endNightOf]);

  const { nights, heat, tags, status } = data;
  const { metric, includePoor, month } = choice;
  const ready = status === "ready" && data.key === `${from}:${to}`;
  const view = useMemo(
    () =>
      ready && nights
        ? trendsView({
            nights,
            heat,
            tags,
            config: engine.config,
            range,
            metric,
            includePoor,
          })
        : null,
    // `range` is rebuilt each render from from/to, so the dates stand in for it here: the
    // bootstrap then runs only when the data, metric or toggle change
    [ready, nights, heat, tags, engine, from, to, metric, includePoor],
  );
  const grid = useMemo(
    () =>
      ready && choice.range === "month" ? monthGrid(nights, { month, metric, endNightOf }) : null,
    [ready, nights, choice.range, month, metric, endNightOf],
  );
  const set = (patch) => setChoice((c) => ({ ...c, ...patch }));
  return {
    ...shell,
    ...OPTIONS,
    status: ready ? "ready" : status === "error" ? "error" : "loading",
    error: data.error,
    choice,
    range,
    view,
    grid,
    canNextMonth: month < endNightOf.slice(0, 7),
    setRange: (key) => set({ range: key }),
    setMetric: (key) => set({ metric: key }),
    toggleIncludePoor: () => set({ includePoor: !includePoor }),
    shiftMonth: (by) => set({ month: shiftMonth(month, by) }),
    retry: load,
  };
}
