"use client";
/**
 * One event in the clip list (07 "Clip review"): play, time scrubber, star, share, delete,
 * labels.
 */
import { useState } from "react";
import LabelButtons from "./LabelButtons";
import SharePanel from "./SharePanel";

const fmt = (s) => `0:${String(Math.floor(s || 0)).padStart(2, "0")}`;

/**
 * @param {{ row: any, player: any, onPlay: Function, onPause: Function, onSeek: Function,
 *   onStar: Function, onRemove: Function, onLabel: Function, onUnlabel: Function,
 *   people?: any[], onAddPerson?: Function, personError?: string|null,
 *   sharing: any }} props  sharing = useShareClip()
 */
export default function ClipRow(props) {
  const { row, player, onPlay, onPause, onSeek, onStar, onRemove, onLabel, onUnlabel } = props;
  const { sharing, people, onAddPerson, personError } = props;
  const shareOpen = sharing.share.id === row.id && sharing.share.state !== "idle";
  const [confirm, setConfirm] = useState(false);
  const mine = player.id === row.clipId;
  const playing = mine && player.state === "playing";
  const missing = mine && player.state === "missing";
  return (
    <li className="flex flex-col gap-2 border border-[var(--line)] p-3">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center font-mono text-xs text-black"
          style={{ background: row.color }}
        >
          {row.letter}
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="font-medium">{row.clsLabel}</span>{" "}
          <span className="font-mono text-xs text-white/60">
            {row.time} · {row.duration}
            {row.band && ` · ${row.band}`}
          </span>
        </span>
        {row.clipState === "ready" && !missing && (
          <button
            type="button"
            className="btn btn--small w-14"
            onClick={() => (playing ? onPause() : onPlay(row.clipId))}
            aria-label={`${playing ? "Pause" : "Play"} ${row.clsLabel} at ${row.time}`}
          >
            {playing ? "❚❚" : "▶"}
          </button>
        )}
      </div>
      {row.clipState === "noClip" && (
        <p className="text-xs text-white/50">No recording kept for this event.</p>
      )}
      {missing && <p className="text-xs text-amber-200/80">Recording was removed.</p>}
      {mine && !missing && player.duration > 0 && (
        <label className="flex items-center gap-2 font-mono text-[11px] text-white/60">
          <span className="sr-only">Position</span>
          {fmt(player.time)}
          <input
            type="range"
            min="0"
            max={player.duration}
            step="0.1"
            value={player.time}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="min-h-[44px] flex-1 accent-[#fb923c]"
          />
          {fmt(player.duration)}
        </label>
      )}
      <LabelButtons
        row={row}
        people={people}
        onLabel={onLabel}
        onUnlabel={onUnlabel}
        onAddPerson={onAddPerson}
        error={personError}
      />
      {row.clipState === "ready" && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn btn--small"
            aria-pressed={row.starred}
            onClick={() => onStar(row)}
          >
            {row.starred ? "★ Kept" : "☆ Keep"}
          </button>
          {sharing.rule(row).allowed && (
            <button
              type="button"
              className="btn btn--small"
              aria-expanded={shareOpen}
              disabled={shareOpen && sharing.share.state === "making"}
              onClick={() => sharing.start(row)}
            >
              Share
            </button>
          )}
          {confirm ? (
            <button
              type="button"
              className="btn btn--small btn--danger"
              onClick={() => onRemove(row)}
            >
              Delete recording?
            </button>
          ) : (
            <button type="button" className="btn btn--small" onClick={() => setConfirm(true)}>
              Delete
            </button>
          )}
        </div>
      )}
      {shareOpen && (
        <SharePanel
          s={sharing.share}
          canvasRef={sharing.canvasRef}
          onConfirm={sharing.confirm}
          onSend={sharing.send}
          onClose={sharing.close}
          onRetry={sharing.confirm}
        />
      )}
    </li>
  );
}
