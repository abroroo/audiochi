"use client";
/** Someone else in the room (07 "consent"; 01 "Partners are asked"; D51 their name). */
import OnboardingFrame from "./OnboardingFrame";
import PersonForm from "./PersonForm";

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
        <>
          <p>
            Ask them first. The app will hear them too, and their snoring may be logged; in the
            morning you can label clips with their name.
          </p>
          {o.roommate ? (
            <p className="text-sm text-white/75">
              Added {o.roommate.name}.{" "}
              <button type="button" className="underline" onClick={() => o.setRoommate(null)}>
                Change
              </button>
            </p>
          ) : (
            <PersonForm saveText="Add" placeholder="Their name (optional)" onSave={o.setRoommate} />
          )}
        </>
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
