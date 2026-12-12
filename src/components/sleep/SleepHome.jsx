"use client";
/**
 * /sleep (07 "Home"): a thin adapter from useHome. First run shows the start cards; once a
 * night exists it leads with the records and a sticky Start tonight (D35). A running night,
 * the resume offer and failures still come first.
 */
import useHome from "../../hooks/sleep/useHome";
import SleepShell from "./SleepShell";
import StartCard from "./StartCard";
import ReadyCard from "./ReadyCard";
import FailureCard from "./FailureCard";
import ResumeOffer from "./ResumeOffer";
import NightsList from "./NightsList";
import NightScreen from "./NightScreen";
import RecordsHome from "./RecordsHome";
import StartBar from "./StartBar";
import Disclaimer from "./Disclaimer";

export default function SleepHome() {
  const h = useHome();
  const { vm } = h;
  if (vm.screen === "night") return <NightScreen />;
  const records = h.layout === "records" && h.records;
  const startTonight = () => {
    window.scrollTo({ top: 0 });
    h.check();
  };
  return (
    <SleepShell title="Tonight" current="/sleep" banners={h.banners} onBanner={h.onAction}>
      <div className={`flex flex-col gap-6 ${records && vm.mode === "idle" ? "pb-28" : ""}`}>
        {vm.screen === "loading" && <div className="skeleton h-40" aria-label="Loading" />}
        {vm.mode === "idle" && h.layout === "first" && <StartCard onStart={h.check} />}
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
            onlyIssues={!!records}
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
        {records && (
          <RecordsHome
            records={h.records}
            nights={h.nights}
            score={h.score}
            onWrapped={h.openWrapped}
          />
        )}
        {!records && vm.screen === "home" && <NightsList nights={h.nights} score={h.score} />}
        <Disclaimer compact />
      </div>
      {records && vm.mode === "idle" && <StartBar onStart={startTonight} />}
    </SleepShell>
  );
}
