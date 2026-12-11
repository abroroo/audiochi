"use client";
/** /sleep (07 "Home"): a thin adapter from useHome to the home cards or the night screen. */
import useHome from "../../hooks/sleep/useHome";
import SleepShell from "./SleepShell";
import StartCard from "./StartCard";
import ReadyCard from "./ReadyCard";
import FailureCard from "./FailureCard";
import ResumeOffer from "./ResumeOffer";
import NightsList from "./NightsList";
import NightScreen from "./NightScreen";
import Disclaimer from "./Disclaimer";

export default function SleepHome() {
  const h = useHome();
  const { vm } = h;
  if (vm.screen === "night") return <NightScreen />;
  return (
    <SleepShell title="Tonight" current="/sleep" banners={h.banners} onBanner={h.onAction}>
      <div className="flex flex-col gap-6">
        {vm.screen === "loading" && <div className="skeleton h-40" aria-label="Loading" />}
        {vm.mode === "idle" && <StartCard onStart={h.check} />}
        {(vm.mode === "checking" || vm.mode === "ready") && (
          <ReadyCard
            mode={vm.mode}
            checklist={vm.checklist}
            warnings={vm.warnings}
            tags={h.tags}
            picked={h.picked}
            onToggleTag={h.toggleTag}
            onStart={h.start}
            onCancel={h.cancel}
          />
        )}
        {vm.mode === "failed" && (
          <FailureCard {...vm.failure} onRetry={h.check} onReload={h.reload} />
        )}
        {vm.mode === "otherTab" && (
          <FailureCard
            title="Already recording"
            body={vm.warnings[0].text}
            onRetry={h.check}
            onReload={h.reload}
          />
        )}
        {vm.mode === "resumeOffer" && (
          <ResumeOffer
            offer={vm.offer}
            onContinue={h.continueNight}
            onReport={h.showOfferReport}
            onDismiss={h.dismissOffer}
          />
        )}
        {vm.screen === "home" && <NightsList nights={h.nights} score={h.score} />}
        <Disclaimer compact />
      </div>
    </SleepShell>
  );
}
