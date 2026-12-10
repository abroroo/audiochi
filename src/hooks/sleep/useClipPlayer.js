"use client";
/**
 * One shared <audio> element for the clip list (07 "Clip review"): play / pause, a cheap
 * scrubber (time only, no waveform), and the "missing" state when the file is gone.
 */
import { useCallback, useEffect, useRef, useState } from "react";

/** @param {{ clipUrl: (id: string) => Promise<string|null>, revokeUrl: (u: string) => void }} io */
export default function useClipPlayer({ clipUrl, revokeUrl }) {
  const audio = useRef(null);
  const url = useRef(null);
  const [s, setS] = useState({ id: null, state: "idle", time: 0, duration: 0 });

  const release = useCallback(() => {
    if (url.current) revokeUrl(url.current);
    url.current = null;
  }, [revokeUrl]);

  useEffect(() => release, [release]);

  const play = useCallback(
    async (clipId) => {
      const el = audio.current;
      if (!el) return;
      if (s.id === clipId && s.state === "paused") {
        await el.play().catch(() => {});
        return;
      }
      release();
      setS({ id: clipId, state: "loading", time: 0, duration: 0 });
      const u = await clipUrl(clipId).catch(() => null);
      if (!u) return setS({ id: clipId, state: "missing", time: 0, duration: 0 });
      url.current = u;
      el.src = u;
      await el.play().catch(() => setS((x) => ({ ...x, state: "paused" })));
    },
    [s.id, s.state, clipUrl, release],
  );

  const events = {
    onPlay: () => setS((x) => ({ ...x, state: "playing" })),
    onPause: () => setS((x) => ({ ...x, state: x.state === "missing" ? x.state : "paused" })),
    onEnded: () => setS((x) => ({ ...x, state: "paused", time: 0 })),
    // Read the element now: React clears currentTarget before a state updater runs.
    onTimeUpdate: (e) => {
      const time = e.currentTarget.currentTime;
      setS((x) => ({ ...x, time }));
    },
    onLoadedMetadata: (e) => {
      const duration = Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0;
      setS((x) => ({ ...x, duration }));
    },
  };
  return {
    audioRef: audio,
    events,
    player: s,
    play,
    pause: () => audio.current?.pause(),
    seek: (t) => {
      if (audio.current) audio.current.currentTime = t;
    },
  };
}
