"use client";
/** Tonight card (07 "idle"): what to do, and the Start night button in the thumb zone. */

/** @param {{ onStart: () => void }} props */
export default function StartCard({ onStart }) {
  return (
    <section
      aria-labelledby="tonight"
      className="border border-[var(--line)] bg-[var(--panel)] p-4"
    >
      <h2 id="tonight" className="panel-label">
        Tonight
      </h2>
      <p className="mt-2 text-sm text-white/75">
        Phone on the nightstand, 0.5–1.5 m from your head, plugged in, screen on. Lower the
        brightness; the night screen is black.
      </p>
      <button type="button" className="btn btn--accent mt-4 w-full text-base" onClick={onStart}>
        Start night
      </button>
    </section>
  );
}
