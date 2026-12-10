"use client";
/** Pre-night checklist (07 "checking"): spinner while running, then ok or a warning note. */

const MARK = { pending: "…", ok: "✓", warn: "!", info: "i" };
const WORD = { pending: "checking", ok: "ok", warn: "needs attention", info: "note" };
const NOTE = { warn: "text-amber-100/80", info: "text-white/55" };
const COLOR = {
  pending: "skeleton text-white/40",
  ok: "text-emerald-300",
  warn: "text-amber-300",
  info: "text-white/60",
};

/** @param {{ items: { key: string, label: string, status: string, note: string }[] }} props */
export default function CheckList({ items }) {
  return (
    <ul className="divide-y divide-[var(--line)] border border-[var(--line)]" aria-label="Checks">
      {items.map((c) => (
        <li key={c.key} className="flex items-start gap-3 px-3 py-2.5">
          <span
            aria-hidden="true"
            className={`w-4 shrink-0 text-center font-mono ${COLOR[c.status]}`}
          >
            {MARK[c.status]}
          </span>
          <span className="min-w-0 text-sm">
            {c.label}
            <span className="sr-only">: {WORD[c.status]}</span>
            {c.note && <span className={`block text-xs ${NOTE[c.status]}`}>{c.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
