/**
 * Clip audio for the story player (D37): decode a kept WAV and play it on an AudioContext the
 * person unlocked with a tap (iOS only starts audio in a gesture; later starts on a running
 * context are fine). Hold to pause suspends the whole context, so audio and story stop together.
 */

/** WAV bytes → AudioBuffer; falls back to the parsed samples when decoding fails. */
export async function decodeClip(ctx, wav) {
  try {
    return await ctx.decodeAudioData(wav.bytes.slice().buffer);
  } catch {
    const buf = ctx.createBuffer(1, wav.samples.length, wav.sampleRate);
    buf.getChannelData(0).set(Float32Array.from(wav.samples, (x) => x / 32768));
    return buf;
  }
}

/** @param {{ g: any }} deps  g = window */
export function createClipAudio({ g }) {
  const AC = g.AudioContext || g.webkitAudioContext;
  let shared = null;
  return {
    /** Create or wake the player's context; call from a tap. @returns {{ ctx: any }|null} */
    unlock() {
      if (!AC) return null;
      try {
        if (!shared || shared.ctx.state === "closed") shared = { ctx: new AC() };
        shared.ctx.resume?.().catch(() => {});
        return shared;
      } catch {
        return null;
      }
    },
    /** @returns {boolean} true when sound will be heard (the context is running) */
    audible: () => shared?.ctx.state === "running",
    /**
     * @returns {Promise<{ duration: number, elapsed: () => number, stop: () => void }>}
     */
    async play(wav) {
      const { ctx } = shared || this.unlock();
      const src = ctx.createBufferSource();
      src.buffer = await decodeClip(ctx, wav);
      src.connect(ctx.destination);
      const at = ctx.currentTime + 0.05;
      src.start(at);
      return {
        duration: src.buffer.duration,
        elapsed: () => Math.max(0, ctx.currentTime - at),
        stop: () => {
          try {
            src.stop();
          } catch {
            // already stopped
          }
        },
      };
    },
    pause: () => shared?.ctx.suspend?.().catch(() => {}),
    resume: () => shared?.ctx.resume?.().catch(() => {}),
  };
}
