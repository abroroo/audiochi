"use client";
/**
 * "Share my wrapped" sheet over the story (07 "Wrapped", D37): ask once when a clip is not
 * labelled Me (D33), a live preview while the video is made, then Share (its own tap).
 */

const SHEET =
  "absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-3 border-t border-white/15 " +
  "bg-[#07060c] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-4";
const pct = (p) => `${Math.round(p * 100)} %`;

function status(s) {
  if (s.state === "making") return `Making your video… ${pct(s.progress)}`;
  if (s.state === "ready" && s.result?.kind === "video") return "Your video is ready.";
  if (s.state === "ready") return "No video on this browser: here is your summary card.";
  return s.note;
}

/** @param {{ x: any }} props  x = useWrappedShare() */
export default function WrappedSharePanel({ x }) {
  const s = x.share;
  if (s.state === "idle") return null;
  return (
    <div
      role="dialog"
      aria-label="Share my wrapped"
      className={SHEET}
    >
      {s.state === "confirm" ? (
        <>
          <p className="text-sm text-[#ffd8b5]">Share with their OK 🙂</p>
          <p className="text-center text-xs text-white/65">
            Your story has a clip that may have someone else on it.
          </p>
          <button type="button" className="btn btn--accent w-full" onClick={x.withClips}>
            They&apos;re OK with this
          </button>
          <button type="button" className="btn w-full" onClick={x.withoutClips}>
            Leave clips out
          </button>
        </>
      ) : (
        <>
          <canvas ref={x.canvasRef} aria-hidden="true" className="aspect-[9/16] h-40 bg-black" />
          <p aria-live="polite" className="text-center text-xs text-white/70">
            {status(s)}
          </p>
          {s.state === "making" && (
            <div className="h-1 w-full bg-white/10" aria-hidden="true">
              <div className="h-full bg-[var(--accent)]" style={{ width: pct(s.progress) }} />
            </div>
          )}
          {s.state === "ready" && (
            <button type="button" className="btn btn--accent w-full" onClick={x.send}>
              {s.result.kind === "video" ? "Share video" : "Share picture"}
            </button>
          )}
          {s.state === "error" && (
            <button type="button" className="btn w-full" onClick={x.retry}>
              Try again
            </button>
          )}
        </>
      )}
      <button type="button" className="btn w-full" onClick={x.close}>
        {s.state === "sent" ? "Done" : "Cancel"}
      </button>
    </div>
  );
}
