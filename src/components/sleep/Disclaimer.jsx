"use client";
/** The wellness disclaimer (01): first run, report footer, settings. */
import { DISCLAIMER } from "../../hooks/sleep/viewText";

/** @param {{ compact?: boolean }} props */
export default function Disclaimer({ compact = false }) {
  return (
    <p className={`leading-relaxed text-white/45 ${compact ? "text-[11px]" : "text-xs"}`}>
      {DISCLAIMER}
    </p>
  );
}
