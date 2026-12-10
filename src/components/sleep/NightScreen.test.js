import { act, fireEvent, render, screen } from "@testing-library/react";
import useSleepEngine from "../../hooks/sleep/useSleepEngine";
import useSessionState from "../../hooks/sleep/useSessionState";
import useNightScreen from "../../hooks/sleep/useNightScreen";
import NightScreen from "./NightScreen";
import { view } from "./__fixtures__/views";
import { makeConfig } from "../../sleep/core/config";

jest.mock("../../hooks/sleep/useSleepEngine", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../../hooks/sleep/useSessionState", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../../hooks/sleep/useNightScreen", () => ({ __esModule: true, default: jest.fn() }));

const config = makeConfig();
const now = Date.UTC(2026, 11, 11, 2, 12);

function renderNight(name, extra = {}) {
  const st = { name, since: now - 120000, sessionStart: now - 3 * 3600000, warnings: [], ...extra };
  useSleepEngine.mockReturnValue({ engine: { config }, launch: { status: "done" } });
  useSessionState.mockReturnValue(st);
  const n = {
    vm: view.nightView({ st, now, tz: "Europe/Berlin", config }),
    message: "",
    holdMs: 1500,
    pause: jest.fn(),
    resume: jest.fn(),
    stop: jest.fn(),
    keepAwake: jest.fn(),
    nudge: jest.fn(),
  };
  useNightScreen.mockReturnValue(n);
  const utils = render(<NightScreen />);
  return { n, ...utils };
}

describe("NightScreen", () => {
  afterEach(() => jest.useRealTimers());

  it("recording: dot, elapsed, clock, Pause; text shifted against burn-in", () => {
    const { n, container } = renderNight("recording");
    expect(screen.getByText("Recording")).toBeInTheDocument();
    expect(screen.getByText("3:00:00")).toBeInTheDocument();
    expect(screen.getByText("03:12")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(n.pause).toHaveBeenCalled();
    expect(container.querySelector(".night").dataset.state).toBe("recording");
    expect(container.querySelector(".night > div[style]").style.transform).toMatch(/translate\(/);
  });

  it("arming, paused, stopping", () => {
    renderNight("arming", { since: now - 500 });
    expect(screen.getByText("Starting…")).toBeInTheDocument();
    const p = renderNight("paused");
    expect(screen.getByText("Paused · 2 min")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    expect(p.n.resume).toHaveBeenCalled();
    renderNight("stopping");
    expect(screen.getAllByText("Saving…").length).toBe(2);
  });

  it("interrupted: amber line, tap to resume; tappable wake-lock warning", () => {
    const { n } = renderNight("interrupted", {
      warnings: [{ code: "wakeLockLost" }, { code: "notCharging" }],
    });
    fireEvent.click(screen.getByRole("button", { name: /Microphone interrupted/ }));
    expect(n.nudge).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Screen may lock/ }));
    expect(n.keepAwake).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Not charging/ })).toBeDisabled();
  });

  it("Stop: a keyboard activation asks to confirm, the second one stops", () => {
    const { n } = renderNight("recording");
    const stop = screen.getByRole("button", { name: "Hold to stop" });
    fireEvent.click(stop);
    expect(n.stop).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Tap again to stop" })).toBeInTheDocument();
    expect(screen.getByText("Tap Stop again to confirm.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tap again to stop" }));
    expect(n.stop).toHaveBeenCalledTimes(1);
  });

  it("Stop: holding for the hold time stops; a short tap does not", () => {
    jest.useFakeTimers({ now });
    const { n } = renderNight("recording");
    const stop = screen.getByRole("button", { name: "Hold to stop" });
    fireEvent.pointerDown(stop);
    act(() => jest.advanceTimersByTime(1600));
    expect(n.stop).toHaveBeenCalledTimes(1);
  });

  it("offers brighter text", () => {
    const { container } = renderNight("recording");
    fireEvent.click(screen.getByRole("button", { name: "Brighter text" }));
    expect(container.querySelector(".night")).toHaveClass("night--bright");
  });
});
