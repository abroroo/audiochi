"use client";
/** "Recording stopped at 03:12. Continue last night?" (07 "resumeOffer"). */

/** @param {{ offer: { text: string, night: string }, onContinue: Function,
 *   onReport: Function, onDismiss: Function }} props */
export default function ResumeOffer({ offer, onContinue, onReport, onDismiss }) {
  return (
    <section aria-labelledby="resume" className="border border-amber-400/40 bg-amber-400/5 p-4">
      <h2 id="resume" className="panel-label text-amber-200/80">
        Night of {offer.night}
      </h2>
      <p className="mt-2 text-sm">{offer.text}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className="btn btn--accent" onClick={onContinue}>
          Continue
        </button>
        <button type="button" className="btn" onClick={onReport}>
          Show report
        </button>
      </div>
      <button
        type="button"
        className="btn mt-2 w-full border-transparent text-white/60"
        onClick={onDismiss}
      >
        Not now
      </button>
    </section>
  );
}
