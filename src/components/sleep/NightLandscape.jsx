"use client";
/**
 * Night landscape section of the report (07 "Night landscape", D38): the orbitable terrain
 * (or a flat heatmap without WebGL), a time scrubber with a readout, and ▶ for the event's
 * clip under the cursor (local playback, no consent step).
 */
import useLandscape from "../../hooks/sleep/useLandscape";
import useClipPlayer from "../../hooks/sleep/useClipPlayer";

const BOX = "relative aspect-[4/3] w-full overflow-hidden border border-[var(--line)] bg-[#07060c]";
const HINT = "pointer-events-none absolute bottom-1 left-2 font-mono text-[10px] text-white/45";

/** @param {{ r: any }} props  r = useNightReport() */
export default function NightLandscape({ r }) {
  const l = useLandscape({ night: r.night, platform: r.platform });
  const p = useClipPlayer({ clipUrl: r.clipUrl, revokeUrl: r.revokeUrl });
  if (!l.grid) return null;
  const n = l.grid.rows.length;
  const playing = p.player.id === l.clipId && p.player.state === "playing";
  return (
    <section aria-labelledby="land-h" className="flex flex-col gap-2">
      <h2 id="land-h" className="panel-label flex justify-between gap-2">
        <span>Night landscape</span>
        {l.grid.note && <span className="normal-case tracking-normal">{l.grid.note}</span>}
      </h2>
      <div className={BOX}>
        <div ref={l.containerRef} className="absolute inset-0" />
        {l.mode === "2d" && (
          <canvas
            ref={l.canvasRef}
            role="img"
            aria-label="Night heatmap: time left to right, bass at the bottom"
            className="absolute inset-0 h-full w-full"
          />
        )}
        {(l.mode === "idle" || l.mode === "loading") && (
          <div className="skeleton absolute inset-0" aria-label="Loading the landscape" />
        )}
        <span className={HINT}>
          {l.mode === "2d" ? "bass ↓ · time →" : "bass ← → treble · time ↗"}
        </span>
      </div>
      <label className="flex items-center gap-2 font-mono text-[11px] text-white/55">
        {l.grid.from}
        <input
          type="range"
          aria-label="Time of night"
          min="0"
          max={n - 1}
          step="1"
          value={l.row ?? 0}
          onChange={(e) => l.setRow(Number(e.target.value))}
          className="min-h-[44px] flex-1 accent-[#fb923c]"
        />
        {l.grid.to}
      </label>
      <div className="flex min-h-[44px] items-center gap-2">
        <p aria-live="polite" className="min-w-0 flex-1 text-sm text-white/80">
          {l.readout ?? "Drag to turn · slide to scrub"}
        </p>
        {l.clipId && (
          <button
            type="button"
            className="btn btn--small w-14"
            aria-label={`${playing ? "Pause" : "Play"} ${l.readout}`}
            onClick={() => (playing ? p.pause() : p.play(l.clipId))}
          >
            {playing ? "❚❚" : "▶"}
          </button>
        )}
        {l.mode === "3d" && (
          <button type="button" className="btn btn--small" onClick={l.reset}>
            Reset view
          </button>
        )}
      </div>
      <audio ref={p.audioRef} {...p.events} preload="none" className="hidden" />
    </section>
  );
}
