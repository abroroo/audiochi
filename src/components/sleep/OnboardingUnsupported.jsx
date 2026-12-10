"use client";
/** A browser that lacks a required feature (07 "unsupported"): says which. */
import { featureName } from "../../hooks/sleep/viewText";

/** @param {{ missing: string[] }} props */
export default function OnboardingUnsupported({ missing }) {
  return (
    <section role="alert" className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">This browser can&apos;t record a night</h2>
      <p className="text-sm text-white/75">It is missing:</p>
      <ul className="list-disc pl-5 text-sm">
        {missing.map((m) => (
          <li key={m}>{featureName(m)}</li>
        ))}
      </ul>
      <p className="text-sm text-white/75">
        Use a current Safari (iPhone) or Chrome (Android), then open this page again.
      </p>
    </section>
  );
}
