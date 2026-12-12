"use client";
/**
 * "Share my wrapped" (07 "Wrapped", D37): renders the whole story as one 9:16 video (≤ 30 s)
 * or a PNG of the outro. D33: talk is never in it; when a clip is not labelled Me the person
 * is asked once ("They're OK with this") or leaves clips out (a numbers-only video). The tap
 * that starts rendering prepares audio; Share is its own tap (iOS share sheet).
 */
import { useCallback, useRef, useState } from "react";
import {
  shareableSlides,
  slideLayout,
  STORY,
  wrappedConsent,
  wrappedTimeline,
} from "../../sleep/view";

const IDLE = { state: "idle", progress: 0, result: null, note: null, withClips: true };

/** @param {{ story: any, api: any, art?: any }} o api = engine.wrapped, art = landscape frames */
export default function useWrappedShare({ story, api, art = null }) {
  const [s, setS] = useState(IDLE);
  const canvasRef = useRef(null);
  const job = useRef(0);
  const consent = story ? wrappedConsent(story.slides) : { clips: [], needsOk: false };

  const make = useCallback(
    async (withClips) => {
      if (!api || !story) return;
      const prep = api.prepare(); // inside the tap (iOS audio)
      const n = ++job.current;
      const mine = () => job.current === n;
      setS({ ...IDLE, state: "making", withClips });
      const slides = shareableSlides(story.slides, withClips);
      const layouts = slides.map((x) => slideLayout(x, STORY, { withClip: withClips }));
      let shown = 0;
      try {
        const result = await api.make({
          slides,
          layouts,
          timeline: wrappedTimeline(slides, { withClips }),
          share: story.share,
          fps: STORY.fps,
          art,
          prep,
          canvas: () => canvasRef.current,
          onProgress: (p) => {
            if (!mine() || p - shown < 0.04) return;
            shown = p;
            setS((x) => ({ ...x, progress: p }));
          },
        });
        if (mine()) setS((x) => ({ ...x, state: "ready", progress: 1, result }));
      } catch {
        if (mine()) setS((x) => ({ ...x, state: "error", note: "Couldn't make the video." }));
      }
    },
    [api, story, art],
  );

  /** The share button: ask first when a clip is not labelled Me (D33). */
  const start = useCallback(() => {
    if (consent.needsOk) setS({ ...IDLE, state: "confirm" });
    else make(consent.clips.length > 0);
  }, [consent.needsOk, consent.clips.length, make]);

  // No await before api.send: the share sheet needs this tap's gesture.
  const send = useCallback(() => {
    if (!api || !s.result) return;
    api.send(s.result).then(
      (how) => {
        if (how === "cancelled") return;
        const note = how === "shared" ? "Shared." : "Saved to your downloads.";
        setS((x) => ({ ...x, state: "sent", note }));
      },
      () => setS((x) => ({ ...x, state: "error", note: "Couldn't share. Try again." })),
    );
  }, [api, s.result]);

  const close = useCallback(() => {
    job.current++;
    setS(IDLE);
  }, []);

  return {
    share: s,
    canvasRef,
    start,
    withClips: () => make(true),
    withoutClips: () => make(false),
    retry: () => make(s.withClips),
    send,
    close,
  };
}
