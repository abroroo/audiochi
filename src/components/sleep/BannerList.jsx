"use client";
/** Global banners (07 "Global"): storage full, history cleared, update waiting. */

const TONE = {
  warn: "border-amber-400/40 text-amber-100",
  bad: "border-red-400/50 text-red-100",
  info: "border-white/15 text-white/75",
};
const ACTION = { dismiss: "Dismiss", settings: "Open settings", reload: "Reload" };

/** @param {{ banners: any[], onAction?: (b: any) => void }} props */
export default function BannerList({ banners, onAction }) {
  if (!banners.length) return null;
  return (
    <div className="mx-auto mt-3 flex max-w-xl flex-col gap-2" role="status" aria-live="polite">
      {banners.map((b) => (
        <div
          key={b.id}
          className={`border bg-black/40 px-3 py-2 text-sm ${TONE[b.tone] || TONE.info}`}
        >
          <p className="font-medium">{b.text}</p>
          {b.fix && <p className="mt-0.5 text-xs opacity-80">{b.fix}</p>}
          {b.action && onAction && (
            <button type="button" className="btn btn--small mt-2" onClick={() => onAction(b)}>
              {ACTION[b.action] || "OK"}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
