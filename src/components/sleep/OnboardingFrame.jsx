"use client";
/** Common frame of each first-run step: progress, heading, body, back and next. */
import { onboardingProgress } from "../../hooks/sleep/viewText";

/**
 * @param {{ step: string, standalone: boolean, title: string, children: any,
 *   onBack?: Function, primary?: { text: string, onClick: Function, disabled?: boolean },
 *   secondary?: any }} props
 */
export default function OnboardingFrame({
  step,
  standalone,
  title,
  children,
  onBack,
  primary,
  secondary,
}) {
  const p = onboardingProgress(step, standalone);
  return (
    <section aria-labelledby="step-title" className="flex min-h-[70dvh] flex-col gap-4">
      {p && (
        <p className="panel-label">
          Step {p.index} of {p.total}
        </p>
      )}
      <h2 id="step-title" className="text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-white/80">{children}</div>
      <div className="mt-auto flex flex-col gap-2 pt-4">
        {primary && (
          <button
            type="button"
            className="btn btn--accent w-full"
            onClick={primary.onClick}
            disabled={primary.disabled}
          >
            {primary.text}
          </button>
        )}
        {secondary}
        {onBack && (
          <button
            type="button"
            className="btn w-full border-transparent text-white/60"
            onClick={onBack}
          >
            Back
          </button>
        )}
      </div>
    </section>
  );
}
