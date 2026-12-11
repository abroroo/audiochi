"use client";
/** Clips of the night (07 "Clip review"): class filter, review order, one shared player. */
import useClipPlayer from "../../hooks/sleep/useClipPlayer";
import useShareClip from "../../hooks/sleep/useShareClip";
import { CLIP_FILTERS, CLIP_PAGE } from "../../hooks/sleep/viewText";
import ClipRow from "./ClipRow";

/** @param {{ r: any }} props  r = useNightReport() */
export default function ClipList({ r }) {
  const p = useClipPlayer({ clipUrl: r.clipUrl, revokeUrl: r.revokeUrl });
  const sharing = useShareClip(r.share);
  const { rows, progress } = { rows: r.views.clips, progress: r.views.progress };
  return (
    <section aria-labelledby="clips" className="flex flex-col gap-3">
      <h2 id="clips" className="panel-label flex justify-between">
        <span>Clips</span>
        <span className="normal-case tracking-normal">{progress}</span>
      </h2>
      <div role="radiogroup" aria-label="Show" className="seg w-full">
        {CLIP_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="radio"
            aria-checked={r.list.filter === f.key}
            onClick={() => r.setList({ filter: f.key })}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="chip"
          aria-pressed={r.list.review}
          onClick={() => r.setList({ review: !r.list.review })}
        >
          Unlabelled first
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={r.list.withoutClips}
          onClick={() => r.setList({ withoutClips: !r.list.withoutClips })}
        >
          Events without recordings
        </button>
      </div>
      <audio ref={p.audioRef} {...p.events} preload="none" className="hidden" />
      {r.views.moreClips > 0 && (
        <p className="sr-only">{`Showing ${rows.length} of ${rows.length + r.views.moreClips}`}</p>
      )}
      {rows.length === 0 ? (
        <p className="text-sm text-white/55">No clips for this filter.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <ClipRow
              key={row.id}
              row={row}
              player={p.player}
              onPlay={p.play}
              onPause={p.pause}
              onSeek={p.seek}
              onStar={r.star}
              onRemove={r.removeClip}
              onLabel={r.label}
              onUnlabel={r.unlabel}
              sharing={sharing}
            />
          ))}
        </ul>
      )}
      {r.views.moreClips > 0 && (
        <button
          type="button"
          className="btn"
          onClick={() => r.setList({ limit: r.list.limit + CLIP_PAGE })}
        >
          Show {Math.min(CLIP_PAGE, r.views.moreClips)} more ({r.views.moreClips} hidden)
        </button>
      )}
    </section>
  );
}
