/** @jest-environment node */
import { createShareClip } from "./shareClip";
import { encodeWav, parseWav } from "../clips/wav";
import { peaks } from "../clips/peaks";

const wavBlob = () => new Blob([encodeWav(Int16Array.from([0, 900, -1800, 300]), 16000)]);
const card = { fileBase: "caught-you-0312", title: "Caught you", text: "Exhibit A." };
const layout = { wave: { bars: 4 } };
const size = { maxSec: 15, fps: 30 };

function setup({ clip = wavBlob(), video = null } = {}) {
  const maker = {
    canVideo: () => true,
    prepare: jest.fn(() => ({ ctx: "ctx" })),
    release: jest.fn(),
    video: jest.fn(async () => {
      if (!video) throw new Error("no recorder");
      return video;
    }),
    image: jest.fn(async () => new Blob(["png"], { type: "image/png" })),
  };
  const shareFiles = jest.fn(async () => "shared");
  const log = { warn: jest.fn() };
  const clipStore = { read: jest.fn(async () => clip) };
  const share = createShareClip({ clipStore, maker, decodeWav: parseWav, peaks, shareFiles, log });
  return { share, maker, shareFiles, log, clipStore };
}

describe("share a clip", () => {
  it("makes a video from the clip's real samples and shares it", async () => {
    const video = { blob: new Blob(["mp4"], { type: "video/mp4" }), ext: "mp4" };
    const { share, maker, shareFiles } = setup({ video });
    const prep = share.prepare();
    const onProgress = jest.fn();
    const r = await share.make({ clipId: "c1", card, layout, size, prep, onProgress });
    expect(r).toMatchObject({ kind: "video", title: "Caught you", text: "Exhibit A." });
    expect(r.files.map((f) => f.name)).toEqual(["caught-you-0312.mp4"]);
    const args = maker.video.mock.calls[0][0];
    expect(args).toMatchObject({ prep, maxSec: 15, fps: 30, onProgress });
    expect(args.peaks).toEqual([0, 0.5, 1, 1 / 6]);
    expect(args.wav.sampleRate).toBe(16000);
    expect(maker.release).toHaveBeenCalledWith(prep);
    expect(await share.send(r)).toBe("shared");
    expect(shareFiles).toHaveBeenCalledWith(r.files, { title: "Caught you", text: "Exhibit A." });
  });

  it("falls back to a PNG card plus the WAV when the video fails", async () => {
    const { share, maker, log } = setup();
    const prep = share.prepare();
    const r = await share.make({ clipId: "c1", card, layout, size, prep });
    expect(r.kind).toBe("image");
    expect(r.files.map((f) => [f.name, f.blob.type])).toEqual([
      ["caught-you-0312.png", "image/png"],
      ["caught-you-0312.wav", "audio/wav"],
    ]);
    expect(log.warn).toHaveBeenCalledWith("share", expect.stringContaining("no recorder"));
    expect(maker.release).toHaveBeenCalledWith(prep);
  });

  it("without video support it goes straight to the picture", async () => {
    const { share, maker } = setup();
    const r = await share.make({ clipId: "c1", card, layout, size, prep: null });
    expect(r.kind).toBe("image");
    expect(maker.video).not.toHaveBeenCalled();
  });

  it("a removed recording is a 'missing' error, and audio is still released", async () => {
    const { share, maker } = setup({ clip: null });
    const prep = share.prepare();
    await expect(share.make({ clipId: "gone", card, layout, size, prep })).rejects.toMatchObject({
      code: "missing",
    });
    expect(maker.release).toHaveBeenCalledWith(prep);
  });
});
