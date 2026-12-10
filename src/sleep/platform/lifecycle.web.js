/**
 * Page lifecycle as supervisor signals: HIDDEN / VISIBLE (visibilitychange), PAGE_SHOW,
 * PAGE_HIDE. The strings equal the supervisor's signal names (checked by a test).
 */

export const LIFECYCLE = Object.freeze({
  HIDDEN: "HIDDEN",
  VISIBLE: "VISIBLE",
  PAGE_SHOW: "PAGE_SHOW",
  PAGE_HIDE: "PAGE_HIDE",
});

/**
 * @param {{ doc: Document, win: Window }} deps
 * @returns {{ on(fn: (signal: string) => void): () => void, hidden(): boolean }}
 */
export function createWebLifecycle({ doc, win }) {
  return {
    on(fn) {
      const vis = () => fn(doc.visibilityState === "hidden" ? LIFECYCLE.HIDDEN : LIFECYCLE.VISIBLE);
      const show = () => fn(LIFECYCLE.PAGE_SHOW);
      const hide = () => fn(LIFECYCLE.PAGE_HIDE);
      doc.addEventListener("visibilitychange", vis);
      win.addEventListener("pageshow", show);
      win.addEventListener("pagehide", hide);
      return () => {
        doc.removeEventListener("visibilitychange", vis);
        win.removeEventListener("pageshow", show);
        win.removeEventListener("pagehide", hide);
      };
    },
    hidden: () => doc.visibilityState === "hidden",
  };
}
