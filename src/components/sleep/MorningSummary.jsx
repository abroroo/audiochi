"use client";
/**
 * The morning summary at the top of the report (07 "Morning summary", D50): snoring time,
 * longest stretch and loudest moment with play buttons, when it started, coughs and talk.
 */

/**
 * @param {{ morning: any, when: string, player: any, onPlay: Function, onPause: Function }} props
 *   morning = morningView(); when = "Night of Thu 10 Dec · 23:12 – 06:48";
 *   player/onPlay/onPause = the report's shared useClipPlayer()
 */
export default function MorningSummary({ morning: m, when, player, onPlay, onPause }) {
  if (!m) return null;
  return (
    <section
      aria-labelledby="morning-h"
      className="flex flex-col gap-4 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4"
    >
      <h2 id="morning-h" className="sr-only">
        Night summary
      </h2>
      <p className="flex flex-col">
        <span className="font-mono text-[11px] text-white/55">{when}</span>
        <span className="mt-1 text-4xl font-semibold tracking-tight" data-test="snore-time">
          {m.big}
        </span>
        <span className="text-sm text-white/65">
          {m.label}
          {m.sub && ` ${m.sub}`}
        </span>
      </p>
      <dl className="flex flex-col divide-y divide-[var(--line)] border-t border-[var(--line)]">
        {m.rows.map((r) => (
          <div key={r.key} className="flex min-h-[48px] items-center gap-3 py-1.5">
            <dt className="flex-1 text-sm text-white/65">{r.label}</dt>
            <dd className="text-right">
              <span className="font-mono text-sm">{r.value}</span>
              {r.detail && <span className="block text-xs text-white/55">{r.detail}</span>}
            </dd>
            {r.clipId ? (
              <PlayButton
                clipId={r.clipId}
                what={`${r.label.toLowerCase()} at ${r.value}`}
                player={player}
                onPlay={onPlay}
                onPause={onPause}
              />
            ) : (
              <span aria-hidden="true" className="w-11 shrink-0" />
            )}
          </div>
        ))}
      </dl>
      {m.note && <p className="text-[11px] leading-relaxed text-white/45">{m.note}</p>}
    </section>
  );
}

function PlayButton({ clipId, what, player, onPlay, onPause }) {
  const mine = player.id === clipId;
  const playing = mine && player.state === "playing";
  if (mine && player.state === "missing") {
    return <span className="w-11 shrink-0 text-center text-[11px] text-amber-200/80">gone</span>;
  }
  return (
    <button
      type="button"
      className="btn btn--small h-11 w-11 shrink-0 px-0"
      onClick={() => (playing ? onPause() : onPlay(clipId))}
      aria-label={`${playing ? "Pause" : "Play"} the ${what}`}
    >
      {playing ? "❚❚" : "▶"}
    </button>
  );
}
