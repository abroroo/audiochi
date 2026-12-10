"use client";
/** What it does and doesn't do (07 flow 1; 01 disclaimer and privacy promises). */
import OnboardingFrame from "./OnboardingFrame";
import Disclaimer from "./Disclaimer";

/** @param {{ o: any }} props */
export default function OnboardingAbout({ o }) {
  return (
    <OnboardingFrame
      step="about"
      standalone={o.standalone}
      title="What it does"
      onBack={o.standalone ? null : o.back}
      primary={{ text: "I understand", onClick: o.next }}
    >
      <ul className="list-disc space-y-1 pl-5">
        <li>Listens through the night and logs snoring, coughs, sleep talk and other sounds.</li>
        <li>Keeps a few short clips so you can hear what happened.</li>
        <li>Everything stays on this phone. Nothing is uploaded.</li>
        <li>Shows a report each morning, with the times it was not listening.</li>
      </ul>
      <div className="border border-[var(--line)] p-3">
        <Disclaimer />
      </div>
    </OnboardingFrame>
  );
}
