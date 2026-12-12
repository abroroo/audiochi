import { fireEvent, render, screen } from "@testing-library/react";
import useHome from "../../hooks/sleep/useHome";
import SleepHome from "./SleepHome";
import { view } from "./__fixtures__/views";

jest.mock("../../hooks/sleep/useHome", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("./NightScreen", () => ({ __esModule: true, default: () => <div>night screen</div> }));

const st = (name, extra = {}) => ({ name, since: 0, warnings: [], failure: null, ...extra });
const done = { status: "done", offer: null };

function renderHome(launch, state, extra = {}) {
  const vm = view.homeView({ launch, st: state, tz: "Europe/Berlin" });
  const h = {
    vm,
    layout: view.homeLayout(vm, extra.nights ?? []),
    records: null,
    banners: [],
    onAction: jest.fn(),
    nights: [],
    tags: [{ id: "tag_alcohol", name: "Alcohol" }],
    picked: [],
    toggleTag: jest.fn(),
    check: jest.fn(),
    start: jest.fn(),
    cancel: jest.fn(),
    continueNight: jest.fn(),
    showOfferReport: jest.fn(),
    dismissOffer: jest.fn(),
    reload: jest.fn(),
    openWrapped: jest.fn(),
    ...extra,
  };
  useHome.mockReturnValue(h);
  render(<SleepHome />);
  return h;
}

describe("SleepHome", () => {
  it("idle: Start night runs the checks; empty history and the disclaimer show", () => {
    const h = renderHome(done, st("idle"));
    fireEvent.click(screen.getByRole("button", { name: "Start night" }));
    expect(h.check).toHaveBeenCalled();
    expect(screen.getByText(/No nights yet/)).toBeInTheDocument();
    expect(screen.getByText(/not a medical device/)).toBeInTheDocument();
  });

  it("loading and checking states", () => {
    renderHome({ status: "pending" }, st("idle"));
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
    renderHome(done, st("checking"));
    expect(screen.getByText("Checking the phone…")).toBeInTheDocument();
    expect(screen.getAllByText(/: checking/)).toHaveLength(5);
  });

  it("ready with warnings: each fix shown, tags toggle, Start recording starts", () => {
    const h = renderHome(done, st("ready", { warnings: [{ code: "notCharging" }] }));
    expect(screen.getByText(/Plug in the phone for the night/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Alcohol" }));
    expect(h.toggleTag).toHaveBeenCalledWith("tag_alcohol");
    fireEvent.click(screen.getByRole("button", { name: "Start recording" }));
    expect(h.start).toHaveBeenCalled();
  });

  it("failed, other tab and resume offer", () => {
    const h = renderHome(done, st("failed", { failure: "permissionDenied" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Microphone is blocked");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(h.check).toHaveBeenCalled();
    renderHome(done, st("ready", { warnings: [{ code: "otherTab" }] }));
    expect(screen.getAllByText(/another tab or window/).length).toBeGreaterThan(0);
    const offer = {
      sessionId: "s",
      stoppedAt: Date.UTC(2026, 11, 11, 2, 12),
      nightOf: "2026-12-10",
    };
    const r = renderHome({ status: "done", offer }, st("idle"));
    expect(
      screen.getByText("Recording stopped at 03:12. Continue last night?"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(r.continueNight).toHaveBeenCalled();
  });

  it("shows banners and the recent nights", () => {
    const banners = view.banners({ historyCleared: true, updatePending: true, codes: [] });
    const nights = view.nightCards([
      {
        nightOf: "2026-12-10",
        start: 0,
        end: 8 * 3600000,
        summary: {
          snoreMinutesPerHour: 2.14,
          coveragePct: 97,
          snoreEpisodes: 3,
          coughCount: 1,
          quality: "good",
        },
      },
    ]);
    const h = renderHome(done, st("idle"), { banners, nights });
    expect(screen.getByText("Your history was cleared by the browser")).toBeInTheDocument();
    expect(screen.getByText("Update ready: applies after this night")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(h.onAction).toHaveBeenCalledWith(expect.objectContaining({ id: "historyCleared" }));
    expect(screen.getByRole("link", { name: /Thu 10 Dec/ })).toHaveAttribute(
      "href",
      "/sleep/night?id=2026-12-10",
    );
    expect(screen.getByText("2.1 min/h snoring")).toBeInTheDocument();
    expect(screen.queryByText(/This week/)).toBeNull(); // no labels, no scoreboard
  });

  it("weekly scoreboard under last night when labels exist", () => {
    const nights = view.nightCards([{ nightOf: "2026-12-10", start: 0, end: 1, summary: {} }]);
    const l = (verdict) => ({ cls: "snore", verdict });
    const score = view.scoreboardView([l("me"), l("partner"), l("partner")]);
    renderHome(done, st("idle"), { nights, score });
    expect(screen.getByText("This week: You 1 · Partner 2")).toBeInTheDocument();
    expect(screen.getByText("Partner leads")).toBeInTheDocument();
  });

  it("hands over to the night screen while a night runs", () => {
    renderHome(done, st("recording"));
    expect(screen.getByText("night screen")).toBeInTheDocument();
  });

  it("returning user: records first, bars open nights, sticky Start tonight runs the checks", () => {
    const recent = ["2026-12-10", "2026-12-08"].map((nightOf, i) => ({
      nightOf,
      start: 0,
      end: 8 * 3600000,
      summary: { snoreMinutesPerHour: 6 - i * 4, snoreEpisodes: 3, coughCount: 1, coveragePct: 97 },
    }));
    const nights = view.nightCards(recent);
    const records = {
      hero: view.heroView(recent[0], { empty: false, line: "You 1 · Partner 2 · 3 not sure yet" }),
      strip: view.nightStrip(recent, { endNightOf: "2026-12-10" }),
    };
    const score = { text: "This week: You 1 · Partner 2", quip: "Partner leads" };
    const h = renderHome(done, st("idle"), { nights, records, score });
    expect(screen.queryByRole("button", { name: "Start night" })).toBeNull();
    expect(screen.getByRole("link", { name: /Thu 10 Dec.*6.0.*You 1 · Partner 2/ })).toHaveAttribute(
      "href",
      "/sleep/night?id=2026-12-10",
    );
    expect(screen.getByRole("link", { name: "Tue 8 Dec: 2.0 min/h" })).toHaveAttribute(
      "href",
      "/sleep/night?id=2026-12-08",
    );
    expect(screen.getByRole("img", { name: "Wed 9 Dec: no recording" })).toBeInTheDocument();
    expect(screen.getByText("2 of 7 nights recorded")).toBeInTheDocument();
    expect(screen.getByText("Partner leads")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all nights" })).toHaveAttribute(
      "href",
      "/sleep/nights",
    );
    window.scrollTo = jest.fn();
    fireEvent.click(screen.getByRole("button", { name: "Start tonight" }));
    expect(h.check).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Your night, wrapped ▶" }));
    expect(h.openWrapped).toHaveBeenCalledWith("night", undefined);
    expect(screen.queryByRole("button", { name: "Your week, wrapped ▶" })).toBeNull();
  });

  it("returning user starting: only checks that need attention, no sticky bar", () => {
    const recent = [{ nightOf: "2026-12-10", start: 0, end: 1, summary: {} }];
    const records = {
      hero: view.heroView(recent[0], null),
      strip: view.nightStrip(recent, { endNightOf: "2026-12-10" }),
    };
    const ready = st("ready", { warnings: [{ code: "notCharging" }] });
    renderHome(done, ready, { nights: view.nightCards(recent), records });
    const checks = screen.getByRole("list", { name: "Checks" });
    expect(checks.querySelectorAll("li")).toHaveLength(1);
    expect(checks).toHaveTextContent("Charging");
    expect(screen.queryByRole("button", { name: "Start tonight" })).toBeNull();
    expect(screen.getByRole("button", { name: "Start recording" })).toBeInTheDocument();
  });
});

