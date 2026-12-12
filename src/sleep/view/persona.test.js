/** @jest-environment node */
import { persona, PERSONAS } from "./persona";

const TZ = "Europe/Berlin";
// local Berlin time on 10/11 Dec 2026 (UTC+1)
const at = (h, m = 0) => Date.UTC(2026, 11, h >= 12 ? 10 : 11, (h + 23) % 24, m);
const snore = (h, m, sec = 60, extra = {}) => ({
  cls: "snore",
  start: at(h, m),
  end: at(h, m) + sec * 1000,
  ...extra,
});
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

describe("sleep persona (D36)", () => {
  it("The Silent Type: under two minutes of snoring", () => {
    expect(persona({ events: [snore(1, 0, 30)], tz: TZ }).key).toBe("silent");
    expect(persona({ events: [], tz: TZ }).name).toBe("The Silent Type");
  });

  it("The Early Rumbler: most snoring before 2 am", () => {
    const events = [...many(8, (i) => snore(23, i * 5)), snore(4, 0)];
    expect(persona({ events, tz: TZ }).key).toBe("early");
  });

  it("The Dawn Chorus: half the snoring after 5 am", () => {
    const events = [...many(6, (i) => snore(5, i * 8)), snore(3, 0), snore(3, 30)];
    expect(persona({ events, tz: TZ }).key).toBe("dawn");
  });

  it("The Steady Engine: regular episodes in the middle of the night", () => {
    const events = many(12, (i) => snore(3, i * 4, 60, { episodeId: i < 6 ? "a" : "b" }));
    const episodes = [
      { id: "a", regular: true },
      { id: "b", regular: true },
    ];
    expect(persona({ events, episodes, tz: TZ }).key).toBe("steady");
  });

  it("The Pop-Up Act: many short sets outside episodes; else The Freestyler", () => {
    const pop = many(12, (i) => snore(2 + (i % 3), i * 4, 20));
    expect(persona({ events: pop, tz: TZ }).key).toBe("popup");
    const free = many(4, (i) => snore(3, i * 10, 60, { episodeId: "a" }));
    expect(persona({ events: free, episodes: [{ id: "a", regular: false }], tz: TZ }).key).toBe(
      "free",
    );
  });

  it("suppressed and non-snore events do not count; every line is kind and non-medical", () => {
    const events = [snore(23, 0, 600, { suppressed: true }), { ...snore(23, 0, 600), cls: "talk" }];
    expect(persona({ events, tz: TZ }).key).toBe("silent");
    for (const p of Object.values(PERSONAS)) {
      expect(`${p.name} ${p.line}`).not.toMatch(/apnea|diagnos|disorder|condition|bad|worst/i);
    }
  });
});
