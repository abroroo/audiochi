/**
 * Wrapped story services (07 "Wrapped", D36, D37): clips for the player (waveform + play on
 * the context the person unlocked with a tap), and the shareable video of the whole story,
 * or a PNG of the outro when video cannot be made. Slides, layouts and the timeline come
 * from the pure view layer; consent (D33) is settled before `make` is called.
 */

/**
 * @param {{ clipStore: any, maker: any, clipAudio: any, decodeWav: Function,
 *   peaks: Function, shareFiles: Function, log?: any }} deps
 */
export function createWrapped({ clipStore, maker, clipAudio, decodeWav, peaks, shareFiles, log }) {
  async function loadWav(clipId) {
    const blob = await clipStore.read(clipId).catch(() => null);
    if (!blob) return null;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { bytes, ...decodeWav(bytes) };
  }

  return {
    /** Call from the tap that opens the story (iOS starts audio only in a gesture). */
    unlock: () => clipAudio.unlock(),
    audible: () => clipAudio.audible(),
    pause: () => clipAudio.pause(),
    resume: () => clipAudio.resume(),

    /**
     * A clip slide's waveform and a way to play it, or null when the file is gone.
     * @returns {Promise<null | { peaks: number[], durationSec: number,
     *   play: () => Promise<{ duration: number, elapsed: () => number, stop: () => void }> }>}
     */
    async clip(clipId, bars) {
      const wav = await loadWav(clipId);
      if (!wav) return null;
      return {
        peaks: peaks(wav.samples, bars),
        durationSec: wav.samples.length / wav.sampleRate,
        play: () => clipAudio.play(wav),
      };
    },

    canVideo: () => maker.canVideo(),
    /** Call inside the share tap, before any await. */
    prepare: () => maker.prepare(),

    /**
     * @param {{ slides: any[], layouts: any[], timeline: any, share: { title: string,
     *   text: string, fileBase: string }, fps: number, prep?: any, canvas?: any,
     *   reduced?: boolean, onProgress?: (p: number) => void }} o
     */
    async make(o) {
      const { slides, layouts, timeline, share, fps, prep = null, canvas, reduced, art } = o;
      const { onProgress } = o;
      try {
        const wavs = await Promise.all(slides.map((s) => s.clip && loadWav(s.clip.clipId)));
        const waveOf = (w, i) => {
          const wave = layouts[i].wave;
          return w && wave ? peaks(w.samples, wave.bars) : null;
        };
        const bars = wavs.map(waveOf);
        const audio = wavs.flatMap((wav, index) => (wav ? [{ index, wav }] : []));
        const base = { title: share.title, text: share.text };
        if (prep) {
          try {
            const v = await maker.video({
              ...{ prep, canvas, layouts, peaks: bars, timeline, audio, fps, reduced, art },
              onProgress,
            });
            const name = `${share.fileBase}.${v.ext}`;
            return { ...base, kind: "video", files: [{ blob: v.blob, name }] };
          } catch (err) {
            log?.warn("wrapped", `video failed, making a picture: ${err?.message}`);
          }
        }
        const outro = { canvas, layout: layouts.at(-1), count: layouts.length };
        const png = await maker.image(outro);
        return { ...base, kind: "image", files: [{ blob: png, name: `${share.fileBase}.png` }] };
      } finally {
        maker.release(prep);
      }
    },

    /** Call straight from the second tap. */
    send: (r) => shareFiles(r.files, { title: r.title, text: r.text }),
  };
}
