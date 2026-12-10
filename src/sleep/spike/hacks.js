// Opt-in keep-alive experiments, off by default (docs/sleep/02-platform.md):
// silentAudioHack loops a silent WAV; videoKeepAwake loops a tiny muted inline video
// (the NoSleep.js trick). Both must start inside the Start tap.
import { silentWav } from "./wav";

export const KEEPAWAKE_VIDEO_URL = "/sleep-spike-keepawake.mp4";

/** @param {Document} doc @returns {Promise<{ stop(): void }>} */
export async function startSilentAudio(doc) {
  const url = URL.createObjectURL(new Blob([silentWav(2)], { type: "audio/wav" }));
  const audio = doc.createElement("audio");
  audio.src = url;
  audio.loop = true;
  audio.setAttribute("playsinline", "");
  await audio.play();
  return {
    stop() {
      audio.pause();
      audio.removeAttribute("src");
      URL.revokeObjectURL(url);
    },
  };
}

/** @param {Document} doc @returns {Promise<{ stop(): void }>} */
export async function startVideoKeepAwake(doc) {
  const video = doc.createElement("video");
  video.src = KEEPAWAKE_VIDEO_URL;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("aria-hidden", "true");
  Object.assign(video.style, {
    position: "fixed", width: "1px", height: "1px", opacity: "0.01", pointerEvents: "none",
    left: "0", bottom: "0",
  });
  doc.body.appendChild(video);
  try {
    await video.play();
  } catch (err) {
    video.remove();
    throw err;
  }
  return {
    stop() {
      video.pause();
      video.remove();
    },
  };
}
