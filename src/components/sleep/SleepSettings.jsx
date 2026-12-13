"use client";
/** /sleep/settings (07 "Settings"): a thin adapter from useSettings to its sections. */
import useSettings from "../../hooks/sleep/useSettings";
import SleepShell from "./SleepShell";
import SettingsClips, { Status } from "./SettingsClips";
import SettingsStorage from "./SettingsStorage";
import ExportImport from "./ExportImport";
import TagsManager from "./TagsManager";
import PeopleManager from "./PeopleManager";
import DeleteData from "./DeleteData";
import Disclaimer from "./Disclaimer";

export default function SleepSettings() {
  const s = useSettings();
  return (
    <SleepShell
      title="Settings"
      current="/sleep/settings"
      banners={s.banners}
      onBanner={s.onAction}
    >
      <div className="flex flex-col gap-8">
        <Status st={s.status.load} />
        {s.prefs ? (
          <SettingsClips s={s} />
        ) : (
          <div className="skeleton h-28" aria-label="Loading settings" />
        )}
        <PeopleManager />
        <TagsManager />
        <SettingsStorage rows={s.storage} />
        <ExportImport s={s} />
        <DeleteData s={s} />
        <section aria-labelledby="about-h" className="flex flex-col gap-2">
          <h2 id="about-h" className="panel-label">
            About
          </h2>
          <Disclaimer />
          {s.diagnostics && (
            <p className="break-words font-mono text-[11px] text-white/45">{s.diagnostics}</p>
          )}
        </section>
      </div>
    </SleepShell>
  );
}
