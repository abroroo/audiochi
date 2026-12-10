import { buildExport, deliverExport, exportFileName } from "./exportData";

describe("buildExport", () => {
  it("nests entries under their sessions", () => {
    const out = buildExport({
      sessions: [{ id: "a" }, { id: "b" }],
      entriesBySession: { a: [{ t: 1 }] },
      now: Date.UTC(2026, 11, 10, 7, 5),
      ua: "x",
    });
    expect(out).toMatchObject({ kind: "audiochi-sleep-spike", version: 1, ua: "x" });
    expect(out.exportedAt).toBe("2026-12-10T07:05:00.000Z");
    expect(out.sessions).toEqual([{ id: "a", entries: [{ t: 1 }] }, { id: "b", entries: [] }]);
  });
  it("names files by time", () => {
    expect(exportFileName(new Date(2026, 11, 10, 7, 5).getTime(), "night")).toBe(
      "sleep-spike-2026-12-10-07-05-night.json",
    );
  });
});

describe("deliverExport", () => {
  const urlApi = { createObjectURL: jest.fn(() => "blob:x"), revokeObjectURL: jest.fn() };

  it("uses the share sheet when files can be shared", async () => {
    const nav = { canShare: () => true, share: jest.fn(async () => {}) };
    const how = await deliverExport({ data: {}, fileName: "f.json", nav, doc: document, urlApi });
    expect(how).toBe("shared");
    expect(nav.share.mock.calls[0][0].files[0].name).toBe("f.json");
  });

  it("reports a cancelled share", async () => {
    const abort = Object.assign(new Error("x"), { name: "AbortError" });
    const nav = { canShare: () => true, share: async () => { throw abort; } };
    expect(await deliverExport({ data: {}, fileName: "f", nav, doc: document, urlApi }))
      .toBe("cancelled");
  });

  it("falls back to a download link", async () => {
    const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const how = await deliverExport({ data: { a: 1 }, fileName: "f.json", nav: {}, doc: document,
      urlApi });
    expect(how).toBe("downloaded");
    expect(click).toHaveBeenCalled();
    expect(urlApi.createObjectURL).toHaveBeenCalled();
    click.mockRestore();
  });
});
