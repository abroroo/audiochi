/**
 * Home screen model (07 "Home"): which state to show (idle, checking, ready with warnings,
 * failed, resume offer, other tab), the pre-night checklist, and the banners every screen
 * shows (history cleared, update waiting, storage full, updated elsewhere).
 */
import { ACTIVE_STATES, STATES } from "../session/names";
import { failureCopy, warningCopy } from "./copy";
import { fmtClock, fmtNight } from "./format";

/** Checklist rows and the warning codes that turn each one amber. */
const CHECKS = [
  { key: "mic", label: "Microphone", codes: [] },
  { key: "storage", label: "Storage", codes: ["storageLow", "storageNoClips", "notPersisted"] },
  { key: "power", label: "Charging", codes: ["notCharging"] },
  { key: "screen", label: "Screen stays on", codes: ["noWakeLock"] },
  { key: "install", label: "Installed app", codes: ["notInstalled"] },
];

/**
 * @param {string} name supervisor state
 * @param {string[]} codes warning codes
 * @param {string} [os] "ios" names the Home Screen icon in the install row (D34)
 * @returns {{ key: string, label: string, status: "pending"|"ok"|"warn"|"info",
 *   note: string }[]}
 */
export function checklist(name, codes, os = "other") {
  return CHECKS.map((c) => {
    if (name === STATES.CHECKING)
      return { key: c.key, label: c.label, status: "pending", note: "" };
    const hit = c.codes.find((x) => codes.includes(x));
    const ios = os === "ios" && hit === "notInstalled";
    const copy = hit ? warningCopy(ios ? "notInstalledIos" : hit) : null;
    return {
      key: c.key,
      label: c.label,
      status: hit ? (copy.tone === "info" ? "info" : "warn") : "ok",
      note: copy ? [copy.text, copy.fix].filter(Boolean).join(". ") : "",
    };
  });
}

/** Banners shown above every sleep screen. */
export function banners({ historyCleared, updatePending, codes }) {
  const out = [];
  if (codes.includes("storageUpdated"))
    out.push({ id: "storageUpdated", ...warningCopy("storageUpdated") });
  if (historyCleared) {
    out.push({
      id: "historyCleared",
      text: "Your history was cleared by the browser",
      fix:
        "Browsers may clear sites that are not installed. Install the app, and import a " +
        "backup if you have one.",
      tone: "warn",
      action: "dismiss",
    });
  }
  if (codes.includes("storageFull")) {
    out.push({
      id: "storageFull",
      ...warningCopy("storageFull"),
      fix: "Delete old clips or export.",
      action: "settings",
    });
  }
  if (updatePending)
    out.push({ id: "update", text: "Update ready: applies after this night", tone: "info" });
  return out;
}

/**
 * @param {{ launch: { status: string, offer?: any, error?: string }, st: any, tz: string,
 *   offerDismissed?: boolean, os?: string }} input  st = supervisor state(), tz = the
 *   device's zone, os = platform os() for the install wording
 */
export function homeView({ launch, st, tz, offerDismissed = false, os = "other" }) {
  if (launch.status === "pending") return { screen: "loading" };
  if (launch.status === "error") {
    return { screen: "home", mode: "failed", failure: failureCopy("storage"), warnings: [] };
  }
  if ([...ACTIVE_STATES, STATES.STOPPING].includes(st.name)) return { screen: "night" };
  const codes = st.warnings.map((w) => w.code);
  const offer = launch.offer && !offerDismissed ? launch.offer : null;
  const base = { screen: "home", warnings: [], checklist: null, failure: null, offer: null };
  if (offer && [STATES.IDLE, STATES.STOPPED, STATES.READY].includes(st.name)) {
    return {
      ...base,
      mode: "resumeOffer",
      offer: {
        ...offer,
        text: `Recording stopped at ${fmtClock(offer.stoppedAt, tz)}. Continue last night?`,
        night: fmtNight(offer.nightOf),
      },
    };
  }
  if (st.name === STATES.FAILED)
    return { ...base, mode: "failed", failure: failureCopy(st.failure) };
  if (st.name === STATES.CHECKING)
    return { ...base, mode: "checking", checklist: checklist(st.name, []) };
  if (st.name === STATES.READY) {
    if (codes.includes("otherTab"))
      return { ...base, mode: "otherTab", warnings: [warningCopy("otherTab")] };
    const checkCodes = codes.filter((c) => c !== "storageUpdated");
    const inList = CHECKS.flatMap((c) => c.codes);
    return {
      ...base,
      mode: "ready",
      checklist: checklist(st.name, checkCodes, os),
      // only what the checklist does not already show
      warnings: checkCodes.filter((c) => !inList.includes(c)).map(warningCopy),
    };
  }
  return { ...base, mode: "idle" };
}
