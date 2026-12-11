"use client";
/**
 * "Caught you" share panel under a clip (07 "Share a clip", D32): first an explicit OK for
 * clips not labelled Me, then a live preview of the card while it is made, then a Share button
 * (its own tap, so the share sheet opens on iOS).
 */

const pct = (p) => `${Math.round(p * 100)} %`;

function status(s) {
  if (s.state === "making") return `Making your clip… ${pct(s.progress)}`;
  if (s.state === "ready" && s.result?.kind === "video") return "Your clip is ready.";
  if (s.state === "ready") return "No video on this browser: a card and the sound instead.";
  return s.note;
}

function AskFirst({ onConfirm, onClose }) {
  return (
    <div
      role="region"
      aria-label="Share this clip"
      className="flex flex-col gap-2 border border-[rgba(251,146,60,0.45)] p-3"
    >
      <p className="text-sm text-[#ffd8b5]">Share with their OK 🙂</p>
      <p className="text-xs text-white/65">
        Someone else may be on this clip. Only share it if they said yes.
      </p>
      <div className="flex gap-2">
        <button type="button" className="btn btn--accent flex-1" onClick={onConfirm}>
          They&apos;re OK with this
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/**
 * @param {{ s: any, canvasRef: any, onConfirm: Function, onSend: Function, onClose: Function,
 *   onRetry: Function }} props  s = useShareClip().share
 */
export default function SharePanel({ s, canvasRef, onConfirm, onSend, onClose, onRetry }) {
  if (s.state === "confirm") return <AskFirst onConfirm={onConfirm} onClose={onClose} />;
  const card = s.card;
  return (
    <div
      role="region"
      aria-label="Share this clip"
      className="flex flex-col items-center gap-2 border border-[rgba(251,146,60,0.45)] p-3"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${card.headline}. ${card.who}, ${card.time}. ${card.caption}.`}
        className="aspect-[9/16] w-44 max-w-full bg-black"
      />
      <p aria-live="polite" className="min-h-[1.25rem] text-center text-xs text-white/65">
        {status(s)}
      </p>
      {s.state === "making" && (
        <div className="h-1 w-full bg-white/10" aria-hidden="true">
          <div className="h-full bg-[var(--accent)]" style={{ width: pct(s.progress) }} />
        </div>
      )}
      <div className="flex w-full gap-2">
        {s.state === "ready" && (
          <button type="button" className="btn btn--accent flex-1" onClick={onSend}>
            {s.result.kind === "video" ? "Share video" : "Share card + sound"}
          </button>
        )}
        {s.state === "error" && (
          <button type="button" className="btn flex-1" onClick={onRetry}>
            Try again
          </button>
        )}
        <button
          type="button"
          className={`btn ${s.state === "ready" || s.state === "error" ? "" : "flex-1"}`}
          onClick={onClose}
        >
          {s.state === "sent" ? "Done" : "Close"}
        </button>
      </div>
    </div>
  );
}
