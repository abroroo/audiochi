/**
 * Settings data actions (07 "Settings"; 06 "Export and import"): export as one JSON file or
 * a ZIP with the clips, import either, delete a night or everything, and the storage view.
 */
import { PREF_KEYS } from "./prefs";

const MB = 1024 * 1024;

/**
 * @param {{ storage: any, clock: any, eviction: any, deliver: (f: { blob: Blob,
 *   name: string }) => Promise<string> }} deps
 */
export function createDataActions({ storage, clock, eviction, deliver }) {
  const { repos } = storage;
  return {
    /**
     * @param {"json"|"zip"} [kind] zip adds every clip still on the device as a WAV
     * @returns {Promise<string>} "shared", "downloaded" or "cancelled"
     */
    async exportFile(kind = "json") {
      const day = new Date(clock.now()).toISOString().slice(0, 10);
      if (kind === "zip") {
        const { parts } = await storage.exportZip();
        const blob = new Blob(parts, { type: "application/zip" });
        return deliver({ blob, name: `audiochi-sleep-${day}.zip` });
      }
      const parts = [];
      for await (const chunk of storage.exportJson()) parts.push(chunk);
      const blob = new Blob(parts, { type: "application/json" });
      return deliver({ blob, name: `audiochi-sleep-${day}.json` });
    },
    /** @param {{ text(): Promise<string>, arrayBuffer?(): Promise<ArrayBuffer> }} file */
    async importFile(file) {
      const report = file.arrayBuffer
        ? await storage.importBytes(new Uint8Array(await file.arrayBuffer()))
        : await storage.importJson(await file.text());
      const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
      return {
        imported: sum(report.imported),
        skipped: sum(report.skipped),
        invalid: sum(report.invalid),
        nights: report.imported.sessions || 0,
        clips: report.imported.clips || 0,
      };
    },
    deleteNight: (nightOf) => storage.deletion.deleteNight(nightOf),
    async deleteAll() {
      const keep = [...Object.values(PREF_KEYS), "install.firstRunAt", "storage.persistAsked"];
      await storage.deletion.deleteAll({ keepSettings: keep });
      eviction.reset();
    },
    /** @returns {Promise<{ usageMb: number|null, quotaMb: number|null, freeMb: number|null,
     *   level: string, persisted: boolean|null, clipMb: number, clipCount: number,
     *   nights: number }>} */
    async storageInfo() {
      const [q, persisted, clips, sessions] = await Promise.all([
        storage.quota.check().catch(() => ({ usageMb: null, quotaMb: null, freeMb: null })),
        repos.settings.get("storage.persisted"),
        repos.clips.all(),
        repos.sessions.list(),
      ]);
      const bytes = clips.reduce((s, c) => s + (c.bytes || 0), 0);
      return {
        usageMb: q.usageMb ?? null,
        quotaMb: q.quotaMb ?? null,
        freeMb: q.freeMb ?? null,
        level: q.level || "ok",
        persisted: persisted ?? null,
        clipMb: Math.round((bytes / MB) * 10) / 10,
        clipCount: clips.length,
        nights: new Set(sessions.map((s) => s.nightOf)).size,
      };
    },
  };
}
