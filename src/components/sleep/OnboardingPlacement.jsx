"use client";
/** Where to put the phone (07 "placement"; R6 heat, R1 screen on). */
import OnboardingFrame from "./OnboardingFrame";

function Drawing() {
  return (
    <svg
      viewBox="0 0 300 130"
      className="w-full"
      role="img"
      aria-label="Phone on a nightstand by the bed, about a metre from the pillow, plugged in."
    >
      <rect
        x="10"
        y="70"
        width="170"
        height="40"
        fill="rgba(255,255,255,0.06)"
        stroke="rgba(255,255,255,0.25)"
      />
      <rect x="20" y="58" width="50" height="14" rx="4" fill="rgba(255,255,255,0.12)" />
      <text x="95" y="96" fontSize="10" fill="rgba(255,255,255,0.5)" fontFamily="monospace">
        bed
      </text>
      <rect
        x="215"
        y="80"
        width="70"
        height="30"
        fill="rgba(255,255,255,0.06)"
        stroke="rgba(255,255,255,0.25)"
      />
      <rect x="238" y="66" width="22" height="14" fill="#000" stroke="#fb923c" />
      <path d="M249 80 v20 h30" stroke="rgba(255,255,255,0.4)" fill="none" strokeDasharray="3 2" />
      <path d="M72 50 H236" stroke="#fb923c" strokeDasharray="4 3" />
      <text x="110" y="44" fontSize="10" fill="#fb923c" fontFamily="monospace">
        0.5–1.5 m
      </text>
    </svg>
  );
}

/** @param {{ o: any }} props */
export default function OnboardingPlacement({ o }) {
  return (
    <OnboardingFrame
      step="placement"
      standalone={o.standalone}
      title="Where to put the phone"
      onBack={o.back}
      primary={{ text: "Done", onClick: o.finish }}
    >
      <Drawing />
      <ul className="list-disc space-y-1 pl-5">
        <li>On the nightstand, 0.5–1.5 m from your head, microphone facing the bed.</li>
        <li>Plugged in to charge, screen on. Not under a pillow or a blanket.</li>
        <li>Turn the brightness down: the night screen is black.</li>
        <li>iPhone: set Auto-Lock to Never for the night.</li>
      </ul>
    </OnboardingFrame>
  );
}
