"use client";
/** Install first (07 "notInstalled"; 09 Safari tab vs home-screen storage split). */
import { PLATFORM_HELP } from "../../hooks/sleep/viewText";
import OnboardingFrame from "./OnboardingFrame";

/** @param {{ o: any }} props  o = useOnboarding() */
export default function OnboardingInstall({ o }) {
  const help = PLATFORM_HELP[o.os] || PLATFORM_HELP.other;
  return (
    <OnboardingFrame
      step="install"
      standalone={o.standalone}
      title="Install it first"
      primary={o.canInstall ? { text: "Install", onClick: o.install } : null}
      secondary={
        <>
          <button type="button" className="btn w-full" onClick={o.alreadyInstalled}>
            I&apos;ve already installed it
          </button>
          <button type="button" className="btn w-full" onClick={o.next}>
            Continue in browser
          </button>
        </>
      }
    >
      <p>
        As an installed app, your nights are kept safely, it opens full screen, and the screen can
        stay on all night.
      </p>
      <p className="text-white/60">
        A browser tab and the installed app keep separate data, so install before your first night.
      </p>
      <ol className="list-decimal space-y-1 pl-5">
        {help.install.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {o.os === "ios" && (
        <p className="border border-[var(--line)] p-3 text-white/75">
          Already installed? Open Sleep from your Home Screen icon. This Safari tab keeps its own
          data, separate from the app.
        </p>
      )}
    </OnboardingFrame>
  );
}
