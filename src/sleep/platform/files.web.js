/**
 * Small browser helpers the screens need through the engine: a marker in localStorage for
 * eviction detection (it survives some clears IndexedDB does not), object URLs for clip
 * playback, and handing a file to the person (Web Share with files, else a download link).
 */

const MARKER_KEY = "audiochi-sleep-marker";

/** @param {{ storage: Storage|null }} deps */
export function createMarker({ storage }) {
  return {
    read() {
      try {
        return JSON.parse(storage?.getItem(MARKER_KEY) || "null");
      } catch {
        return null;
      }
    },
    write(value) {
      try {
        storage?.setItem(MARKER_KEY, JSON.stringify(value));
      } catch {
        // private mode or full: the eviction notice is best effort (09)
      }
    },
  };
}

/** @param {{ URLImpl: typeof URL }} deps */
export const createObjectUrls = ({ URLImpl }) => ({
  create: (blob) => URLImpl.createObjectURL(blob),
  revoke: (url) => URLImpl.revokeObjectURL(url),
});

/**
 * @param {{ nav: any, doc: Document, URLImpl: typeof URL, FileImpl: typeof File,
 *   setTimeout: Function }} deps
 * @returns {(f: { blob: Blob, name: string }) => Promise<"shared"|"downloaded"|"cancelled">}
 */
export function createDeliver(deps) {
  const send = createShareFiles(deps);
  return ({ blob, name }) => send([{ blob, name }], { title: name });
}

/**
 * Hands files to the person: the share sheet when the browser can share these files, else a
 * download per file. Call it straight from a tap: Safari only opens the share sheet inside a
 * user gesture, so nothing here awaits before `nav.share`.
 * @param {{ nav: any, doc: Document, URLImpl: typeof URL, FileImpl: typeof File,
 *   setTimeout: Function }} deps
 * @returns {(items: { blob: Blob, name: string }[], meta?: { title?: string, text?: string })
 *   => Promise<"shared"|"downloaded"|"cancelled">}
 */
export function createShareFiles({ nav, doc, URLImpl, FileImpl, setTimeout }) {
  const download = ({ blob, name }) => {
    const url = URLImpl.createObjectURL(blob);
    const a = Object.assign(doc.createElement("a"), { href: url, download: name });
    doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URLImpl.revokeObjectURL(url), 2000);
  };
  return async (items, meta = {}) => {
    const files = FileImpl
      ? items.map(({ blob, name }) => new FileImpl([blob], name, { type: blob.type }))
      : null;
    if (files && nav?.canShare?.({ files })) {
      try {
        await nav.share({ files, ...meta });
        return "shared";
      } catch (err) {
        if (err?.name === "AbortError") return "cancelled";
        // fall through to a download when sharing fails for another reason
      }
    }
    items.forEach(download);
    return "downloaded";
  };
}
