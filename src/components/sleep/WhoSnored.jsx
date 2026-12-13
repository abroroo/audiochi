"use client";
/**
 * Who snored (07 "Who snored", D31, D51): the night's snores split by the person's own
 * labels: You, each person with a label, and not sure yet.
 */

const TONE = { me: "text-white", person: "text-[var(--accent)]", unsure: "text-white/55" };

/** @param {{ who: any }} props  who = whoView(), null when the night has no snores */
export default function WhoSnored({ who }) {
  if (!who) return null;
  return (
    <section
      aria-labelledby="who-snored"
      className="flex flex-col gap-2 border border-[var(--line)] bg-[var(--panel)] p-3"
    >
      <h2 id="who-snored" className="panel-label flex justify-between gap-2">
        <span>Who snored</span>
        {who.lead && <span className="normal-case tracking-normal text-white/70">{who.lead}</span>}
      </h2>
      {who.empty ? (
        <p className="text-sm text-white/75">{who.hint}</p>
      ) : (
        <>
          <p className="sr-only">{who.line}</p>
          <dl className="grid grid-cols-3 gap-x-2 gap-y-3" aria-hidden="true">
            {who.parts.map((p) => (
              <div key={p.key} className="min-w-0">
                <dt className="truncate text-xs text-white/60">{p.label}</dt>
                <dd className={`font-mono text-2xl tabular-nums ${TONE[p.tone]}`}>{p.count}</dd>
                {p.minutes && <dd className="font-mono text-[11px] text-white/45">{p.minutes}</dd>}
              </div>
            ))}
          </dl>
          <p className="text-xs text-white/55">{who.hint}</p>
        </>
      )}
    </section>
  );
}
