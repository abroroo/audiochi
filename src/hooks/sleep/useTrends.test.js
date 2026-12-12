import { act, renderHook, waitFor } from "@testing-library/react";
import useTrends from "./useTrends";
import useTagsManager from "./useTagsManager";
import { makeConfig } from "../../sleep/core/config";
import { ERROR_CODES, SleepError } from "../../sleep/core/errors";

let engine;
jest.mock("./useSleepEngine", () => ({
  __esModule: true,
  default: () => ({ engine, launch: { status: "done" } }),
}));
jest.mock("./useSessionState", () => ({ __esModule: true, default: () => ({ name: "idle" }) }));
jest.mock("./useBanners", () => ({ __esModule: true, default: () => ({ banners: [] }) }));

const night = (nightOf, snore) => ({
  nightOf,
  summary: { snoreMinutesPerHour: snore, quality: "good", short: false, coveragePct: 95 },
  tags: [],
  who: { me: 0, partner: 0 },
});

describe("useTrends", () => {
  beforeEach(() => {
    engine = {
      config: makeConfig({ trends: { bootstrapIters: 50 } }),
      trends: {
        nights: jest.fn(async ({ to }) => [night(to, 2), night(to, 3), night(to, 4)].slice(0, 3)),
        heatmap: jest.fn(async () => []),
      },
      tags: { list: jest.fn(async () => []) },
    };
  });

  it("loads the range, reloads on a new range but not on a new metric", async () => {
    const { result } = renderHook(() => useTrends());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.view.state).toBe("ready");
    expect(result.current.range.label).toBe("Last 30 days");
    expect(engine.trends.nights).toHaveBeenCalledTimes(1);
    act(() => result.current.setMetric("talk"));
    expect(result.current.view.metric).toBe("talk");
    expect(engine.trends.nights).toHaveBeenCalledTimes(1);
    act(() => result.current.setRange("month"));
    await waitFor(() => expect(result.current.grid).not.toBeNull());
    expect(engine.trends.nights).toHaveBeenCalledTimes(2);
    expect(result.current.canNextMonth).toBe(false);
    act(() => result.current.shiftMonth(-1));
    await waitFor(() => expect(engine.trends.nights).toHaveBeenCalledTimes(3));
    expect(result.current.canNextMonth).toBe(true);
  });

  it("ends the range at a recorded night newer than last night", async () => {
    engine.reports = { recent: jest.fn(async () => [{ nightOf: "2999-01-02" }]) };
    const { result } = renderHook(() => useTrends());
    await waitFor(() => expect(result.current.range.to).toBe("2999-01-02"));
    await waitFor(() => expect(result.current.status).toBe("ready"));
  });

  it("reports an error and retries", async () => {
    engine.trends.nights.mockRejectedValueOnce(new Error("disk"));
    const { result } = renderHook(() => useTrends());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toBe("disk");
    await act(() => result.current.retry());
    expect(result.current.status).toBe("ready");
  });
});

describe("useTagsManager", () => {
  it("reloads after each action and words failures", async () => {
    let list = [{ id: "tag_a", name: "Alcohol" }];
    engine = {
      tags: {
        list: jest.fn(async () => list),
        add: jest.fn(async (name) => {
          if (name === "Alcohol")
            throw new SleepError(ERROR_CODES.TAG_INVALID, "x", { detail: "duplicate" });
          list = [...list, { id: "tag_b", name }];
        }),
        rename: jest.fn(async () => {}),
        archive: jest.fn(async () => {}),
      },
    };
    const { result } = renderHook(() => useTagsManager());
    await waitFor(() => expect(result.current.tags.active).toHaveLength(1));
    let ok;
    await act(async () => (ok = await result.current.add("Screens")));
    expect(ok).toBe(true);
    expect(result.current.tags.active.map((t) => t.name)).toEqual(["Alcohol", "Screens"]);
    expect(result.current.status).toEqual({ text: "Added “Screens”.", tone: "ok" });
    await act(async () => (ok = await result.current.add("Alcohol")));
    expect(ok).toBe(false);
    expect(result.current.status.text).toMatch(/already exists/);
    await act(() => result.current.archive("tag_a"));
    expect(engine.tags.archive).toHaveBeenCalledWith("tag_a", true);
    await act(() => result.current.restore("tag_a"));
    expect(engine.tags.archive).toHaveBeenCalledWith("tag_a", false);
  });
});
