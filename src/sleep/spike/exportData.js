// JSON export of spike nights, delivered through the Web Share sheet when it can carry files
// (handy on phones) and as a plain download otherwise.

export const EXPORT_VERSION = 1;

/**
 * @param {{ sessions: object[], entriesBySession: Record<string, object[]>, now: number,
 *   ua?: string }} args
 * @returns {object} serialisable export document
 */
export function buildExport({ sessions, entriesBySession, now, ua }) {
  return {
    kind: "audiochi-sleep-spike",
    version: EXPORT_VERSION,
    exportedAt: new Date(now).toISOString(),
    ua,
    sessions: sessions.map((s) => ({ ...s, entries: entriesBySession[s.id] ?? [] })),
  };
}

/** @param {number} now @param {string} [suffix] @returns {string} local-time file name */
export function exportFileName(now, suffix = "") {
  const d = new Date(now);
  const p = (n) => String(n).padStart(2, "0");
  const date = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const stamp = `${date}-${p(d.getHours())}-${p(d.getMinutes())}`;
  return `sleep-spike-${stamp}${suffix ? `-${suffix}` : ""}.json`;
}

/**
 * Shares or downloads the JSON. Returns how it was delivered.
 * @param {{ data: object, fileName: string, nav: any, doc: Document,
 *   urlApi?: { createObjectURL(b: Blob): string, revokeObjectURL(u: string): void } }} args
 * @returns {Promise<"shared"|"downloaded"|"cancelled">}
 */
export async function deliverExport({ data, fileName, nav, doc, urlApi = URL }) {
  const json = JSON.stringify(data, null, 2);
  const type = "application/json";
  const FileCtor = typeof File === "function" ? File : null;
  if (FileCtor && nav?.canShare && nav?.share) {
    const file = new FileCtor([json], fileName, { type });
    if (nav.canShare({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: fileName });
        return "shared";
      } catch (err) {
        if (err?.name === "AbortError") return "cancelled";
        // any other share failure falls through to a download
      }
    }
  }
  const url = urlApi.createObjectURL(new Blob([json], { type }));
  const a = doc.createElement("a");
  a.href = url;
  a.download = fileName;
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => urlApi.revokeObjectURL(url), 10_000);
  return "downloaded";
}
