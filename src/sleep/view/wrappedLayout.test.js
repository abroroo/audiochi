/** @jest-environment node */
import { shareableSlides, slideLayout, STORY, wrappedConsent, wrappedTimeline } from "./wrappedLayout";
import { slide } from "./wrappedParts";

const clip = (verdict, extra = {}) => ({ clipId: "c", cls: "snore", verdict, durationSec: 6, ...extra });
const story = (clips) => [
  slide(0, { id: "intro", eyebrow: "Your night, wrapped", big: "Thu 10 Dec", lines: ["a", "b"] }),
  ...clips.map((c, i) => slide(i + 1, { id: `clip${i}`, eyebrow: "Loudest", big: "3:12 am", clip: c })),
  slide(5, { id: "persona", eyebrow: "Persona", big: "The Early Rumbler", lines: ["x"] }),
  slide(6, { id: "outro", eyebrow: "Thu", big: "7.0", unit: "min/h", lines: [] }),
];

describe("wrapped layout (D36)", () => {
  it("words inside the 9:16 card, eyebrow above the big number above the lines", () => {
    for (const s of story([clip("me")])) {
      const L = slideLayout(s);
      expect([L.width, L.height]).toEqual([STORY.width, STORY.height]);
      for (const t of L.texts) {
        expect(t.y).toBeGreaterThan(0);
        expect(t.y).toBeLessThan(L.height);
        expect(t.x + t.maxWidth).toBeLessThanOrEqual(L.width);
      }
      const y = (id) => L.texts.find((t) => t.id === id)?.y;
      expect(y("eyebrow")).toBeLessThan(y("big"));
      if (y("line0")) expect(y("big")).toBeLessThan(y("line0"));
      expect(!!L.wave).toBe(!!s.clip);
      expect(L.bg).toBe(s.theme.bg);
    }
    const long = slideLayout(slide(0, { eyebrow: "x", big: "The Early Rumbler" }));
    expect(long.texts.find((t) => t.id === "big").size).toBeLessThan(132);
    expect(slideLayout(story([clip("me")])[1], STORY, { withClip: false }).wave).toBeNull();
  });
});

describe("video timeline: at most 30 s, clips get their length", () => {
  it("plain slides 3 s, clip slides their clip + 0.5 s", () => {
    const t = wrappedTimeline(story([clip("me")]));
    expect(t.parts.map((p) => p.dur)).toEqual([3, 6.5, 3, 3]);
    expect(t.parts[1]).toMatchObject({ start: 3, clip: true });
    expect(t.total).toBe(15.5);
  });

  it("long stories shrink the plain slides, then the clips", () => {
    const slides = [...story([clip("me"), clip("me", { durationSec: 12 })]), ...story([]), ...story([])];
    const t = wrappedTimeline(slides);
    expect(t.total).toBeLessThanOrEqual(30.01);
    expect(Math.min(...t.parts.filter((p) => !p.clip).map((p) => p.dur))).toBeGreaterThanOrEqual(2);
    const none = wrappedTimeline(story([clip("me")]), { withClips: false });
    expect(none.parts.every((p) => !p.clip && p.dur === 3)).toBe(true);
  });
});

describe("sharing the story (D33)", () => {
  it("asks once when a clip is not labelled Me; Me-only clips share directly", () => {
    expect(wrappedConsent(story([clip("me")]))).toMatchObject({ needsOk: false });
    expect(wrappedConsent(story([clip("me"), clip("partner")]))).toMatchObject({ needsOk: true });
    expect(wrappedConsent(story([clip(null)])).needsOk).toBe(true);
    expect(wrappedConsent(story([])).clips).toEqual([]);
  });

  it("never speech; leaving clips out drops every clip", () => {
    const talk = clip("me", { cls: "talk" });
    const voice = clip("other", { relabel: "Sleep talking" });
    expect(wrappedConsent(story([talk, voice])).clips).toEqual([]);
    expect(shareableSlides(story([talk]), true)[1].clip).toBeNull();
    expect(shareableSlides(story([clip("me")]), true)[1].clip).not.toBeNull();
    expect(shareableSlides(story([clip("me")]), false).every((s) => !s.clip)).toBe(true);
  });
});

describe("landscape slide (D38)", () => {
  it("the terrain gets the middle of the card; words sit above and below it", () => {
    const s = slide(1, { eyebrow: "Your night as a", big: "mountain range", lines: ["x"], landscape: true });
    const L = slideLayout(s);
    expect(L.art).toEqual({ x: 0, y: 320, w: 720, h: 742 });
    for (const t of L.texts.filter((x) => x.id !== "tag")) {
      expect(t.y < L.art.y || t.y > L.art.y + L.art.h).toBe(true);
    }
    expect(slideLayout(story([])[0]).art).toBeNull();
  });
});
