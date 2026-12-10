"use client";
/** /sleep/onboarding (07 flow 1): a thin adapter from useOnboarding to one step at a time. */
import useOnboarding from "../../hooks/sleep/useOnboarding";
import SleepShell from "./SleepShell";
import OnboardingInstall from "./OnboardingInstall";
import OnboardingAbout from "./OnboardingAbout";
import OnboardingConsent from "./OnboardingConsent";
import OnboardingPermission from "./OnboardingPermission";
import OnboardingPlacement from "./OnboardingPlacement";
import OnboardingUnsupported from "./OnboardingUnsupported";

const STEP = {
  install: OnboardingInstall,
  about: OnboardingAbout,
  consent: OnboardingConsent,
  permission: OnboardingPermission,
  permissionDenied: OnboardingPermission,
  permissionError: OnboardingPermission,
  placement: OnboardingPlacement,
};

export default function Onboarding() {
  const o = useOnboarding();
  const Step = STEP[o.step];
  return (
    <SleepShell title="Welcome">
      {!o.ready && <div className="skeleton h-40" aria-label="Loading" />}
      {o.step === "unsupported" && <OnboardingUnsupported missing={o.missing} />}
      {Step && <Step o={o} />}
    </SleepShell>
  );
}
