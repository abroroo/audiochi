"use client";
/**
 * Night timeline (07 "Timeline"): one row per hour, events as coloured ticks, episodes
 * underlined, gaps hatched, session starts dashed. Text summary via aria-describedby.
 */

const W = 300;
const LABEL = 40;
const ROW = 22;
const SPAN = W - LABEL - 2;

/** @param {{ rows: any[], legend: any[], summaryId: string }} props */
export default function Timeline({ rows, legend, summaryId }) {
  const h = rows.length * ROW;
  const x = (f) => LABEL + f * SPAN;
  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${W} ${h}`}
        className="block w-full"
        role="img"
        aria-label="Night timeline"
        aria-describedby={summaryId}
      >
        <defs>
          <pattern
            id="hatch"
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="4" height="4" fill="rgba(255,255,255,0.04)" />
            <line x1="0" y1="0" x2="0" y2="4" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
          </pattern>
        </defs>
        {rows.map((r, i) => (
          <g key={r.key} transform={`translate(0 ${i * ROW})`}>
            <text x="0" y="14" fontSize="9" fill="rgba(255,255,255,0.5)" fontFamily="monospace">
              {r.label}
            </text>
            <rect x={LABEL} y="3" width={SPAN} height="14" fill="rgba(255,255,255,0.03)" />
            {r.gaps.map((g) => (
              <rect
                key={g.x}
                x={x(g.x)}
                y="3"
                width={Math.max(1, g.w * SPAN)}
                height="14"
                fill="url(#hatch)"
              />
            ))}
            {r.ticks.map((t) => (
              <rect
                key={t.id}
                x={x(t.x)}
                y="5"
                width={Math.max(1.2, t.w * SPAN)}
                height="10"
                fill={t.color}
              />
            ))}
            {r.episodes.map((p) => (
              <rect key={p.x} x={x(p.x)} y="18" width={p.w * SPAN} height="2" fill="#fb923c" />
            ))}
            {r.boundaries.map((b) => (
              <line
                key={b}
                x1={x(b)}
                x2={x(b)}
                y1="1"
                y2="20"
                stroke="#fff"
                strokeDasharray="2 2"
              />
            ))}
          </g>
        ))}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/60">
        {legend.map((l) => (
          <span key={l.cls} className="inline-flex items-center gap-1">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5"
              style={{ background: l.color }}
            />
            {l.letter} · {l.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="inline-block h-0.5 w-3 bg-[#fb923c]" /> episode
        </span>
        <span className="inline-flex items-center gap-1">
          <svg aria-hidden="true" width="10" height="10">
            <rect width="10" height="10" fill="url(#hatch)" />
          </svg>
          not listening
        </span>
      </figcaption>
    </figure>
  );
}
