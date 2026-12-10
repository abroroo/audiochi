import { act, renderHook, waitFor } from "@testing-library/react";
import useSessionState from "./useSessionState";
import useClipPlayer from "./useClipPlayer";
import { createBus } from "../../sleep/core/bus";

describe("useSessionState", () => {
  it("re-reads the supervisor on session, gap and store events, never per audio window", () => {
    const bus = createBus();
    let n = 0;
    const engine = {
      bus,
      supervisor: { state: () => ({ name: "recording", n: ++n, warnings: [] }) },
    };
    const { result } = renderHook(() => useSessionState(engine));
    const reads = n;
    act(() => {
      for (let i = 0; i < 100; i++) bus.emit("detect/window", {});
      bus.emit("capture/level", {});
    });
    expect(n).toBe(reads);
    act(() => bus.emit("gap/opened", {}));
    expect(result.current.n).toBe(reads + 1);
    act(() => bus.emit("session/warning", { code: "x" }));
    expect(n).toBe(reads + 2);
  });

  it("is idle without an engine", () => {
    const { result } = renderHook(() => useSessionState(null));
    expect(result.current.name).toBe("idle");
  });
});

describe("useClipPlayer", () => {
  it("shows a missing recording, and revokes URLs it made", async () => {
    const revokeUrl = jest.fn();
    const clipUrl = jest.fn(async (id) => (id === "gone" ? null : "blob:x"));
    const { result, unmount } = renderHook(() => useClipPlayer({ clipUrl, revokeUrl }));
    const el = { play: jest.fn(async () => {}), pause: jest.fn(), src: "" };
    result.current.audioRef.current = el;
    await act(() => result.current.play("gone"));
    expect(result.current.player).toMatchObject({ id: "gone", state: "missing" });
    await act(() => result.current.play("ok"));
    expect(el.src).toBe("blob:x");
    act(() => result.current.events.onPlay());
    await waitFor(() => expect(result.current.player.state).toBe("playing"));
    // React clears currentTarget after the handler: values must be read inside it.
    const e = { currentTarget: { currentTime: 1.5, duration: 4 } };
    act(() => {
      result.current.events.onLoadedMetadata(e);
      result.current.events.onTimeUpdate(e);
      e.currentTarget = null;
    });
    expect(result.current.player).toMatchObject({ duration: 4, time: 1.5 });
    unmount();
    expect(revokeUrl).toHaveBeenCalledWith("blob:x");
  });
});
