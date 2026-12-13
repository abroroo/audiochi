/** @jest-environment node */
import { createReports } from "../services/reports";
import { nightRecords, seededRepos, H, T0 } from "../__fixtures__/night";
import { weekNights, weekRange, weekTrend, weekWrapped, weekWrappedEnd } from "./wrappedWeek";

const D = 24 * H;
/** Fixture nights on 6, 8 and 10 Dec; the 8 Dec one is quiet. */
async function week(labels = []) {
  const mk = (id, back, snore = true) => {
    const n = nightRecords({ id, start: T0 - back * D, snore });
    n.session.nightOf = `2026-12-${String(10 - back).padStart(2, "0")}`;
    return n;
  };
  const { repos, config } = await seededRepos([mk("ses_a", 0), mk("ses_b", 2, false), mk("ses_c", 4)]);
  for (const l of labels) await repos.labels.set({ at: 1, relabel: null, ...l });
  const reports = createReports({ repos, config });
  const recent = await reports.recent(14);
  const nights = await Promise.all(recent.map((n) => reports.night(n.nightOf)));
  return { recent, w: weekWrapped({ nights }) };
}
const byId = (w, id) => w.slides.find((s) => s.id === id);

describe("your week, wrapped (D36)", () => {
  it("needs 3 nights in the last 7 days", async () => {
    const { recent } = await week();
    expect(weekNights(recent, "2026-12-10").map((n) => n.nightOf)).toEqual([
      "2026-12-10",
      "2026-12-08",
      "2026-12-06",
    ]);
    expect(weekWrappedEnd(recent, "2026-12-09")).toBe("2026-12-10");
    expect(weekWrappedEnd(recent, "2026-12-20")).toBeNull();
    expect(weekWrapped({ nights: [] })).toBeNull();
  });

  it("total, quietest and loudest, trend, champion, top clip, persona, outro", async () => {
    const lab = (s, n, verdict) => ({ eventId: `evt_${s}_${n}`, sessionId: s, cls: "snore", verdict });
    const { w } = await week([lab("ses_a", "s0", "me"), lab("ses_a", "s1", "partner"), lab("ses_c", "s2", "partner")]);
    expect(w.slides.map((s) => s.id)).toEqual([
      "intro",
      "total",
      "best",
      "trend",
      "who",
      "top",
      "persona",
      "outro",
    ]);
    expect(byId(w, "intro")).toMatchObject({ big: "6–10 Dec", lines: ["3 nights", expect.any(String)] });
    expect(byId(w, "total")).toMatchObject({ big: "40", lines: ["About 11 songs' worth"] });
    expect(byId(w, "best")).toMatchObject({ big: "Tue 8 Dec", unit: "0.0 min/h" });
    expect(byId(w, "who")).toMatchObject({ eyebrow: "This week's champion", big: "Partner wins", unit: "2–1" });
    expect(byId(w, "top").clip).toMatchObject({ cls: "snore" });
    expect(byId(w, "top").eyebrow).toBe("Top clip of the week");
    expect(w.share.fileBase).toBe("week-wrapped-2026-12-10");
  });

  it("trend words and the date range", () => {
    expect(weekTrend([4, 4, 2, 2]).big).toBe("Getting quieter");
    expect(weekTrend([2, 2, 4, 4])).toEqual({ big: "Getting louder", line: "100 % more snoring later in the week" });
    expect(weekTrend([3, 3.1, 3]).big).toBe("Holding steady");
    expect(weekTrend([3, 3])).toBeNull();
    expect(weekRange("2026-11-28", "2026-12-04")).toBe("28 Nov – 4 Dec");
  });
});
