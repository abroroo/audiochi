/** @jest-environment node */
import { CAPTIONS, CARD, cardLayout, clockAmPm, fitSize, shareCardModel, shareRule } from "./shareCard";

const T = Date.UTC(2026, 11, 11, 2, 12); // 03:12 in Berlin
const row = (patch = {}) => ({
  verdict: null,
  relabel: null,
  clsLabel: "Snoring",
  band: "Loud",
  start: T,
  tz: "Europe/Berlin",
  ...patch,
});

describe("share card words", () => {
  it("am/pm time in the night's zone", () => {
    expect(clockAmPm(T, "Europe/Berlin")).toBe("3:12 am");
    expect(clockAmPm(Date.UTC(2026, 11, 10, 23, 5), "Europe/Berlin")).toBe("12:05 am");
    expect(clockAmPm(Date.UTC(2026, 11, 10, 11, 0), "UTC")).toBe("11:00 am");
    expect(clockAmPm(Date.UTC(2026, 11, 10, 12, 30), "UTC")).toBe("12:30 pm");
  });

  it("who: Me, Partner, a named sound, an impostor, or a mystery", () => {
    const who = (p) => shareCardModel(row(p), { rand: () => 0 }).who;
    expect(who({ verdict: "me" })).toBe("Caught: Me");
    expect(who({ verdict: "partner" })).toBe("Caught: Partner");
    expect(who({ verdict: "other", relabel: "The cat" })).toBe("Caught: The cat");
    expect(who({ verdict: "notThis" })).toBe("Caught: An impostor");
    expect(who({})).toBe("Caught: Mystery sleeper");
  });

  it("file name and share text carry the time", () => {
    const m = shareCardModel(row({ verdict: "partner" }), { rand: () => 0.35 });
    expect(m).toMatchObject({
      headline: "Caught you",
      time: "3:12 am",
      sound: "Snoring · loud",
      caption: "Witness statement: 3:12 am",
      fileBase: "caught-you-0312",
      text: "Witness statement: 3:12 am. Partner, 3:12 am.",
    });
  });

  it("every caption is playful and never medical, whatever the dice say", () => {
    for (let i = 0; i < CAPTIONS.length; i++) {
      const m = shareCardModel(row(), { rand: () => i / CAPTIONS.length });
      expect(m.caption).not.toMatch(/\{time\}|apnea|diagnos|disorder|condition/i);
    }
    expect(shareCardModel(row(), { rand: () => 0.9999 }).caption).toBe("The night shift");
  });
});

describe("share card layout", () => {
  it("everything sits inside the 9:16 card, in reading order", () => {
    const L = cardLayout(shareCardModel(row({ verdict: "me" }), { rand: () => 0 }));
    expect([L.width, L.height]).toEqual([CARD.width, CARD.height]);
    expect(L.texts.map((t) => t.id)).toEqual(["caption", "headline", "who", "time", "sound", "tag"]);
    const ys = L.texts.map((t) => t.y);
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
    for (const t of L.texts) {
      expect(t.y).toBeGreaterThan(0);
      expect(t.y).toBeLessThan(L.height);
      expect(t.maxWidth).toBeLessThan(L.width);
    }
    const { wave } = L;
    expect(wave.x + wave.w).toBeLessThanOrEqual(L.width);
    expect(wave.y + wave.h).toBeLessThan(L.timer.y);
    expect(L.texts.find((t) => t.id === "headline").pop).toBe(true);
  });

  it("long names shrink the text instead of running off the card", () => {
    expect(fitSize("Me", 58, 18)).toBe(58);
    expect(fitSize("x".repeat(36), 58, 18)).toBe(29);
    expect(fitSize("x".repeat(400), 58, 18)).toBe(26); // floor at 45 %
    const long = shareCardModel(row({ verdict: "other", relabel: "y".repeat(40) }));
    const who = cardLayout(long).texts.find((t) => t.id === "who");
    expect(who.size).toBeLessThan(58);
    expect(who.font).toContain(`${who.size}px`);
  });
});

describe("who may share what (consent, D33)", () => {
  const r = (patch) => ({ cls: "snore", verdict: null, relabel: null, clipId: "c1", ...patch });

  it("never speech: talk clips, and 'something else' labels that name a voice", () => {
    expect(shareRule(r({ cls: "talk" })).allowed).toBe(false);
    expect(shareRule(r({ cls: "talk", verdict: "me" })).allowed).toBe(false);
    for (const relabel of ["Talking", "sleep talk", "Partner's voice", "Singing", "mumbling"]) {
      expect(shareRule(r({ verdict: "other", relabel })).allowed).toBe(false);
    }
    expect(shareRule(r({ verdict: "other", relabel: "The cat" })).allowed).toBe(true);
    expect(shareRule(r({ clipId: null })).allowed).toBe(false); // nothing to share
  });

  it("snore, cough and other sounds can be shared", () => {
    for (const cls of ["snore", "cough", "breathing", "alarm", "other"]) {
      expect(shareRule(r({ cls, verdict: "me" }))).toEqual({ allowed: true, needsOk: false });
    }
  });

  it("only clips labelled Me share without an explicit OK", () => {
    expect(shareRule(r({ verdict: "me" })).needsOk).toBe(false);
    for (const verdict of ["partner", null, "notThis", "other"]) {
      expect(shareRule(r({ verdict })).needsOk).toBe(true);
    }
  });
});
