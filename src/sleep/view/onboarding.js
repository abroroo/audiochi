/**
 * First-run flow (07 "Onboarding", flow 1): install (only in a browser tab) → what it does
 * and doesn't do → partner consent → microphone → placement → done. A browser missing a
 * required feature stops at "unsupported"; a blocked microphone shows how to re-enable it.
 */

export const STEPS = Object.freeze(["install", "about", "consent", "permission", "placement"]);

/** @param {{ missing: string[], standalone: boolean }} caps */
export function firstStep(caps) {
  if (caps.missing.length) return "unsupported";
  return caps.standalone ? "about" : "install";
}

/** @returns {string} the step after `step`, or "done" */
export function nextStep(step) {
  const i = STEPS.indexOf(step);
  return i < 0 || i === STEPS.length - 1 ? "done" : STEPS[i + 1];
}

/** @returns {string|null} the step before, or null at the start */
export function prevStep(step) {
  if (step === "permissionDenied") return "permission";
  const i = STEPS.indexOf(step);
  return i > 0 ? STEPS[i - 1] : null;
}

/** Where the microphone answer leads. */
export const afterPermission = (result) =>
  result === "granted"
    ? "placement"
    : result === "permissionDenied"
      ? "permissionDenied"
      : "permissionError";

/** Step number for "Step 2 of 5" (install counts only in a tab). */
export function progress(step, standalone) {
  const steps = standalone ? STEPS.slice(1) : STEPS;
  const at = step === "permissionDenied" || step === "permissionError" ? "permission" : step;
  const i = steps.indexOf(at);
  return i < 0 ? null : { index: i + 1, total: steps.length };
}

/** Platform-specific help (07 "notInstalled", "permissionDenied"). */
export const PLATFORM_HELP = Object.freeze({
  ios: {
    install: [
      "Tap the Share button in Safari.",
      "Choose Add to Home Screen.",
      "Open Sleep from the Home Screen.",
    ],
    mic: [
      "Open Settings → Apps → Safari → Microphone.",
      "Choose Allow or Ask.",
      "Come back and tap Try again.",
    ],
  },
  android: {
    install: [
      "Tap Install below, or Chrome's menu → Install app.",
      "Open Sleep from the home screen.",
    ],
    mic: [
      "Tap the icon left of the address bar.",
      "Permissions → Microphone → Allow.",
      "Tap Try again.",
    ],
  },
  other: {
    install: ["Use your browser's Install or Add to Home Screen option."],
    mic: [
      "Open the site settings next to the address bar.",
      "Allow the microphone, then try again.",
    ],
  },
});

/** Human names for missing features on the unsupported screen (keys lower-cased). */
const FEATURE_NAMES = Object.freeze({
  getusermedia: "microphone access",
  audioworklet: "AudioWorklet (audio processing)",
  worker: "Web Workers",
  wasm: "WebAssembly",
  indexeddb: "IndexedDB (storage)",
});

/** @returns {string} a readable name for a capability key */
export const featureName = (key) => FEATURE_NAMES[String(key).toLowerCase()] || String(key);
