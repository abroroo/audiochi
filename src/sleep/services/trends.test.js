/** @jest-environment node */
import { createTrends } from "./trends";
import { createReports } from "./reports";
import { END_NIGHT, manyNights, shiftDay } from "../__fixtures__/nights";
import { seededRepos } from "../__fixtures__/night";
import { createMemoryRecordStore } from "../store/memoryStore";
import { createRepos } from "../store/repos";
import { exportJson, importJson } from "../store/exportImport";
import { trendSeries } from "../analytics/trends";
import { tagEffects } from "../analytics/tagEffects";
import { createBus } from "../core/bus";
import { createFakeClock } from "../core/clock";
import { DEFAULT_TAGS } from "../store/defaultTags";

jest.setTimeout(60000);

const RANGE = { from: shiftDay(END_NIGHT, -29), to: END_NIGHT };

/** Every number the trends page shows, from a set of repos. */
async function numbers(repos, config) {
  const trends = createTrends({ repos, config });
  const nights = await trends.nights(RANGE);
  const opts = { minPerArm: 5, iters: 300 };
  return {
    nights: nights.map((n) => [n.nightOf, n.summary, n.tags, n.who]),
    snore: trendSeries(nights, { metric: "snore" }),
    who: trendSeries(nights, { metric: "who" }),
    effects: tagEffects(nights, DEFAULT_TAGS, { metric: "snore", ...opts }),
    heatmap: await trends.heatmap(RANGE),
  };
}

describe("trends service over 45 fixture nights", () => {
  let seeded;
  beforeAll(async () => {
    seeded = await seededRepos(manyNights());
  });

  it("loads the range oldest first with tags, labels and every state reachable", async () => {
    const { repos, config } = seeded;
    const nights = await createTrends({ repos, config }).nights(RANGE);
    expect(nights.length).toBeGreaterThanOrEqual(25);
    expect(nights.length).toBeLessThan(30); // days without a recording leave gaps
    expect(nights[0].nightOf >= RANGE.from).toBe(true);
    expect(nights.at(-1).nightOf).toBe(END_NIGHT);
    expect(nights.some((n) => n.summary.quality === "poor")).toBe(true);
    expect(nights.some((n) => n.summary.short)).toBe(true);
    expect(nights.some((n) => n.who.me > 0 && n.who.partner > 0)).toBe(true);
    const fx = tagEffects(nights, DEFAULT_TAGS, { metric: "snore", minPerArm: 5, iters: 500 });
    const by = Object.fromEntries(fx.map((r) => [r.tagId, r]));
    expect(by.tag_alcohol).toMatchObject({ gated: false, clear: true });
    expect(by.tag_alcohol.effect).toBeGreaterThan(0);
    expect(by.tag_sideSleep.gated).toBe(false);
    expect(by.tag_congestion.gated).toBe(true);
    expect(trendSeries(nights, { metric: "snore" }).changes).toHaveLength(1);
  });

  it("builds heatmap rows with hatched (null) hours where nothing was heard", async () => {
    const { repos, config } = seeded;
    const rows = await createTrends({ repos, config }).heatmap(RANGE);
    expect(rows[0].cells).toHaveLength(12);
    const values = rows.flatMap((r) => r.cells.map((c) => c.value));
    expect(values.some((v) => v === null)).toBe(true);
    expect(Math.max(...values.filter((v) => v !== null))).toBeGreaterThan(5);
  });

  it("reproduces every number from a JSON export imported into a clean profile", async () => {
    const { recordStore, repos, config, clock } = seeded;
    const json = await exportJson({ recordStore, clock, config });
    const clean = createMemoryRecordStore();
    await clean.open();
    await importJson({ recordStore: clean, config, data: json });
    const repos2 = createRepos({ recordStore: clean, clock, config, bus: createBus() });
    expect(await numbers(repos2, config)).toEqual(await numbers(repos, config));
  });

  it("gives a report the usual value of the 7 usable nights before it", async () => {
    const { repos, config } = seeded;
    const reports = createReports({ repos, config });
    const night = await reports.night(END_NIGHT);
    expect(night.usual.nights).toBe(7);
    expect(night.usual.snoreMinutesPerHour).toBeGreaterThan(0);
    const first = (
      await createTrends({ repos, config }).nights({ from: "2026-01-01", to: "z" })
    )[0];
    expect((await reports.night(first.nightOf)).usual).toBeNull();
  });
});

describe("tag actions", () => {
  const make = async () => {
    const { repos, config } = await seededRepos([]);
    const { createTagActions } = await import("./tagActions");
    return createTagActions({ repos, clock: createFakeClock({ now: 1e12 }), config });
  };

  it("adds, renames, archives and restores, keeping names unique", async () => {
    const tags = await make();
    const t = await tags.add("  Late   screen  ");
    expect(t).toMatchObject({ name: "Late screen", archived: false, kind: "factor" });
    await expect(tags.add("late SCREEN")).rejects.toMatchObject({ detail: "duplicate" });
    await expect(tags.add(" ")).rejects.toMatchObject({ code: "tagInvalid", detail: "empty" });
    await expect(tags.add("x".repeat(25))).rejects.toMatchObject({ detail: "long" });
    await tags.rename(t.id, "Screens late");
    await tags.rename(t.id, "screens LATE"); // its own name in another case is fine
    await expect(tags.rename(t.id, "Alcohol")).rejects.toMatchObject({ detail: "duplicate" });
    await tags.archive(t.id);
    let mine = (await tags.list()).find((x) => x.id === t.id);
    expect(mine).toMatchObject({ name: "screens LATE", archived: true });
    await tags.rename(t.id, "Screens");
    mine = (await tags.list()).find((x) => x.id === t.id);
    expect(mine).toMatchObject({ name: "Screens", archived: true }); // rename keeps archive
    await tags.archive(t.id, false);
    expect((await tags.list()).find((x) => x.id === t.id).archived).toBe(false);
    await expect(tags.rename("tag_nope", "Fine")).rejects.toMatchObject({ code: "notFound" });
  });
});
