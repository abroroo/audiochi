/** @jest-environment node */
import { createWrapped } from "./wrapped";
import { encodeWav, parseWav } from "../clips/wav";
import { peaks } from "../clips/peaks";

const wav = () => new Blob([encodeWav(Int16Array.from([0, 800, -1600, 400]), 16000)]);
const layouts = [{ wave: null }, { wave: { bars: 4 } }, { wave: null }];
const slides = [{ clip: null }, { clip: { clipId: "c1" } }, { clip: null }];
const timeline = { parts: [], total: 9 };
const share = { title: "My night, wrapped", text: "t", fileBase: "night-wrapped-2026-12-10" };

function setup({ video = null, clip = wav() } = {}) {
  const maker = {
    canVideo: () => true,
    prepare: jest.fn(() => ({ ctx: 1 })),
    release: jest.fn(),
    video: jest.fn(async () => {
      if (!video) throw new Error("no recorder");
      return video;
    }),
    image: jest.fn(async () => new Blob(["png"], { type: "image/png" })),
  };
  const clipAudio = {
    unlock: jest.fn(),
    audible: () => true,
    pause: jest.fn(),
    resume: jest.fn(),
    play: jest.fn(async () => ({ duration: 1, elapsed: () => 0, stop() {} })),
  };
  const shareFiles = jest.fn(async () => "shared");
  const w = createWrapped({
    clipStore: { read: async () => clip },
    maker,
    clipAudio,
    decodeWav: parseWav,
    peaks,
    shareFiles,
    log: { warn: jest.fn() },
  });
  return { w, maker, clipAudio, shareFiles };
}

describe("wrapped services (D37)", () => {
  it("one video of the whole story, the clip's audio under its slide", async () => {
    const video = { blob: new Blob(["mp4"], { type: "video/mp4" }), ext: "mp4" };
    const { w, maker, shareFiles } = setup({ video });
    const prep = w.prepare();
    const r = await w.make({ slides, layouts, timeline, share, fps: 30, prep });
    expect(r).toMatchObject({ kind: "video", title: "My night, wrapped" });
    expect(r.files[0].name).toBe("night-wrapped-2026-12-10.mp4");
    const o = maker.video.mock.calls[0][0];
    expect(o.audio.map((a) => a.index)).toEqual([1]);
    expect(o.peaks).toEqual([null, [0, 0.5, 1, 0.25], null]);
    expect(maker.release).toHaveBeenCalledWith(prep);
    await w.send(r);
    expect(shareFiles).toHaveBeenCalledWith(r.files, { title: "My night, wrapped", text: "t" });
  });

  it("falls back to a PNG of the outro; a missing clip is just silence", async () => {
    const { w, maker } = setup({ clip: null });
    const r = await w.make({ slides, layouts, timeline, share, fps: 30, prep: w.prepare() });
    expect(r.kind).toBe("image");
    expect(r.files[0].name).toBe("night-wrapped-2026-12-10.png");
    expect(maker.video.mock.calls[0][0].audio).toEqual([]);
    expect(maker.image).toHaveBeenCalledWith(expect.objectContaining({ layout: layouts[2], count: 3 }));
  });

  it("player clips: waveform, duration and play on the unlocked context", async () => {
    const { w, clipAudio } = setup();
    const c = await w.clip("c1", 4);
    expect(c.peaks).toEqual([0, 0.5, 1, 0.25]);
    expect(c.durationSec).toBeCloseTo(4 / 16000);
    await c.play();
    expect(clipAudio.play).toHaveBeenCalled();
    w.unlock();
    expect(clipAudio.unlock).toHaveBeenCalled();
    expect(await setup({ clip: null }).w.clip("gone", 4)).toBeNull();
  });
});
