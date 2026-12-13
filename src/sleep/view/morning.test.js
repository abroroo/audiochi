/** @jest-environment node */
import { createReports } from "../services/reports";
import { nightRecords, seededRepos } from "../__fixtures__/night";
import { morningView } from "./morning";
import { clipGroups, clipRows } from "./clips";
import { nightViews } from "./nightViews";

if (typeof globalThis.structuredClone !== "function") {
  globalThis.structuredClone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
}

async function nightOf(records = [nightRecords()]) {
  const { repos, config } = await seededRepos(records);
  return { night: await createReports({ repos, config }).night("2026-12-10"), config };
}

describe("morning summary (D50)", () => {
  it("leads with snoring time, then the longest stretch, the loudest moment and the rest", async () => {
    const { night } = await nightOf();
    const m = morningView(night);
    expect(m).toMatchObject({ snored: true, big: "20 m", label: "snoring" });
    expect(m.sub).toBe("in 1 stretch · 4 % of the time listened");
    const rows = Object.fromEntries(m.rows.map((r) => [r.key, r]));
    expect(Object.keys(rows)).toEqual(["longest", "loudest", "first", "coughs", "talk"]);
    expect(rows.longest).toMatchObject({ value: "01:20–01:40", detail: "20 m" });
    expect(rows.first.value).toBe("01:20");
    expect(rows.coughs.value).toBe("2");
    expect(rows.talk.value).toBe("1 m");
    // a clip to play only when the night kept one inside the stretch
    const kept = new Set(night.clips.map((c) => c.id));
    for (const r of [rows.longest, rows.loudest]) {
      expect(r.clipId === null || kept.has(r.clipId)).toBe(true);
    }
    expect(m.note).toMatch(/first snore to its last/);
  });

  it("a quiet night says so; a short one has no summary", async () => {
    const { night } = await nightOf([nightRecords({ events: false })]);
    const m = morningView(night);
    expect(m).toMatchObject({ snored: false, big: "No snoring", sub: null, note: null });
    expect(m.rows.map((r) => r.key)).toEqual(["coughs"]);
    const short = await nightOf([nightRecords({ hours: 0.1, gapAt: null })]);
    expect(morningView(short.night)).toBeNull();
  });

  it("puts snore clips under their stretch and keeps the rest in time order", async () => {
    const { night, config } = await nightOf();
    const rows = clipRows(night, {});
    const groups = clipGroups(rows, night.stretches, night.span.tz);
    expect(groups.flatMap((g) => g.rows)).toEqual(rows);
    const titled = groups.filter((g) => g.title);
    expect(titled.length).toBeGreaterThan(0);
    expect(titled[0]).toMatchObject({ title: "Snoring 01:20–01:40", detail: "20 m" });
    expect(titled[0].rows.every((r) => r.cls === "snore")).toBe(true);
    const list = { filter: "all", review: true, withoutClips: false, limit: 20 };
    const flat = nightViews(night, { list, config }).clipGroups;
    expect(flat).toHaveLength(1);
    expect(flat[0].title).toBeNull();
  });
});
