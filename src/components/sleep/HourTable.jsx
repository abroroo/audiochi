"use client";
/** The charts as a table (07 "Accessibility": charts have a table toggle). */

/** @param {{ rows: any[] }} props */
export default function HourTable({ rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse font-mono text-xs tabular-nums">
        <caption className="sr-only">Hour by hour</caption>
        <thead className="text-white/50">
          <tr>
            {["Hour", "Snore min", "Coughs", "Talk", "Other", "Gap min"].map((h) => (
              <th
                key={h}
                scope="col"
                className="border-b border-[var(--line)] px-1 py-1 text-left font-normal"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="px-1 py-1 text-left font-normal text-white/70">
                {r.hour}
              </th>
              <td className="px-1">{r.snoreMin}</td>
              <td className="px-1">{r.coughs}</td>
              <td className="px-1">{r.talk}</td>
              <td className="px-1">{r.other}</td>
              <td className="px-1">{r.gapMin}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
