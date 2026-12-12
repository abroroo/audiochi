import { act, renderHook, waitFor } from "@testing-library/react";
import useWrappedShare from "./useWrappedShare";
import useStoryPlayer from "./useStoryPlayer";
import { slide } from "../../sleep/view/wrappedParts";
import { slideLayout } from "../../sleep/view/wrappedLayout";

const clip = (verdict) => ({ clipId: "c", cls: "snore", verdict, durationSec: 5 });
const story = (c) => ({
  slides: [
    slide(0, { id: "intro", eyebrow: "Your night, wrapped", big: "Thu 10 Dec" }),
    slide(1, { id: "loudest", eyebrow: "Loudest", big: "3:12 am", clip: c }),
    slide(2, { id: "outro", eyebrow: "Thu", big: "7.0" }),
  ],
  share: { title: "t", text: "x", fileBase: "f" },
});
const RESULT = { kind: "video", files: [], title: "t", text: "x" };
const api = () => ({
  prepare: jest.fn(() => ({ ctx: 1 })),
  make: jest.fn(async () => RESULT),
  send: jest.fn(async () => "shared"),
});

describe("useWrappedShare (D33, D37)", () => {
  it("only Me clips: one tap makes the video with clips; tap 2 shares", async () => {
    const a = api();
    const { result } = renderHook(() => useWrappedShare({ story: story(clip("me")), api: a }));
    act(() => result.current.start());
    expect(a.prepare).toHaveBeenCalled(); // inside the tap
    await waitFor(() => expect(result.current.share.state).toBe("ready"));
    const o = a.make.mock.calls[0][0];
    expect(o.slides[1].clip).not.toBeNull();
    expect(o.timeline.total).toBeLessThanOrEqual(30);
    act(() => result.current.send());
    expect(a.send).toHaveBeenCalledWith(RESULT);
    await waitFor(() => expect(result.current.share.state).toBe("sent"));
  });

  it("a partner clip asks once; Leave clips out makes a numbers-only video", async () => {
    const a = api();
    const { result } = renderHook(() => useWrappedShare({ story: story(clip("partner")), api: a }));
    act(() => result.current.start());
    expect(result.current.share.state).toBe("confirm");
    expect(a.prepare).not.toHaveBeenCalled();
    act(() => {
      result.current.withoutClips();
    });
    expect(a.prepare).toHaveBeenCalled();
    await waitFor(() => expect(result.current.share.state).toBe("ready"));
    const o = a.make.mock.calls[0][0];
    expect(o.slides.every((s) => !s.clip)).toBe(true);
    expect(o.layouts.every((l) => !l.wave)).toBe(true);
  });

  it("They're OK with this keeps the clip", async () => {
    const a = api();
    const { result } = renderHook(() => useWrappedShare({ story: story(clip(null)), api: a }));
    act(() => result.current.start());
    act(() => {
      result.current.withClips();
    });
    await waitFor(() => expect(result.current.share.state).toBe("ready"));
    expect(a.make.mock.calls[0][0].slides[1].clip).toMatchObject({ clipId: "c" });
  });
});

describe("useStoryPlayer", () => {
  it("next, back, the end, replay; pause stops the audio clock", () => {
    const s = story(null).slides;
    const wrappedApi = { clip: jest.fn(async () => null), pause: jest.fn(), resume: jest.fn(), audible: () => false, unlock: jest.fn() };
    const { result } = renderHook(() =>
      useStoryPlayer({ slides: s, layouts: s.map((x) => slideLayout(x)), api: wrappedApi, draw: jest.fn() }),
    );
    expect(result.current.index).toBe(0);
    act(() => result.current.next());
    act(() => result.current.next());
    expect(result.current.index).toBe(2);
    act(() => result.current.next());
    expect(result.current.ended).toBe(true);
    act(() => result.current.restart());
    expect([result.current.index, result.current.ended]).toEqual([0, false]);
    act(() => result.current.prev());
    expect(result.current.index).toBe(0);
    act(() => result.current.pause());
    expect(result.current.paused).toBe(true);
    expect(wrappedApi.pause).toHaveBeenCalled();
  });
});
