"use client";
/** /sleep/night?id= (07 "Night report"): a thin adapter from useNightReport to the sections. */
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import useNightReport from "../../hooks/sleep/useNightReport";
import useClipPlayer from "../../hooks/sleep/useClipPlayer";
import SleepShell from "./SleepShell";
import ReportSummary from "./ReportSummary";
import MorningSummary from "./MorningSummary";
import WhoSnored from "./WhoSnored";
import NightLandscape from "./NightLandscape";
import ReportCharts from "./ReportCharts";
import QualityBox from "./QualityBox";
import ClipList from "./ClipList";
import NightNotes from "./NightNotes";
import Disclaimer from "./Disclaimer";
import { ReportError, ReportLoading, ReportMissing } from "./ReportStates";

export default function NightReport() {
  const id = useSearchParams().get("id");
  const r = useNightReport(id);
  if (r.status === "loading") return <ReportLoading />;
  return (
    <SleepShell title="Night report" banners={r.banners} onBanner={r.onAction}>
      {r.status === "error" && (
        <ReportError error={r.error} onRetry={r.retry} onExport={r.exportData} />
      )}
      {r.status === "missing" && <ReportMissing />}
      {r.status === "ready" && <ReportBody r={r} />}
    </SleepShell>
  );
}

function ReportBody({ r }) {
  const [confirm, setConfirm] = useState(false);
  const p = useClipPlayer({ clipUrl: r.clipUrl, revokeUrl: r.revokeUrl });
  const v = r.views;
  return (
    <div className="flex flex-col gap-6" data-report-state={v.report.state}>
      <audio ref={p.audioRef} {...p.events} preload="none" className="hidden" />
      <MorningSummary
        morning={v.morning}
        when={`${v.report.title} · ${v.report.range}`}
        player={p.player}
        onPlay={p.play}
        onPause={p.pause}
      />
      {!v.report.short && (
        <button
          type="button"
          className="btn btn--accent !min-h-[52px] text-base"
          onClick={r.openWrapped}
        >
          Your night, wrapped ▶
        </button>
      )}
      <ReportSummary report={v.report} />
      {!v.report.short && <WhoSnored who={v.who} />}
      {!v.report.short && <NightLandscape r={r} />}
      {!v.report.short && <ReportCharts views={v} />}
      <QualityBox quality={v.report.quality} />
      <ClipList r={r} p={p} />
      <NightNotes
        tags={r.tags}
        selected={r.nightTags}
        notes={r.notes}
        onToggle={r.toggleTag}
        onSaveNotes={r.saveNotes}
      />
      <section
        aria-label="This night's data"
        className="flex flex-col gap-2 border-t border-[var(--line)] pt-4"
      >
        <button type="button" className="btn" onClick={r.exportData}>
          Export all data
        </button>
        {confirm ? (
          <button type="button" className="btn btn--danger" onClick={r.deleteNight}>
            Delete this night and its clips?
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => setConfirm(true)}>
            Delete this night
          </button>
        )}
      </section>
      <Disclaimer />
    </div>
  );
}
