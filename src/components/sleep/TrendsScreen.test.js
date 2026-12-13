import { fireEvent, render, screen, within } from "@testing-library/react";
import useTrends from "../../hooks/sleep/useTrends";
import TrendsScreen from "./TrendsScreen";
import { view } from "./__fixtures__/views";
import { makeConfig } from "../../sleep/core/config";

jest.mock("../../hooks/sleep/useTrends", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("next/navigation", () => ({ usePathname: () => "/sleep/trends" }));

const config = makeConfig({ trends: { bootstrapIters: 200 } });
const END = "2026-12-12";
const nights = Array.from({ length: 24 }, (_, i) => ({
  nightOf: view.shiftNight(END, i - 23),
  summary: {
    snoreMinutesPerHour: i % 3 ? 2 + (i % 4) * 0.4 : 6,
    coughCount: 1,
    talkMinutes: 0.2,
    coveragePct: i === 5 ? 60 : 95,
    noiseFloorDb: -50,
    quality: i === 5 ? "poor" : "good",
    short: false,
    configHash: "a",
  },
  tags: i % 3 ? (i === 4 ? ["tag_tape"] : []) : ["tag_alcohol"],
  who: { me: 0, partner: 0 },
}));
const tags = [
  { id: "tag_alcohol", name: "Alcohol" },
  { id: "tag_tape", name: "Mouth tape" },
];

function hook(choice = {}, extra = {}) {
  const c = { range: "30", month: "2026-12", metric: "snore", includePoor: false, ...choice };
  const range = view.rangeOf({ ...c, endNightOf: END });
  const t = {
    banners: [],
    onAction: jest.fn(),
    ranges: view.RANGES.map(({ key, label }) => ({ key, label })),
    metrics: view.METRIC_KEYS.map((key) => ({ key, label: view.METRIC_VIEW[key].label })),
    weekdays: view.WEEKDAYS,
    status: "ready",
    choice: c,
    range,
    view: view.trendsView({
      nights,
      heat: [],
      tags,
      config,
      range,
      metric: c.metric,
      includePoor: c.includePoor,
    }),
    grid:
      c.range === "month"
        ? view.monthGrid(nights, { month: c.month, metric: c.metric, endNightOf: END })
        : null,
    canNextMonth: false,
    setRange: jest.fn(),
    setMetric: jest.fn(),
    toggleIncludePoor: jest.fn(),
    shiftMonth: jest.fn(),
    retry: jest.fn(),
    ...extra,
  };
  useTrends.mockReturnValue(t);
  render(<TrendsScreen />);
  return t;
}

describe("TrendsScreen", () => {
  it("ready: chart summary, low-quality toggle, heatmap, gated tag, table", () => {
    const t = hook();
    expect(screen.getByRole("link", { name: "Trends" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText(/^Snoring rate: usual/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Chart, min/h" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Count them" }));
    expect(t.toggleIncludePoor).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Coughs" }));
    expect(t.setMetric).toHaveBeenCalledWith("coughs");
    fireEvent.click(screen.getByRole("radio", { name: "90 days" }));
    expect(t.setRange).toHaveBeenCalledWith("90");
    const fx = screen.getByRole("region", { name: /Tags/ });
    expect(within(fx).getByText("Needs more nights")).toBeInTheDocument();
    expect(within(fx).getByText(/Associated, not proven/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Snoring by hour of the night" })).toBeInTheDocument();
    expect(screen.getByText("Show as a table")).toBeInTheDocument();
  });

  it("too little data: progress and a wider range", () => {
    const t = hook(
      { range: "7" },
      {
        view: view.trendsView({
          nights: nights.slice(-2),
          heat: [],
          tags,
          config,
          range: view.rangeOf({ range: "7", endNightOf: END }),
          metric: "snore",
          includePoor: false,
        }),
      },
    );
    expect(
      screen.getByRole("heading", { name: "Record 3 nights to see trends" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    fireEvent.click(screen.getByRole("button", { name: "Show 30 days" }));
    expect(t.setRange).toHaveBeenCalledWith("30");
  });

  it("month view: calendar links and month stepper", () => {
    const t = hook({ range: "month" });
    expect(screen.getByRole("link", { name: /^Sat 12 Dec: / })).toHaveAttribute(
      "href",
      "/sleep/night?id=2026-12-12",
    );
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(t.shiftMonth).toHaveBeenCalledWith(-1);
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
  });

  it("loading and error", () => {
    const t = hook({}, { status: "error", view: null });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(t.retry).toHaveBeenCalled();
    hook({}, { status: "loading", view: null });
    expect(screen.getByLabelText("Loading trends")).toBeInTheDocument();
  });
});
