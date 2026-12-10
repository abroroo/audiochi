"use client";
/** Partner consent (07 "consent"; 01 "Partners are asked"). */
import OnboardingFrame from "./OnboardingFrame";

const ROW = "flex min-h-[44px] items-center justify-between gap-3 border border-[var(--line)] px-3";

/** @param {{ o: any }} props */
export default function OnboardingConsent({ o }) {
  return (
    <OnboardingFrame
      step="consent"
      standalone={o.standalone}
      title="Does anyone else sleep in the room?"
      onBack={o.back}
      primary={{ text: "Next", onClick: o.next, disabled: o.partner === null }}
    >
      <div role="radiogroup" aria-label="Someone else in the room" className="seg w-full">
        {[
          [true, "Yes"],
          [false, "No, just me"],
        ].map(([v, text]) => (
          <button
            key={text}
            type="button"
            role="radio"
            aria-checked={o.partner === v}
            onClick={() => o.setPartner(v)}
          >
            {text}
          </button>
        ))}
      </div>
      {o.partner === true && (
        <p>
          Ask them first. The app will hear them too, and their snoring may be logged; you can label
          clips as Partner in the morning.
        </p>
      )}
      <label className={ROW}>
        <span>
          Keep sleep-talk clips
          <span className="block text-xs text-white/55">
            Talk is always counted. This keeps a few short recordings of it.
          </span>
        </span>
        <input
          type="checkbox"
          className="h-5 w-5 accent-[#fb923c]"
          checked={o.keepTalk}
          onChange={(e) => o.setKeepTalk(e.target.checked)}
        />
      </label>
      <p className="text-xs text-white/55">
        You can pause recording at any time, and change this in Settings.
      </p>
    </OnboardingFrame>
  );
}
