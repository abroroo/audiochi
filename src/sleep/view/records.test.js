/** @jest-environment node */
import { heroView, homeLayout, nightStrip, shiftNight } from "./records";
import { installLine } from "./settings";
import { checklist } from "./home";

const night = (nightOf, summary = {}) => ({
  nightOf,
  start: 0,
  end: 8 * 3600000,
  summary: {
    snoreMinutes: 16,
    snoreStretches: 3,
    longestStretchMin: 9.5,
    coughCount: 1,
    coveragePct: 97,
    ...summary,
  },
});

describe("records-first home (D35)", () => {
  it("calendar maths across months and years", () => {
    expect(shiftNight("2026-12-01", -1)).toBe("2026-11-30");
    expect(shiftNight("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftNight("2026-03-28", 2)).toBe("2026-03-30"); // over a DST weekend
  });

  it("layout: records once a night exists; first run, loading and night as before", () => {
    const home = { screen: "home" };
    expect(homeLayout(home, [{}])).toBe("records");
    expect(homeLayout(home, [])).toBe("first");
    expect(homeLayout(home, null)).toBe("loading");
    expect(homeLayout({ screen: "night" }, [{}])).toBe("night");
    expect(homeLayout({ screen: "loading" }, null)).toBe("loading");
  });

  it("strip: 14 calendar nights, empty and short ones marked, bars link to their night", () => {
    const recent = [
      night("2026-12-10", { snoreMinutes: 48 }),
      night("2026-12-08", { snoreMinutes: 12 }),
      night("2026-12-07", { short: true }),
      night("2026-12-01", { snoreMinutes: 24.5 }),
    ];
    const s = nightStrip(recent, { endNightOf: "2026-12-10", days: 14 });
    expect(s.bars).toHaveLength(14);
    expect(s.bars[0].nightOf).toBe("2026-11-27");
    const last = s.bars.at(-1);
    expect(last).toMatchObject({ nightOf: "2026-12-10", state: "ok", pct: 100, day: "T" });
    expect(last.href).toBe("/sleep/night?id=2026-12-10");
    expect(last.label).toBe("Thu 10 Dec: 48 m snoring");
    const by = Object.fromEntries(s.bars.map((b) => [b.nightOf, b]));
    expect(by["2026-12-09"]).toMatchObject({ state: "empty", href: null, pct: 0 });
    expect(by["2026-12-09"].label).toBe("Wed 9 Dec: no recording");
    expect(by["2026-12-07"]).toMatchObject({ state: "short", value: null });
    expect(by["2026-12-08"].pct).toBe(25);
    expect(s.note).toBe("4 of 14 nights recorded · usual 24 m 30 s");
  });

  it("strip ends at last night even after a break, or later if a newer night exists", () => {
    const old = nightStrip([night("2026-11-01")], { endNightOf: "2026-12-10", days: 7 });
    expect(old.bars.at(-1).nightOf).toBe("2026-12-10");
    expect(old.bars.every((b) => b.state === "empty")).toBe(true);
    expect(old.note).toBe("0 of 7 nights recorded");
    const newer = nightStrip([night("2026-12-11")], { endNightOf: "2026-12-10", days: 7 });
    expect(newer.bars.at(-1).nightOf).toBe("2026-12-11");
  });

  it("hero: the main number, the who-snored line, a link to the report", () => {
    const who = { empty: false, line: "You 1 · Partner 2 · 3 not sure yet" };
    const h = heroView(night("2026-12-10", { snoreMinutes: 72.4 }), who);
    expect(h).toMatchObject({
      href: "/sleep/night?id=2026-12-10",
      date: "Thu 10 Dec",
      length: "8 h 00 m",
      value: "1 h 12 m",
      unit: "snoring",
      sub: "3 stretches, longest 9 m 30 s · 1 cough · listened 97 %",
      who: "You 1 · Partner 2 · 3 not sure yet",
    });
    expect(heroView(night("2026-12-10"), { empty: true }).who).toMatch(/Label a few clips/);
    const quiet = heroView(night("2026-12-10", { snoreMinutes: 0, snoreStretches: 0 }), null);
    expect(quiet).toMatchObject({ value: "0 s", sub: "no snoring · 1 cough · listened 97 %" });
    expect(heroView(night("2026-12-10"), null).who).toBeNull();
    const short = heroView(night("2026-12-10", { short: true }), null);
    expect(short).toMatchObject({ value: "—", unit: "too short to summarise", sub: null });
  });
});

describe("install wording and diagnostics (D34)", () => {
  it("on iOS the install row says to open the Home Screen icon", () => {
    const row = (os) => checklist("ready", ["notInstalled"], os).find((c) => c.key === "install");
    expect(row("ios").note).toMatch(/Open Sleep from your Home Screen icon/);
    expect(row("android").note).toMatch(/Add to Home Screen/);
  });

  it("one diagnostics line", () => {
    const base = { installed: true, displayMode: "standalone", navStandalone: true, ios: "18.4" };
    expect(installLine(base)).toBe(
      "Installed app · display-mode standalone · standalone true · iOS 18.4",
    );
    const tab = { installed: false, displayMode: "browser", navStandalone: null, ios: null };
    expect(installLine(tab)).toBe("Browser tab · display-mode browser · standalone n/a");
  });
});
