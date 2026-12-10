/**
 * How each sound class looks (07 "Accessibility": colour is never the only signal, so every
 * class also has a letter). Colours come from the lab palette.
 */

export const CLASS_META = Object.freeze({
  snore: { label: "Snore", letter: "S", color: "#fb923c" },
  cough: { label: "Cough", letter: "C", color: "#f87171" },
  talk: { label: "Talk", letter: "T", color: "#c4b5fd" },
  breathing: { label: "Breathing", letter: "B", color: "#8cf2ff" },
  alarm: { label: "Alarm", letter: "A", color: "#facc15" },
  other: { label: "Other", letter: "O", color: "#a1a1aa" },
});

/** @returns {{ label: string, letter: string, color: string }} */
export const classMeta = (cls) =>
  CLASS_META[cls] || { label: String(cls), letter: "?", color: "#a1a1aa" };

export const BAND_LABELS = Object.freeze({
  quiet: "quiet",
  light: "light",
  loud: "loud",
  veryLoud: "very loud",
});

/** Snore bands in stacking order, with their bar shades (quiet at the bottom). */
export const BAND_ORDER = Object.freeze([
  { key: "quiet", color: "rgba(251,146,60,0.30)" },
  { key: "light", color: "rgba(251,146,60,0.55)" },
  { key: "loud", color: "rgba(251,146,60,0.80)" },
  { key: "veryLoud", color: "#fb923c" },
]);
