"use client";
/**
 * Clips of the night (07 "Clip review"): class filter, review order, snore clips under their
 * stretch (D50). Playback goes through the report's one shared player.
 */
import useShareClip from "../../hooks/sleep/useShareClip";
import { CLIP_FILTERS, CLIP_PAGE } from "../../hooks/sleep/viewText";
import ClipRow from "./ClipRow";

/** @param {{ r: any, p: any }} props  r = useNightReport(), p = useClipPlayer() */
export default function ClipList({ r, p }) {
  const sharing = useShareClip(r.share);
  const { rows, progress } = { rows: r.views.clips, progress: r.views.progress };
  const row = (x) => (
    <ClipRow
      key={x.id}
      row={x}
      player={p.player}
      onPlay={p.play}
      onPause={p.pause}
      onSeek={p.seek}
      onStar={r.star}
      onRemove={r.removeClip}
      onLabel={r.label}
      onUnlabel={r.unlabel}
      people={r.people}
      onAddPerson={r.labelNewPerson}
      personError={r.personError}
      sharing={sharing}
    />
  );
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
      {r.views.moreClips > 0 && (
        <p className="sr-only">{`Showing ${rows.length} of ${rows.length + r.views.moreClips}`}</p>
      )}
      {rows.length === 0 ? (
        <p className="text-sm text-white/55">No clips for this filter.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {r.views.clipGroups.map((g) =>
            g.title ? (
              <StretchGroup key={g.key} group={g} row={row} />
            ) : (
              <ul key={g.key} className="flex flex-col gap-2">
                {g.rows.map(row)}
              </ul>
            ),
          )}
        </div>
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

const HEAD = "flex items-baseline justify-between gap-2 border-l-2 border-[var(--accent)] pl-2";

/** One snoring stretch: its time and length, then its clips. */
function StretchGroup({ group: g, row }) {
  return (
    <section aria-label={`${g.title}, ${g.detail}`} className="flex flex-col gap-2">
      <h3 className={HEAD}>
        <span className="text-sm font-medium">{g.title}</span>
        <span className="font-mono text-xs text-white/60">{g.detail}</span>
      </h3>
      <ul className="flex flex-col gap-2">{g.rows.map(row)}</ul>
    </section>
  );
}
