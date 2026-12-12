/** @jest-environment node */
import { createReports } from "../services/reports";
import { nightRecords, seededRepos, H, MIN, T0 } from "../__fixtures__/night";
import { nightWrapped } from "./wrapped";
import { busiestHour, compareUsual, loudestSnore, quietStretch } from "./wrappedParts";

async function story(nights = [nightRecords()], labels = []) {
  const { repos, config } = await seededRepos(nights);
  for (const l of labels) await repos.labels.set({ sessionId: "ses_a", at: 1, relabel: null, ...l });
  const reports = createReports({ repos, config });
  const night = await reports.night("2026-12-10");
  return { night, w: nightWrapped({ night, history: await reports.recent(14) }) };
}
const ids = (w) => w.slides.map((s) => s.id);
const byId = (w, id) => w.slides.find((s) => s.id === id);

describe("your night, wrapped (D36)", () => {
  it("every slide from real data, in order, each with its own theme", async () => {
    const { w } = await story();
    expect(ids(w)).toEqual([
      "intro",
      "landscape",
      "snore",
      "loudest",
      "who",
      "hours",
      "persona",
      "outro",
    ]);
    expect(byId(w, "landscape")).toMatchObject({
      big: "mountain range",
      lines: ["Bass to treble, 23:00 → 07:00"],
      landscape: true,
    });
    expect(w.grid.rows).toHaveLength(480);
    expect(byId(w, "intro")).toMatchObject({
      eyebrow: "Your night, wrapped",
      big: "Thu 10 Dec",
      lines: ["Listened 7 h 57 m", "23:00 – 07:00"],
    });
    expect(byId(w, "snore")).toMatchObject({ big: "10", unit: "minutes" });
    expect(new Set(w.slides.map((s) => s.theme.bg)).size).toBe(w.slides.length);
    expect(w.share).toMatchObject({ fileBase: "night-wrapped-2026-12-10" });
  });

  it("the loudest moment plays a kept snore clip (never talk), with its time", async () => {
    const { w } = await story();
    const loud = byId(w, "loudest");
    expect(loud.big).toBe("1:20 am");
    expect(loud.clip).toMatchObject({ clipId: "clp_ses_a_s0", cls: "snore", verdict: null });
    expect(loud.holdSec).toBe(6); // 5 s clip + 1
  });

  it("who snored: the score from labels, or a nudge to label", async () => {
    expect(byId((await story()).w, "who")).toMatchObject({ big: "Case open" });
    const lab = (n, verdict) => ({ eventId: `evt_ses_a_${n}`, cls: "snore", verdict });
    const labels = [lab("s0", "partner"), lab("s1", "partner"), lab("s2", "me")];
    const { w } = await story(undefined, labels);
    expect(byId(w, "who")).toMatchObject({ big: "Partner wins", unit: "2–1" });
    expect(byId(w, "loudest").clip.verdict).toBe("partner");
    expect(byId(w, "outro").lines).toContain("Partner wins");
  });

  it("an old night's landscape says it is loudness only", async () => {
    const { w } = await story([nightRecords({ spectrum: false })]);
    expect(byId(w, "landscape").lines).toEqual(["Loudness only (recorded before landscapes)"]);
  });

  it("missing data drops slides: a quiet night has no snore, loudest or who slides", async () => {
    const { w } = await story([nightRecords({ snore: false })]);
    expect(ids(w)).toEqual(["intro", "landscape", "snore", "hours", "persona", "outro"]);
    expect(byId(w, "snore").big).toBe("0");
    expect(byId(w, "persona").big).toBe("The Silent Type");
    const short = await story([nightRecords({ hours: 0.1, gapAt: null, events: false })]);
    expect(ids(short.w)).toEqual(["intro", "outro"]);
    expect(byId(short.w, "outro")).toMatchObject({ big: "—", unit: "a short night" });
  });

  it("busiest hour and the longest quiet stretch", async () => {
    const { night, w } = await story();
    expect(busiestHour(night.rows)).toEqual({ hour: 1, count: 20 });
    expect(byId(w, "hours")).toMatchObject({ big: "01:00–02:00" });
    const q = quietStretch(night);
    expect(q).toEqual({ from: T0, ms: 2 * H + 20 * MIN }); // 23:00 until the first snore
    expect(byId(w, "hours").lines[1]).toBe("Longest quiet: 2 h 20 m from 23:00");
  });
});

describe("parts", () => {
  it("compared with the usual and with this week", () => {
    const h = (nightOf, value) => ({ nightOf, value });
    const hist = [h("2026-12-09", 2), h("2026-12-08", 3), h("2026-12-07", 4), h("2026-12-06", 2)];
    expect(compareUsual({ nightOf: "2026-12-10", value: 5 }, hist)).toEqual([
      "2× your usual",
      "Your loudest night this week",
    ]);
    expect(compareUsual({ nightOf: "2026-12-10", value: 1 }, hist)).toEqual([
      "60 % below your usual",
      "Your quietest night this week",
    ]);
    expect(compareUsual({ nightOf: "2026-12-10", value: 2.6 }, hist)).toEqual([
      "Right on your usual",
    ]);
    expect(compareUsual({ nightOf: "2026-12-10", value: 6.5 }, hist)[0]).toBe("2.6× your usual");
    expect(compareUsual({ nightOf: "2026-12-10", value: 9 }, hist.slice(0, 1))).toEqual([]);
  });

  it("loudest prefers a shareable clip; falls back to the loudest snore without one", () => {
    const e = (id, band, clipId = null, cls = "snore") => ({
      id, cls, band, clipId, start: 0, end: 1000, peakSnrDb: 10,
    });
    const clips = [{ id: "c1" }, { id: "c2" }];
    const night = (events, labels = []) => ({ events, clips, labels });
    const pick = loudestSnore(night([e("a", "veryLoud"), e("b", "light", "c1")]));
    expect(pick.id).toBe("b");
    const voice = [{ eventId: "b", verdict: "other", relabel: "talking" }];
    expect(loudestSnore(night([e("a", "veryLoud"), e("b", "light", "c1")], voice)).id).toBe("a");
    expect(loudestSnore(night([e("t", "loud", "c2", "talk")]))).toBeNull();
    expect(busiestHour([])).toBeNull();
    const span = { start: 0, end: 10 * MIN };
    expect(quietStretch({ span, events: [], gaps: [{ start: 2 * MIN, end: 3 * MIN }] })).toEqual({
      ms: 7 * MIN,
      from: 3 * MIN,
    });
  });
});
