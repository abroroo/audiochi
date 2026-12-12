"use client";
/** /sleep/trends (07 "Trends"): a thin adapter from useTrends to its sections. */
import useTrends from "../../hooks/sleep/useTrends";
import SleepShell from "./SleepShell";
import TrendControls from "./TrendControls";
import TrendsEmpty from "./TrendsEmpty";
import MonthGrid from "./MonthGrid";
import TrendChart from "./TrendChart";
import Heatmap from "./Heatmap";
import TagEffects from "./TagEffects";

export default function TrendsScreen() {
  const t = useTrends();
  const v = t.view;
  return (
    <SleepShell title="Trends" current="/sleep/trends" banners={t.banners} onBanner={t.onAction}>
      <div className="flex flex-col gap-6">
        <TrendControls t={t} />
        {t.status === "error" && (
          <p role="alert" className="border border-amber-400/40 p-3 text-sm text-amber-100">
            Could not read your nights.{" "}
            <button type="button" className="underline" onClick={t.retry}>
              Try again
            </button>
          </p>
        )}
        {t.status === "loading" && <div className="skeleton h-64" aria-label="Loading trends" />}
        {t.status === "ready" && t.grid && <MonthGrid grid={t.grid} weekdays={t.weekdays} />}
        {t.status === "ready" && v.state === "tooLittleData" && (
          <TrendsEmpty v={v} onRange={t.setRange} />
        )}
        {t.status === "ready" && v.state === "ready" && (
          <>
            <TrendChart t={t} v={v} />
            <Heatmap h={v.heatmap} />
            <TagEffects e={v.effects} />
          </>
        )}
      </div>
    </SleepShell>
  );
}
