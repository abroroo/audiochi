"use client";
/** Timeline and hourly bars with their text summary and a table toggle (07, 08). */
import { useState } from "react";
import Timeline from "./Timeline";
import HourBars from "./HourBars";
import HourTable from "./HourTable";

/** @param {{ views: any }} props  views from useNightReport() */
export default function ReportCharts({ views: v }) {
  const [table, setTable] = useState(false);
  return (
    <section aria-labelledby="charts" className="flex flex-col gap-3">
      <h2 id="charts" className="panel-label flex items-center justify-between">
        <span>Through the night</span>
        <button
          type="button"
          className="btn btn--small normal-case tracking-normal"
          aria-pressed={table}
          onClick={() => setTable((t) => !t)}
        >
          {table ? "Show charts" : "Show as table"}
        </button>
      </h2>
      <p id="chart-summary" className="text-xs text-white/60">
        {v.summary}
      </p>
      {table ? (
        <HourTable rows={v.table} />
      ) : (
        <>
          <Timeline rows={v.timeline} legend={v.legend} summaryId="chart-summary" />
          <HourBars bars={v.bars.bars} max={v.bars.max} summaryId="chart-summary" />
        </>
      )}
    </section>
  );
}
