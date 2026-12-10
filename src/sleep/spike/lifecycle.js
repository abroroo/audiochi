// Page-level lifecycle listeners (visibility, pagehide/show, freeze/resume, devicechange).
// Track and AudioContext listeners live in audioPipeline.js because those objects get replaced.
import { EVT } from "./constants";

/**
 * @param {{ doc: EventTarget & { visibilityState: string }, win: EventTarget,
 *   mediaDevices?: EventTarget | null,
 *   onEvent: (type: string, detail?: object) => void }} deps
 * @returns {() => void} detach
 */
export function attachPageEvents({ doc, win, mediaDevices, onEvent }) {
  /** @type {Array<[EventTarget, string, (e: any) => void]>} */
  const handlers = [
    [doc, "visibilitychange", () => onEvent(EVT.VISIBILITY, { state: doc.visibilityState })],
    [doc, "freeze", () => onEvent(EVT.PAGE_FREEZE)],
    [doc, "resume", () => onEvent(EVT.PAGE_RESUME)],
    [win, "pagehide", (e) => onEvent(EVT.PAGE_HIDE, { persisted: Boolean(e?.persisted) })],
    [win, "pageshow", (e) => onEvent(EVT.PAGE_SHOW, { persisted: Boolean(e?.persisted) })],
  ];
  if (mediaDevices) handlers.push([mediaDevices, "devicechange", () => onEvent(EVT.DEVICE_CHANGE)]);
  for (const [target, name, fn] of handlers) target.addEventListener(name, fn);
  return () => {
    for (const [target, name, fn] of handlers) target.removeEventListener(name, fn);
  };
}
