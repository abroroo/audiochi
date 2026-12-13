/**
 * Every view model of the night report in one call, so the page hook and the component tests
 * build exactly the same thing.
 */
import { chartSummary, hourBars, hourTable, legend, timelineRows } from "./timeline";
import { clipGroups, clipRows, pageRows, reviewProgress } from "./clips";
import { morningView } from "./morning";
import { reportView } from "./report";
import { whoView } from "./whoSnored";

/**
 * @param {any} night engine.reports.night()
 * @param {{ list: { filter: string, review: boolean, withoutClips: boolean, limit: number },
 *   config: any }} opts
 */
export function nightViews(night, { list, config }) {
  const all = clipRows(night, list);
  const { rows, more } = pageRows(all, list.limit);
  return {
    report: reportView(night, { config }),
    morning: morningView(night),
    timeline: timelineRows(night),
    bars: hourBars(night),
    table: hourTable(night),
    summary: chartSummary(night),
    legend: legend(night),
    clips: rows,
    // review order is by label state, not time, so it stays one flat list
    clipGroups: list.review
      ? [{ key: "all", title: null, detail: null, rows }]
      : clipGroups(rows, night.stretches || [], night.span.tz),
    moreClips: more,
    progress: reviewProgress(all),
    who: whoView(night),
  };
}
