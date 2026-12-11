/**
 * Real view models for component tests: the fixture night from src/sleep run through the
 * reports service and the pure view functions, so components render what users would see.
 */
import { createReports } from "../../../sleep/services/reports";
import { nightRecords, seededRepos } from "../../../sleep/__fixtures__/night";
import * as view from "../../../sleep/view";

export { view };

// jsdom has no structuredClone; the memory store only clones plain JSON-like records here.
if (typeof globalThis.structuredClone !== "function") {
  globalThis.structuredClone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
}

/** @param {any[]} [nights] fixture nights (default: one full night) */
export async function reportHook(
  nights,
  list = { filter: "all", review: false, withoutClips: false, limit: 20 },
) {
  const { repos, config } = await seededRepos(nights || [nightRecords()]);
  const night = await createReports({ repos, config }).night("2026-12-10");
  const clips = view.clipRows(night, list);
  return {
    banners: [],
    onAction: jest.fn(),
    status: "ready",
    error: null,
    views: {
      report: view.reportView(night, { config }),
      timeline: view.timelineRows(night),
      bars: view.hourBars(night),
      table: view.hourTable(night),
      summary: view.chartSummary(night),
      legend: view.legend(night),
      clips,
      moreClips: 0,
      progress: view.reviewProgress(clips),
      who: view.whoView(night),
    },
    list,
    setList: jest.fn(),
    tags: [{ id: "tag_alcohol", name: "Alcohol" }],
    nightTags: [],
    notes: "",
    retry: jest.fn(),
    exportData: jest.fn(),
    label: jest.fn(),
    unlabel: jest.fn(),
    star: jest.fn(),
    removeClip: jest.fn(),
    toggleTag: jest.fn(),
    saveNotes: jest.fn(),
    deleteNight: jest.fn(),
    share: null,
    clipUrl: jest.fn(async () => null),
    revokeUrl: jest.fn(),
  };
}
