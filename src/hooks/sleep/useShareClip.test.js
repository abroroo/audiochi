import { act, renderHook, waitFor } from "@testing-library/react";
import useShareClip from "./useShareClip";

const ROW = {
  id: "evt_1",
  clipId: "clp_1",
  cls: "snore",
  verdict: "me",
  relabel: null,
  clsLabel: "Snoring",
  band: null,
  start: Date.UTC(2026, 11, 11, 2, 12),
  tz: "Europe/Berlin",
};
const RESULT = { kind: "video", files: [{ name: "c.mp4" }], title: "t", text: "x" };

function fakeShare({ make, send } = {}) {
  return {
    prepare: jest.fn(() => ({ ctx: 1 })),
    make: jest.fn(make || (async ({ onProgress }) => (onProgress(0.5), RESULT))),
    send: jest.fn(send || (async () => "shared")),
  };
}

describe("useShareClip", () => {
  it("tap 1 prepares audio at once and makes the card; tap 2 shares it", async () => {
    const share = fakeShare();
    const { result } = renderHook(() => useShareClip(share));
    act(() => {
      result.current.start(ROW);
    });
    expect(share.prepare).toHaveBeenCalledTimes(1); // inside the tap, before any await
    expect(result.current.share).toMatchObject({ id: "evt_1", state: "making" });
    expect(result.current.share.card).toMatchObject({ who: "Caught: Me", time: "3:12 am" });
    await waitFor(() => expect(result.current.share.state).toBe("ready"));
    const args = share.make.mock.calls[0][0];
    expect(args).toMatchObject({ clipId: "clp_1", prep: { ctx: 1 }, size: { maxSec: 15 } });
    expect(typeof args.canvas).toBe("function");
    act(() => result.current.send());
    expect(share.send).toHaveBeenCalledWith(RESULT); // synchronously, inside tap 2
    await waitFor(() => expect(result.current.share).toMatchObject({ state: "sent", note: "Shared." }));
    act(() => result.current.close());
    expect(result.current.share.state).toBe("idle");
  });

  it("a cancelled share sheet stays ready; a download says so", async () => {
    let how = "cancelled";
    const share = fakeShare({ send: async () => how });
    const { result } = renderHook(() => useShareClip(share));
    await act(() => result.current.start(ROW));
    await act(async () => result.current.send());
    expect(result.current.share.state).toBe("ready");
    how = "downloaded";
    await act(async () => result.current.send());
    expect(result.current.share.note).toBe("Saved to your downloads.");
  });

  it("errors: a removed recording, anything else, and a closed panel ignores late results", async () => {
    const missing = Object.assign(new Error("gone"), { code: "missing" });
    const share = fakeShare({ make: async () => Promise.reject(missing) });
    const { result } = renderHook(() => useShareClip(share));
    await act(() => result.current.start(ROW));
    expect(result.current.share).toMatchObject({ state: "error", note: "Recording was removed." });
    share.make.mockImplementation(async () => Promise.reject(new Error("x")));
    await act(() => result.current.start(ROW));
    expect(result.current.share.note).toBe("Couldn't make the clip. Try again.");
    let finish;
    share.make.mockImplementation(() => new Promise((r) => (finish = r)));
    act(() => {
      result.current.start(ROW);
    });
    act(() => result.current.close());
    await act(async () => finish(RESULT));
    expect(result.current.share.state).toBe("idle");
  });

  it("partner or unlabelled clips need 'They're OK with this' before anything is made", async () => {
    const share = fakeShare();
    const { result } = renderHook(() => useShareClip(share));
    for (const verdict of ["partner", null]) {
      act(() => {
        result.current.start({ ...ROW, verdict });
      });
      expect(result.current.share.state).toBe("confirm");
      expect(share.prepare).not.toHaveBeenCalled();
      expect(share.make).not.toHaveBeenCalled();
    }
    const asked = result.current.share.card;
    act(() => result.current.confirm());
    expect(share.prepare).toHaveBeenCalledTimes(1); // inside the OK tap
    await waitFor(() => expect(result.current.share.state).toBe("ready"));
    expect(result.current.share.card).toBe(asked); // same caption as the one asked about
  });

  it("talk clips are never shared", () => {
    const share = fakeShare();
    const { result } = renderHook(() => useShareClip(share));
    act(() => {
      result.current.start({ ...ROW, cls: "talk" });
    });
    expect(result.current.share.state).toBe("idle");
    expect(share.prepare).not.toHaveBeenCalled();
    expect(result.current.rule({ ...ROW, cls: "talk" }).allowed).toBe(false);
  });
});
