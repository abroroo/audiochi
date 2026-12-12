/** @jest-environment jsdom */
import { createClipAudio } from "./clipAudio.web";
import { drawSlide } from "./slideDraw.web";
import { createWrappedMaker } from "./wrappedVideo.web";
import { slideLayout } from "../view/wrappedLayout";
import { slide } from "../view/wrappedParts";

const L = slideLayout(
  slide(1, { eyebrow: "The loudest moment", big: "3:12 am", lines: ["Loud snore"], clip: { clipId: "c" } }),
);

function fakeContext() {
  const ctx = {
    state: "suspended",
    currentTime: 0,
    destination: {},
    resume: jest.fn(async () => (ctx.state = "running")),
    suspend: jest.fn(async () => (ctx.state = "suspended")),
    decodeAudioData: jest.fn(async () => ({ duration: 2 })),
    createBufferSource: () => ({ connect: jest.fn(), start: jest.fn(), stop: jest.fn() }),
  };
  return ctx;
}

describe("story audio (D37)", () => {
  it("unlocks one shared context in a tap, plays clips on it, pauses the whole clock", async () => {
    const made = [];
    const AudioContext = jest.fn(function AC() {
      const c = fakeContext();
      made.push(c);
      return c;
    });
    const a = createClipAudio({ g: { AudioContext } });
    expect(a.audible()).toBe(false);
    const prep = a.unlock();
    await new Promise((r) => setTimeout(r, 0));
    expect(a.unlock()).toBe(prep); // one context, reused
    expect(a.audible()).toBe(true);
    const h = await a.play({ bytes: new Uint8Array(4), samples: new Int16Array(2), sampleRate: 16000 });
    expect(h.duration).toBe(2);
    await a.pause();
    expect(made[0].suspend).toHaveBeenCalled();
    await a.resume();
    expect(made[0].state).toBe("running");
    expect(createClipAudio({ g: {} }).unlock()).toBeNull();
  });
});

describe("drawSlide", () => {
  it("draws the words, the segments and the clip's waveform", () => {
    const ctx = document.createElement("canvas").getContext("2d");
    const seg = { index: 1, count: 4, progress: 0.5 };
    drawSlide(ctx, L, { t: 3, clipP: 0.5, peaks: new Array(40).fill(0.6), seg });
    const texts = ctx.__getEvents().filter((e) => e.type === "fillText").map((e) => e.props.text);
    expect(texts).toEqual(["THE LOUDEST MOMENT", "3:12 am", "Loud snore", "audiochi sleep"]);
    const rects = ctx.__getEvents().filter((e) => e.type === "fillRect");
    expect(rects.length).toBeGreaterThan(40 + 8);
  });

  it("before a word's entrance nothing of it is drawn; reduced motion shows all at once", () => {
    const early = document.createElement("canvas").getContext("2d");
    drawSlide(early, L, { t: 0 });
    const count = (c) => c.__getEvents().filter((e) => e.type === "fillText").length;
    expect(count(early)).toBe(0); // the first frame: words still to come in
    const calm = document.createElement("canvas").getContext("2d");
    drawSlide(calm, L, { t: 0, reduced: true });
    expect(count(calm)).toBe(4);
  });
});

describe("landscape art on a slide (D38)", () => {
  it("draws the terrain canvas into the slide's art box", () => {
    const ctx = document.createElement("canvas").getContext("2d");
    const art = document.createElement("canvas");
    const land = slideLayout(slide(1, { eyebrow: "Your night as a", big: "mountain range", landscape: true }));
    drawSlide(ctx, land, { t: 2, art });
    const img = ctx.__getEvents().find((e) => e.type === "drawImage");
    expect(img.props).toMatchObject({ dx: 0, dy: land.art.y });
  });
});

describe("wrapped maker", () => {
  it("the outro as a PNG with full segments", async () => {
    const canvas = document.createElement("canvas");
    canvas.toBlob = (cb, type) => cb(new Blob(["png"], { type }));
    const recorder = {
      still: jest.fn(async ({ draw }) => {
        draw(canvas.getContext("2d"));
        return new Blob(["png"], { type: "image/png" });
      }),
    };
    const m = createWrappedMaker({ g: {}, recorder });
    const png = await m.image({ canvas, layout: L, count: 4 });
    expect(png.type).toBe("image/png");
    expect(recorder.still).toHaveBeenCalledWith(expect.objectContaining({ width: 720, height: 1280 }));
  });
});
