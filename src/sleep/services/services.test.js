/** @jest-environment node */
import { createPrefs, checkClipDays } from "./prefs";
import { createEvictionCheck, wasEvicted } from "./eviction";
import { createNightEdits } from "./nightEdits";
import { createClipActions } from "./clips";
import { createDataActions } from "./dataActions";
import { createIdbClipStore } from "../store/clipStore.idb";
import { createDataDeletion } from "../store/deleteData";
import { exportJsonChunks, importJson } from "../store/exportImport";
import { nightRecords, seededRepos, H } from "../__fixtures__/night";

const DAY = 24 * H;
const memoryMarker = (v = null) => ({ v, read: () => v, write: (x) => (v = x) });

describe("prefs", () => {
  it("falls back to config, saves, validates, and re-expires kept clips", async () => {
    const { repos, config } = await seededRepos();
    const prefs = createPrefs({ repos, config });
    expect(await prefs.load()).toMatchObject({ keepTalk: true, clipDays: 30, onboarded: false });
    await prefs.set("keepTalk", false);
    expect(prefs.nightOverrides()).toEqual({
      clips: { keepTalk: false },
      retention: { clipDays: 30 },
    });
    await prefs.set("clipDays", 7);
    const clip = await repos.clips.get("clp_ses_a_c1");
    expect(clip.expiresAt).toBe(clip.start + 7 * DAY);
    await expect(prefs.set("clipDays", 0)).rejects.toThrow(/whole days/);
    await expect(prefs.set("nope", 1)).rejects.toThrow(/unknown pref/);
    expect(checkClipDays(2.5)).toMatch(/whole/);
    const again = createPrefs({ repos, config });
    expect(await again.load()).toMatchObject({ keepTalk: false, clipDays: 7 });
  });
});

describe("onboarding only on a truly empty first run (D34)", () => {
  it("anyone with a recorded night is marked onboarded and stays so", async () => {
    const { repos, config } = await seededRepos();
    const prefs = createPrefs({ repos, config });
    await prefs.load();
    expect(await prefs.adoptReturning()).toMatchObject({ onboarded: true });
    expect(await createPrefs({ repos, config }).load()).toMatchObject({ onboarded: true });
  });

  it("an empty store stays a first run", async () => {
    const { repos, config } = await seededRepos([]);
    const prefs = createPrefs({ repos, config });
    await prefs.load();
    expect(await prefs.adoptReturning()).toMatchObject({ onboarded: false });
  });
});

describe("eviction notice", () => {
  it("only when a device that had nights comes back without its install record", async () => {
    expect(wasEvicted({ marker: { hadData: true }, installedAt: undefined })).toBe(true);
    expect(wasEvicted({ marker: { hadData: true }, installedAt: 5 })).toBe(false);
    expect(wasEvicted({ marker: null, installedAt: undefined })).toBe(false);
    const { repos, clock } = await seededRepos([]);
    const marker = memoryMarker({ hadData: true });
    const ev = createEvictionCheck({ repos, marker, clock });
    expect(await ev.check()).toBe(true);
    expect(await ev.check()).toBe(true); // stays until dismissed
    await ev.dismiss();
    expect(await ev.check()).toBe(false);
    expect(marker.read()).toEqual({ hadData: false });
  });
});

