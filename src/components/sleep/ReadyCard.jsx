"use client";
/** Checks running or done (07 "checking", "ready with warnings"), tags, then Start. */
import CheckList from "./CheckList";
import WarningRow from "./WarningRow";
import TagChips from "./TagChips";

/**
 * @param {{ mode: "checking"|"ready", checklist: any[], warnings: any[], tags: any[],
 *   picked: string[], onToggleTag: Function, onStart: Function, onCancel: Function,
 *   onlyIssues?: boolean }} props  onlyIssues: list only checks that need attention (D35)
 */
export default function ReadyCard(props) {
  const { mode, checklist, warnings, tags, picked, onToggleTag, onStart, onCancel } = props;
  const checking = mode === "checking";
  const issues = props.onlyIssues ? checklist.filter((c) => c.status !== "ok") : checklist;
  const showList = !props.onlyIssues || (!checking && issues.length > 0);
  return (
    <section aria-labelledby="checks" className="flex flex-col gap-4">
      <h2 id="checks" className="panel-label">
        {checking ? "Checking the phone…" : "Ready"}
      </h2>
      {showList && <CheckList items={issues} />}
      {props.onlyIssues && !checking && issues.length === 0 && (
        <p className="text-sm text-white/70">
          All checks passed. Pick tags if you like, then start.
        </p>
      )}
      {!checking && warnings.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label="Warnings">
          {warnings.map((w) => (
            <WarningRow key={w.code} warning={w} />
          ))}
        </ul>
      )}
      {!checking && <TagChips tags={tags} selected={picked} onToggle={onToggleTag} />}
      <div className="flex gap-2">
        <button type="button" className="btn flex-1" onClick={onCancel} disabled={checking}>
          Check again
        </button>
        <button
          type="button"
          className="btn btn--accent flex-[2]"
          onClick={onStart}
          disabled={checking}
        >
          Start recording
        </button>
      </div>
    </section>
  );
}
