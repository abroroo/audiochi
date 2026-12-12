/** @jest-environment node */
import { exportZip, importZip } from "./zipExport";
import { readZip } from "./unzip";
import { createZipWriter } from "./zip";
import { createIdbClipStore } from "./clipStore.idb";
import { createMemoryRecordStore } from "./memoryStore";
import { createRepos } from "./repos";
import { manyNights } from "../__fixtures__/nights";
import { nightRecords, seededRepos, T0, H } from "../__fixtures__/night";
import { encodeWav } from "../clips/wav";
import { createTrends } from "../services/trends";
import { createBus } from "../core/bus";

jest.setTimeout(30000);

const wav = (seed) =>
  encodeWav(
    Int16Array.from({ length: 1600 }, (_, i) => ((i * seed) % 2000) - 1000),
    16000,
  );
const bytesOf = async (parts) => new Uint8Array(await new Blob(parts).arrayBuffer());

async function profile(nights) {
  const seeded = await seededRepos(nights);
  const clipStore = createIdbClipStore({ recordStore: seeded.recordStore });
  return { ...seeded, clipStore };
}

async function emptyProfile(clock, config) {
  const recordStore = createMemoryRecordStore();
  await recordStore.open();
  const clipStore = createIdbClipStore({ recordStore });
  return {
    recordStore,
    clipStore,
    repos: createRepos({ recordStore, clock, config, bus: createBus() }),
  };
}

describe("ZIP export with clips", () => {
  it("round-trips records, clip files and clip links into a clean profile", async () => {
    const nights = [...manyNights({ count: 6 }), nightRecords()];
    const src = await profile(nights);
    const clips = await src.recordStore.query("clips");
    expect(clips.length).toBeGreaterThan(3);
    for (const [i, c] of clips.entries()) await src.clipStore.write(c.id, wav(i + 3));
    await src.clipStore.remove(clips[0].id); // record without a file: left out
    const { parts, clips: n } = await exportZip(src);
    expect(n).toBe(clips.length - 1);
    const zip = await bytesOf(parts);
    const names = [...readZip(zip).keys()];
    expect(names[0]).toBe("export.json");
    expect(names.filter((x) => x.startsWith("clips/"))).toHaveLength(clips.length - 1);

    const dst = await emptyProfile(src.clock, src.config);
    const now = T0 + 9 * H;
    const report = await importZip({ ...dst, config: src.config, bytes: zip, now });
    expect(report.imported).toMatchObject({ sessions: nights.length, clips: clips.length - 1 });
    expect(report.invalid.clips).toBe(1);
    for (const [i, c] of clips.slice(1).entries()) {
      const back = new Uint8Array(await (await dst.clipStore.read(c.id)).arrayBuffer());
      expect([...back]).toEqual([...wav(i + 4)]);
    }
    const events = await dst.recordStore.query("events");
    const linked = events
      .filter((e) => e.clipId)
      .map((e) => e.clipId)
      .sort();
    expect(linked).toEqual(
      clips
        .slice(1)
        .map((c) => c.id)
        .sort(),
    );

    const range = { from: "2026-01-01", to: "2026-12-31" };
    const a = await createTrends({ repos: src.repos, config: src.config }).nights(range);
    const b = await createTrends({ repos: dst.repos, config: src.config }).nights(range);
    expect(b).toEqual(a);

    const again = await importZip({ ...dst, config: src.config, bytes: zip, now });
    expect(again.imported.sessions).toBe(0);
    expect(again.skipped.clips).toBe(clips.length - 1);
  });

  it("skips expired clips that are not starred, and refuses a zip without export.json", async () => {
    const src = await profile([nightRecords()]);
    const clips = await src.recordStore.query("clips");
    for (const c of clips) await src.clipStore.write(c.id, wav(5));
    await src.recordStore.patch("clips", clips[0].id, { starred: true });
    const zip = await bytesOf((await exportZip(src)).parts);
    const dst = await emptyProfile(src.clock, src.config);
    const late = Math.max(...clips.map((c) => c.expiresAt)) + 1;
    const r = await importZip({ ...dst, config: src.config, bytes: zip, now: late });
    expect(r.imported.clips).toBe(1); // only the starred one
    expect(r.skipped.clips).toBe(clips.length - 1);
    const w = createZipWriter({ now: late });
    const other = await bytesOf([w.header("notes.txt", 0, 0), w.finish()]);
    await expect(
      importZip({ ...dst, config: src.config, bytes: other, now: late }),
    ).rejects.toMatchObject({ code: "importInvalid", message: "zip without export.json" });
  });
});
