"use client";
/** Key for the trend chart: what dots, line, band, strip and dashed line mean. */

const Item = ({ children, label }) => (
  <span className="inline-flex items-center gap-1">
    <svg width="14" height="10" aria-hidden="true">
      {children}
    </svg>
    {label}
  </span>
);

/** @param {{ unit: string, changes: boolean }} props */
export default function TrendLegend({ unit, changes }) {
  return (
    <figcaption className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/55">
      <span className="font-mono text-white/70">{unit}</span>
      <Item label="night">
        <circle cx="7" cy="5" r="2.6" fill="rgba(255,255,255,0.85)" />
      </Item>
      <Item label="left out">
        <circle cx="7" cy="5" r="2.6" fill="none" stroke="rgba(255,255,255,0.7)" />
      </Item>
      <Item label="7-night median">
        <line x1="0" x2="14" y1="5" y2="5" stroke="#fb923c" strokeWidth="1.6" />
      </Item>
      <Item label="middle half">
        <rect x="0" y="1" width="14" height="8" fill="rgba(251,146,60,0.18)" />
      </Item>
      {changes && (
        <Item label="detection updated">
          <line x1="7" x2="7" y1="0" y2="10" stroke="rgba(255,255,255,0.5)" strokeDasharray="2 2" />
        </Item>
      )}
      <span>Marks under the axis: nights recorded; gaps had no recording.</span>
    </figcaption>
  );
}
