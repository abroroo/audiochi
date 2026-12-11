/** @jest-environment jsdom */
import { createShareFiles } from "./files.web";
import { createCardMaker } from "./cardVideo.web";
import { drawCard } from "./cardDraw.web";
import { cardLayout, shareCardModel } from "../view/shareCard";

const files = [
  { blob: new Blob(["a"], { type: "image/png" }), name: "c.png" },
  { blob: new Blob(["b"], { type: "audio/wav" }), name: "c.wav" },
];

function shareFiles(nav) {
  const URLImpl = { createObjectURL: jest.fn(() => "blob:x"), revokeObjectURL: jest.fn() };
  const send = createShareFiles({ nav, doc: document, URLImpl, FileImpl: File, setTimeout });
  return { send, URLImpl };
}

describe("share files", () => {
  it("opens the share sheet with every file when the browser can share them", async () => {
    const nav = { canShare: jest.fn(() => true), share: jest.fn(async () => {}) };
    const { send } = shareFiles(nav);
    expect(await send(files, { title: "Caught you", text: "Exhibit A." })).toBe("shared");
    const arg = nav.share.mock.calls[0][0];
    expect(arg.files.map((f) => [f.name, f.type])).toEqual([
      ["c.png", "image/png"],
      ["c.wav", "audio/wav"],
    ]);
    expect(arg).toMatchObject({ title: "Caught you", text: "Exhibit A." });
  });

  it("calls share before any await (the tap's gesture must still count)", () => {
    const nav = { canShare: () => true, share: jest.fn(() => new Promise(() => {})) };
    shareFiles(nav).send(files);
    expect(nav.share).toHaveBeenCalledTimes(1); // synchronously, inside the same tick
  });

  it("a closed share sheet is 'cancelled', not an error and not a download", async () => {
    const abort = Object.assign(new Error("no"), { name: "AbortError" });
    const nav = { canShare: () => true, share: jest.fn(async () => Promise.reject(abort)) };
    const { send, URLImpl } = shareFiles(nav);
    expect(await send(files)).toBe("cancelled");
    expect(URLImpl.createObjectURL).not.toHaveBeenCalled();
  });

  it("downloads each file when sharing files is not possible", async () => {
    const { send, URLImpl } = shareFiles({ canShare: () => false });
    expect(await send(files)).toBe("downloaded");
    expect(URLImpl.createObjectURL).toHaveBeenCalledTimes(2);
  });
});

const ROW = { verdict: "me", clsLabel: "Snoring", band: null, start: 0, tz: "UTC" };
const layout = () => cardLayout(shareCardModel(ROW, { rand: () => 0 }));

describe("card maker", () => {
  const fakeG = (patch = {}) => ({
    document,
    HTMLCanvasElement: { prototype: { captureStream() {} } },
    MediaStream: function MediaStream() {},
    AudioContext: jest.fn(function AC() {
      this.resume = jest.fn(async () => {});
      this.close = jest.fn(async () => {});
    }),
    MediaRecorder: { isTypeSupported: (m) => m === "video/mp4" },
    ...patch,
  });

  it("picks the first supported type (mp4 on iOS) and prepares audio inside the tap", () => {
    const g = fakeG();
    const maker = createCardMaker({ g });
    expect(maker.canVideo()).toBe(true);
    expect(maker.mime()).toBe("video/mp4");
    const prep = maker.prepare();
    expect(prep.ctx.resume).toHaveBeenCalled();
    maker.release(prep);
    expect(prep.ctx.close).toHaveBeenCalled();
    maker.release(null);
  });

  it("no MediaRecorder, no captureStream or no type: no video, prepare returns null", () => {
    for (const patch of [
      { MediaRecorder: undefined },
      { HTMLCanvasElement: { prototype: {} } },
      { MediaRecorder: { isTypeSupported: () => false } },
    ]) {
      const maker = createCardMaker({ g: fakeG(patch) });
      expect(maker.canVideo()).toBe(false);
      expect(maker.prepare()).toBeNull();
    }
  });

  it("draws the finished card as a PNG on the given (or a getter's) canvas", async () => {
    const canvas = document.createElement("canvas");
    canvas.toBlob = (cb, type) => cb(new Blob(["png"], { type }));
    const maker = createCardMaker({ g: fakeG() });
    const png = await maker.image({ canvas: () => canvas, layout: layout(), peaks: [0.2, 1] });
    expect(png.type).toBe("image/png");
    expect([canvas.width, canvas.height]).toEqual([720, 1280]);
  });
});

describe("drawCard", () => {
  it("draws every text and one bar per peak, coloured up to the play position", () => {
    const ctx = document.createElement("canvas").getContext("2d");
    const L = layout();
    const peaks = new Array(L.wave.bars).fill(0.5);
    drawCard(ctx, L, peaks, 0.5, 2, 6);
    const calls = ctx.__getEvents().filter((e) => e.type === "fillText");
    const texts = calls.map((e) => e.props.text);
    const want = ["Caught you", "Caught: Me", "REC", "0:03 / 0:06"];
    expect(texts).toEqual(expect.arrayContaining(want));
    const bars = ctx.__getEvents().filter((e) => e.type === "fillRect" && e.props.height > 6);
    expect(bars.length).toBeGreaterThanOrEqual(L.wave.bars);
  });
});
