"use client";
/** Microphone (07 "permissionPrompt", "permissionDenied"): explain first, then ask. */
import { PLATFORM_HELP } from "../../hooks/sleep/viewText";
import OnboardingFrame from "./OnboardingFrame";

/** @param {{ o: any }} props */
export default function OnboardingPermission({ o }) {
  if (o.step === "permissionDenied" || o.step === "permissionError") {
    const denied = o.step === "permissionDenied";
    const help = PLATFORM_HELP[o.os] || PLATFORM_HELP.other;
    return (
      <OnboardingFrame
        step={o.step}
        standalone={o.standalone}
        title={denied ? "The microphone is blocked" : "The microphone did not start"}
        onBack={o.back}
        primary={{ text: "Try again", onClick: o.askMic, disabled: o.busy }}
      >
        {denied ? (
          <ol className="list-decimal space-y-1 pl-5">
            {help.mic.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        ) : (
          <p>Check that no other app is using it, then try again. Restarting the app can help.</p>
        )}
      </OnboardingFrame>
    );
  }
  return (
    <OnboardingFrame
      step="permission"
      standalone={o.standalone}
      title="Microphone"
      onBack={o.back}
      primary={{
        text: o.busy ? "Asking…" : "Allow microphone",
        onClick: o.askMic,
        disabled: o.busy,
      }}
    >
      <p>
        The app needs the microphone to hear the night. Sound is analysed on this phone and never
        leaves it.
      </p>
      <p className="text-white/60">Your phone will ask next. Choose Allow.</p>
    </OnboardingFrame>
  );
}
