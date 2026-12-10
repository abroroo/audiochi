"use client";
/** Could not start (07 "failed", "otherTab"): the reason and one action. */

/**
 * @param {{ title: string, body: string, action?: "retry"|"reload"|"settings",
 *   onRetry: () => void, onReload: () => void }} props
 */
export default function FailureCard({ title, body, action = "retry", onRetry, onReload }) {
  return (
    <section role="alert" className="border border-red-400/40 bg-red-500/5 p-4">
      <h2 className="text-sm font-semibold text-red-100">{title}</h2>
      <p className="mt-1 text-sm text-white/75">{body}</p>
      {action === "reload" ? (
        <button type="button" className="btn mt-3 w-full" onClick={onReload}>
          Reload
        </button>
      ) : (
        <button type="button" className="btn mt-3 w-full" onClick={onRetry}>
          Try again
        </button>
      )}
    </section>
  );
}