describe("night edits and clip actions", () => {
  it("labels events, tags every session of the night, keeps notes short", async () => {
    const { repos, clock } = await seededRepos();
    const edits = createNightEdits({ repos, clock });
    await edits.label({ id: "evt_ses_a_s0", sessionId: "ses_a", cls: "snore" }, "other", "Fan");
    expect(await repos.labels.get("evt_ses_a_s0")).toMatchObject({
      verdict: "other",
      relabel: "Fan",
    });
    await edits.unlabel("evt_ses_a_s0");
    expect(await repos.labels.get("evt_ses_a_s0")).toBeUndefined();
    expect(await edits.setTags("2026-12-10", ["tag_alcohol", "tag_alcohol"])).toEqual([
      "tag_alcohol",
    ]);
    expect((await repos.sessions.get("ses_a")).tags).toEqual(["tag_alcohol"]);
    expect((await edits.setNotes("2026-12-10", "x".repeat(600))).length).toBe(500);
    expect(await edits.setNotes("1999-01-01", "hi")).toBe("");
  });

  it("plays, stars and deletes clips (file, record, event link)", async () => {
    const { repos, recordStore } = await seededRepos();
    const clipStore = createIdbClipStore({ recordStore });
    await clipStore.write("clp_ses_a_c1", Uint8Array.from([1, 2, 3]));
    const created = [];
    const clips = createClipActions({
      repos,
      clipStore,
      objectUrl: { create: (b) => (created.push(b), "blob:1") },
    });
    expect(await clips.url("clp_ses_a_c1")).toBe("blob:1");
    expect(created[0].type).toBe("audio/wav");
    expect(await clips.url("clp_missing")).toBeNull();
    await clips.star("clp_ses_a_c1");
    expect((await repos.clips.get("clp_ses_a_c1")).starred).toBe(true);
    await clips.remove("clp_ses_a_c1");
    expect(await repos.clips.get("clp_ses_a_c1")).toBeUndefined();
    expect(await clipStore.read("clp_ses_a_c1")).toBeNull();
    const ev = (await repos.events.bySession("ses_a")).find((e) => e.id === "evt_ses_a_c1");
    expect(ev.clipId).toBeNull();
  });
});

describe("data actions", () => {
  async function setup(nights) {
    const s = await seededRepos(nights);
    const clipStore = createIdbClipStore({ recordStore: s.recordStore });
    await clipStore.write("clp_ses_a_c1", Uint8Array.from([1]));
    const storage = {
      repos: s.repos,
      clipStore,
      deletion: createDataDeletion({ recordStore: s.recordStore, clipStore, repos: s.repos }),
      exportJson: () =>
        exportJsonChunks({ recordStore: s.recordStore, clock: s.clock, config: s.config }),
      importJson: (data) => importJson({ recordStore: s.recordStore, config: s.config, data }),
      quota: { check: async () => ({ usageMb: 12.3, quotaMb: 2000, freeMb: 1987.7, level: "ok" }) },
    };
    const delivered = [];
    const marker = memoryMarker({ hadData: true });
    const eviction = createEvictionCheck({ repos: s.repos, marker, clock: s.clock });
    const deliver = async (f) => (delivered.push(f), "downloaded");
    const data = createDataActions({ storage, clock: s.clock, eviction, deliver });
    return { ...s, clipStore, data, delivered, marker };
  }

  it("exports a dated JSON file and imports it back, counting duplicates", async () => {
    const { data, delivered } = await setup();
    expect(await data.exportFile()).toBe("downloaded");
    expect(delivered[0].name).toBe("audiochi-sleep-2026-12-11.json");
    const text = await delivered[0].blob.text();
    const r = await data.importFile({ text: async () => text });
    expect(r).toMatchObject({ imported: 0, invalid: 0, nights: 0 });
    expect(r.skipped).toBeGreaterThan(400);
  });

  it("deletes one night (files, records, labels) or everything, keeping preferences", async () => {
    const other = nightRecords({ id: "ses_z", start: Date.UTC(2026, 11, 11, 22) });
    other.session.nightOf = "2026-12-11";
    const { data, repos, clipStore, marker } = await setup([nightRecords(), other]);
    await repos.labels.set({
      eventId: "evt_ses_a_c1",
      sessionId: "ses_a",
      cls: "cough",
      verdict: "me",
      at: 1,
    });
    await repos.settings.set("prefs.clipDays", 7);
    expect(await data.deleteNight("2026-12-10")).toBe(1);
    expect(await repos.sessions.get("ses_a")).toBeUndefined();
    expect(await repos.events.bySession("ses_a")).toEqual([]);
    expect(await repos.minutes.bySession("ses_a")).toEqual([]);
    expect(await repos.labels.get("evt_ses_a_c1")).toBeUndefined();
    expect(await clipStore.list()).toEqual([]);
    expect(await repos.sessions.get("ses_z")).toBeDefined();
    const info = await data.storageInfo();
    expect(info).toMatchObject({ nights: 1, clipCount: 3, usageMb: 12.3 });
    await data.deleteAll();
    expect(await repos.sessions.list()).toEqual([]);
    expect(await repos.settings.get("prefs.clipDays")).toBe(7);
    expect(marker.read()).toEqual({ hadData: false });
  });
});
