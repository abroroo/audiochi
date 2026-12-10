"use client";
/** One warning with its fix (07 "ready with warnings"). Tone also shown as a word. */

const TONE = {
  warn: { mark: "!", cls: "text-amber-200 border-amber-400/30", word: "Warning" },
  bad: { mark: "×", cls: "text-red-200 border-red-400/40", word: "Problem" },
  info: { mark: "i", cls: "text-white/70 border-white/15", word: "Note" },
};

/** @param {{ warning: { text: string, fix?: string, tone: string } }} props */
export default function WarningRow({ warning }) {
  const t = TONE[warning.tone] || TONE.info;
  return (
    <li className={`flex gap-3 border px-3 py-2 ${t.cls}`}>
      <span aria-hidden="true" className="w-3 shrink-0 font-mono">
        {t.mark}
      </span>
      <span className="min-w-0 text-sm">
        <span className="sr-only">{t.word}: </span>
        {warning.text}
        {warning.fix && <span className="block text-xs opacity-75">{warning.fix}</span>}
      </span>
    </li>
  );
}
