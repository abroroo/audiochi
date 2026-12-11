"use client";
/** Sticky "Start tonight" (07 "Home", D35): always in reach, above the home indicator. */

const BAR =
  "fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[rgba(7,6,12,0.94)] " +
  "px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur";

/** @param {{ onStart: Function }} props */
export default function StartBar({ onStart }) {
  return (
    <div className={BAR}>
      <div className="mx-auto max-w-xl">
        <button type="button" className="btn btn--accent w-full !min-h-[52px]" onClick={onStart}>
          Start tonight
        </button>
      </div>
    </div>
  );
}
