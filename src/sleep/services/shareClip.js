/**
 * "Caught you" share (07 "Share a clip", D32): turns one kept clip into a short video card, or
 * a PNG card plus the WAV when video cannot be made, then hands the files to the share sheet.
 * Two taps on purpose: `prepare` + `make` run from the first tap (iOS starts audio only in a
 * gesture), `send` from the second (iOS opens the share sheet only in a gesture).
 */

/**
 * @typedef {{ kind: "video"|"image", files: { blob: Blob, name: string }[], title: string,
 *   text: string }} ShareResult
 * @param {{ clipStore: any, maker: any, decodeWav: (b: Uint8Array) => any,
 *   peaks: (s: ArrayLike<number>, n: number) => number[], shareFiles: Function, log?: any }} deps
 */
export function createShareClip({ clipStore, maker, decodeWav, peaks, shareFiles, log }) {
  return {
    /** True when this browser can make the video (otherwise a picture and the WAV). */
    canVideo: () => maker.canVideo(),

    /** Call inside the first tap, before any await. @returns {any} pass it to make() */
    prepare: () => maker.prepare(),

    /**
     * @param {{ clipId: string, card: { fileBase: string, title: string, text: string },
     *   layout: any, size: { maxSec: number, fps: number }, prep?: any, canvas?: any,
     *   onProgress?: (p: number) => void }} o
     * @returns {Promise<ShareResult>}
     */
    async make({ clipId, card, layout, size, prep = null, canvas, onProgress }) {
      try {
        const blob = await clipStore.read(clipId);
        if (!blob) throw Object.assign(new Error("Recording was removed"), { code: "missing" });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const wav = { bytes, ...decodeWav(bytes) };
        const bars = peaks(wav.samples, layout.wave.bars);
        const base = { title: card.title, text: card.text };
        if (prep) {
          try {
            const o = { prep, canvas, layout, peaks: bars, wav, ...size, onProgress };
            const v = await maker.video(o);
            const name = `${card.fileBase}.${v.ext}`;
            return { ...base, kind: "video", files: [{ blob: v.blob, name }] };
          } catch (err) {
            log?.warn("share", `video failed, making a picture: ${err?.message}`);
          }
        }
        const png = await maker.image({ canvas, layout, peaks: bars });
        const audio = new Blob([bytes], { type: "audio/wav" });
        return {
          ...base,
          kind: "image",
          files: [
            { blob: png, name: `${card.fileBase}.png` },
            { blob: audio, name: `${card.fileBase}.wav` },
          ],
        };
      } finally {
        maker.release(prep);
      }
    },

    /**
     * Call straight from the second tap.
     * @param {ShareResult} result
     * @returns {Promise<"shared"|"downloaded"|"cancelled">}
     */
    send: (result) => shareFiles(result.files, { title: result.title, text: result.text }),
  };
}
