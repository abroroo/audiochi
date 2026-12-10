"use client";
// Morning report for one night: coverage, gaps, battery curve, lifecycle events, JSON export.
import { useEffect, useMemo, useState } from "react";
import { buildReport } from "@/sleep/spike/report";
import { formatClock, formatDateTime, formatDuration } from "@/sleep/spike/format";
import CoverageTimeline from "./CoverageTimeline";
import BatteryChart from "./BatteryChart";
import EventList from "./EventList";

/** @param {{ spike: ReturnType<typeof import("./useSpike").default> }} props */
export default function MorningView({ spike }) {
  const { reportId, sessions } = spike;
  const session = sessions.find((s) => s.id === reportId);
  const [entries, setEntries] = useState(null);
  const [shareState, setShareState] = useState("");

  useEffect(() => {
    let live = true;
    spike.loadEntries(reportId).then((e) => live && setEntries(e));
    return () => {
      live = false;
    };
  }, [reportId, spike.loadEntries]); // eslint-disable-line react-hooks/exhaustive-deps

  const report = useMemo(
    () => (session && entries ? buildReport(session, entries, { now: Date.now() }) : null),
    [session, entries],
  );

  async function exportNight() {
    setShareState("…");
    try {
      setShareState(await spike.exportJson([reportId]));
    } catch (err) {
      setShareState(`failed: ${err?.message || err}`);
    }
  }

  if (!session) return <p>Night not found.</p>;
  if (!report) return <p className="text-neutral-500">Loading night…</p>;
  const flagsOn = Object.entries(report.flags).filter(([, v]) => v).map(([k]) => k);

  return (
    <section className="space-y-6" data-testid="morning">
      <button className="min-h-[44px] text-sm text-indigo-400" onClick={spike.back}>
        ← Back
      </button>
      <header>
        <h1 className="text-xl font-semibold text-neutral-100">{formatDateTime(report.start)}</h1>
        <p className="text-sm text-neutral-500">
          {formatClock(report.start)}–{formatClock(report.end)}
          {" · "}{formatDuration(report.durationMs)}
          {" · ended: "}{report.endReason ?? "open"}
          {flagsOn.length ? ` · flags: ${flagsOn.join(", ")}` : ""}
        </p>
      </header>

      <dl className="grid grid-cols-3 gap-2 text-center" data-testid="summary">
        <Tile label="coverage" value={`${report.coveragePct}%`} />
        <Tile label="gaps" value={report.gaps.length} />
        <Tile label="wake lock held" value={pctText(report.wakeHeldPct)} />
        <Tile label="covered" value={formatDuration(report.coveredMs)} />
        <Tile label="hidden" value={pctText(report.hiddenPct)} />
        <Tile
          label="battery Δ"
          value={report.batteryDelta === null ? "n/a" : `${Math.round(report.batteryDelta * 100)}%`}
        />
      </dl>

      <CoverageTimeline report={report} />

      <div>
        <h2 className="mb-2 text-sm text-neutral-400">Gaps</h2>
        {report.gaps.length === 0 ? (
          <p className="text-sm text-emerald-500">None. Audio flowed the whole time.</p>
        ) : (
          <ul className="space-y-1 font-mono text-xs" data-testid="gaps">
            {report.gaps.map((g) => (
              <li key={g.start} className="flex justify-between gap-2">
                <span>{formatClock(g.start)}–{formatClock(g.end)}</span>
                <span className="text-amber-400">{g.causes.join(" + ")}</span>
                <span className="text-neutral-500">{formatDuration(g.end - g.start)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <BatteryChart report={report} />
      <EventList events={report.events} />

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={exportNight}
          className="h-12 flex-1 rounded-lg bg-indigo-600 font-semibold text-white"
        >
          Export this night (JSON)
        </button>
        {shareState && <span className="text-xs text-neutral-500">{shareState}</span>}
      </div>
    </section>
  );
}

function Tile({ label, value }) {
  return (
    <div className="rounded border border-neutral-900 p-2">
      <dd className="text-lg text-neutral-100">{value}</dd>
      <dt className="text-[11px] text-neutral-500">{label}</dt>
    </div>
  );
}

const pctText = (v) => (v === null ? "n/a" : `${v}%`);
