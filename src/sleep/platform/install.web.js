/**
 * Install help for onboarding (07 "notInstalled"): which OS the page runs on (iOS needs Share →
 * Add to Home Screen; Android/Chrome fires beforeinstallprompt), the deferred install prompt,
 * and a one-off microphone request that explains before it asks (07 "permissionPrompt").
 */
import { micErrorCode } from "../core/errors";

/** @returns {"ios"|"android"|"other"} */
export function osFromUa(ua = "", maxTouchPoints = 0) {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

/** "18.4" from an iPhone/iPad user agent (iPadOS desktop mode: Safari's Version/), or null. */
export function iosVersion(ua = "", maxTouchPoints = 0) {
  const os = /(?:iPhone|iPad|iPod)[^)]* OS (\d+)_(\d+)/.exec(ua);
  if (os) return `${os[1]}.${os[2]}`;
  const ipad = /Macintosh/.test(ua) && maxTouchPoints > 1 && /Version\/(\d+\.\d+)/.exec(ua);
  return ipad ? ipad[1] : null;
}

/** @param {{ win: any }} deps */
export function createInstallPrompt({ win }) {
  let deferred = null;
  const listeners = new Set();
  win?.addEventListener?.("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    listeners.forEach((fn) => fn(true));
  });
  return {
    available: () => !!deferred,
    /** @returns {() => void} unsubscribe */
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** @returns {Promise<"accepted"|"dismissed"|"unavailable">} */
    async prompt() {
      if (!deferred) return "unavailable";
      const e = deferred;
      deferred = null;
      await e.prompt();
      const choice = await e.userChoice.catch(() => ({ outcome: "dismissed" }));
      return choice.outcome === "accepted" ? "accepted" : "dismissed";
    },
  };
}

/**
 * Ask for the microphone once, then release it at once.
 * @param {{ mediaDevices: any }} deps
 * @returns {() => Promise<"granted"|string>} "granted" or an error code
 */
export function createMicRequest({ mediaDevices }) {
  return async () => {
    try {
      const stream = await mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      return "granted";
    } catch (err) {
      return micErrorCode(err);
    }
  };
}
