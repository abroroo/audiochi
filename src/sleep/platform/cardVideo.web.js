/**
 * Makes the "Caught you" card as a short video (canvas.captureStream + the clip's audio through
 * a MediaStreamAudioDestinationNode + MediaRecorder) or, when that cannot work, a PNG (D32).
 * iOS: the AudioContext must be created and resumed inside the tap (`prepare`), Safari records
 * video/mp4, and the clip plays in real time (a 10 s clip takes about 10 s to make).
 */
import { drawCard } from "./cardDraw.web";

const MIMES = [
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];
const STALL_MS = 3000; // the audio clock did not move: give up and make a picture

/** @param {{ g: any }} deps  g = window */
export function createCardMaker({ g }) {
  const AC = g.AudioContext || g.webkitAudioContext;
  const MR = g.MediaRecorder;
  const pickMime = () => (MR?.isTypeSupported ? MIMES.find((m) => MR.isTypeSupported(m)) : null);
  const canvasFor = (c, L) => {
    const cv = (typeof c === "function" ? c() : c) || g.document.createElement("canvas");
    cv.width = L.width;
    cv.height = L.height;
    return cv;
  };
  const canVideo = () =>
    !!(AC && MR && g.MediaStream && pickMime()) &&
    typeof g.HTMLCanvasElement?.prototype.captureStream === "function";

  async function decode(ctx, wav) {
    try {
      return await ctx.decodeAudioData(wav.bytes.slice().buffer);
    } catch {
      const buf = ctx.createBuffer(1, wav.samples.length, wav.sampleRate);
      buf.getChannelData(0).set(Float32Array.from(wav.samples, (x) => x / 32768));
      return buf;
    }
  }

  return {
    canVideo,
    mime: pickMime,
    /** Call inside the tap, before any await. @returns {{ ctx: AudioContext }|null} */
    prepare() {
      if (!canVideo()) return null;
      try {
        const ctx = new AC();
        ctx.resume?.().catch(() => {});
        return { ctx };
      } catch {
        return null;
      }
    },
    release(prep) {
      prep?.ctx?.close?.().catch(() => {});
    },

    /**
     * `canvas` may be a getter: the preview canvas mounts after the tap that started this.
     * @param {{ prep: { ctx: AudioContext }, canvas?: any, layout: any,
     *   peaks: number[], wav: { bytes: Uint8Array, samples: Int16Array, sampleRate: number },
     *   maxSec: number, fps: number, onProgress?: (p: number) => void }} o
     * @returns {Promise<{ blob: Blob, ext: string }>}
     */
    async video({ prep, canvas, layout, peaks, wav, maxSec, fps, onProgress }) {
      const { ctx } = prep;
      if (ctx.state !== "running") await ctx.resume();
      const buffer = await decode(ctx, wav);
      const dur = Math.min(buffer.duration, maxSec);
      const cv = canvasFor(canvas, layout);
      const c2d = cv.getContext("2d");
      drawCard(c2d, layout, peaks, 0, 0, dur);
      const dest = ctx.createMediaStreamDestination();
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(dest);
      const video = cv.captureStream(fps);
      const tracks = [...video.getVideoTracks(), ...dest.stream.getAudioTracks()];
      const mimeType = pickMime();
      const rec = new MR(new g.MediaStream(tracks), {
        mimeType,
        videoBitsPerSecond: 2_500_000,
        audioBitsPerSecond: 128_000,
      });
      const chunks = [];
      rec.ondataavailable = (e) => e.data?.size && chunks.push(e.data);
      const stopped = new Promise((res, rej) => {
        rec.onstop = res;
        rec.onerror = (e) => rej(e?.error || new Error("recorder failed"));
      });
      try {
        rec.start(250);
        const t0 = ctx.currentTime + 0.15;
        src.start(t0);
        const draw = (p, t) => drawCard(c2d, layout, peaks, p, t, dur);
        await animate({ g, ctx, t0, dur, draw, onProgress });
        rec.stop();
        await stopped;
      } finally {
        tracks.forEach((t) => t.stop());
        if (rec.state !== "inactive") rec.stop();
      }
      const type = mimeType.split(";")[0];
      const blob = new g.Blob(chunks, { type });
      if (!blob.size) throw new Error("empty video");
      return { blob, ext: type === "video/mp4" ? "mp4" : "webm" };
    },

    /** The finished card as a PNG. @returns {Promise<Blob>} */
    async image({ canvas, layout, peaks }) {
      const cv = canvasFor(canvas, layout);
      drawCard(cv.getContext("2d"), layout, peaks, 1, 1);
      return new Promise((res, rej) =>
        cv.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"),
      );
    },
  };
}

/** Redraw every frame from the audio clock until the clip (plus a short tail) has played. */
function animate({ g, ctx, t0, dur, draw, onProgress }) {
  const raf = g.requestAnimationFrame?.bind(g) || ((fn) => g.setTimeout(fn, 33));
  return new Promise((resolve, reject) => {
    let last = ctx.currentTime;
    let lastMove = g.performance.now();
    const frame = () => {
      const now = ctx.currentTime;
      if (now !== last) [last, lastMove] = [now, g.performance.now()];
      else if (g.performance.now() - lastMove > STALL_MS) return reject(new Error("audio stalled"));
      const t = Math.max(0, now - t0);
      const p = Math.min(1, t / dur);
      draw(p, t);
      onProgress?.(p);
      if (t >= dur + 0.4) resolve();
      else raf(frame);
    };
    raf(frame);
  });
}
