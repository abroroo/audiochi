import { fireEvent, render, screen, within } from "@testing-library/react";
import useNightReport from "../../hooks/sleep/useNightReport";
import NightReport from "./NightReport";
import { reportHook, view, withClips } from "./__fixtures__/views";
import { nightRecords } from "../../sleep/__fixtures__/night";

jest.mock("../../hooks/sleep/useNightReport", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("id=2026-12-10"),
}));

async function renderReport(nights, patch = {}) {
  const r = { ...(await reportHook(nights)), ...patch };
  useNightReport.mockReturnValue(r);
  const utils = render(<NightReport />);
  return { r, ...utils };
}

describe("NightReport", () => {
  it("loading, error and missing states", async () => {
    const { r } = await renderReport(undefined, { status: "loading" });
    expect(useNightReport).toHaveBeenCalledWith("2026-12-10");
    expect(screen.getByLabelText("Loading the report")).toBeInTheDocument();
    await renderReport(undefined, { status: "error", error: "boom" });
    expect(screen.getByRole("alert")).toHaveTextContent("Could not read this night");
    fireEvent.click(screen.getByRole("button", { name: "Export data" }));
    expect(r.exportData).not.toHaveBeenCalled(); // a new hook value per render
    await renderReport(undefined, { status: "missing" });
    expect(screen.getByText("There is no recording for this night.")).toBeInTheDocument();
  });

  it("ready: title, text, our metric tiles, charts, data quality with the gap", async () => {
    const { container } = await renderReport();
    expect(screen.getByRole("heading", { name: "Night of Thu 10 Dec" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Your night, wrapped ▶" })).toBeInTheDocument();
    expect(screen.getByText(/Snoring started around 01:20/)).toBeInTheDocument();
    const tiles = within(screen.getByRole("heading", { name: "Night of Thu 10 Dec" }).closest("section"));
    expect(tiles.getByText("min/h")).toBeInTheDocument();
    expect(tiles.getByText("Snoring rate")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Night timeline" })).toHaveAttribute(
      "aria-describedby",
      "chart-summary",
    );
    expect(screen.getByText("02:00–02:03")).toBeInTheDocument();
    expect(screen.getByText("Microphone busy (call, alarm or another app)")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/apnea/i);
    fireEvent.click(screen.getByRole("button", { name: "Show as table" }));
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("morning summary first: snoring time, longest stretch and loudest with play", async () => {
    const { r } = await renderReport();
    const region = screen.getByRole("region", { name: "Night summary" });
    const sum = within(region);
    expect(region.querySelector("[data-test=snore-time]")).toHaveTextContent("20 m");
    expect(sum.getByText(/in 1 stretch/)).toBeInTheDocument();
    expect(sum.getByText("Longest stretch")).toBeInTheDocument();
    expect(sum.getByText("01:20–01:40")).toBeInTheDocument();
    expect(sum.getByText("Loudest moment")).toBeInTheDocument();
    const play = sum.getAllByRole("button", { name: /^Play the/ });
    // the fixture kept a clip of a light snore only, so the loud one can't be played
    expect(play.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Play the longest stretch at 01:20–01:40",
    ]);
    expect(sum.getByText("Loud snore · no clip kept")).toBeInTheDocument();
    fireEvent.click(play[0]);
    expect(r.clipUrl).toHaveBeenCalled();
    // snore clips sit under their stretch
    expect(screen.getByRole("region", { name: "Snoring 01:20–01:40, 20 m" })).toBeInTheDocument();
  });

  it("empty, short and partial nights say so", async () => {
    await renderReport([nightRecords({ events: false })]);
    expect(screen.getByText("Quiet night: no sounds above the noise floor.")).toBeInTheDocument();
    await renderReport([nightRecords({ hours: 0.1, gapAt: null })]);
    expect(screen.getAllByText("Too short to summarise.").length).toBeGreaterThan(0);
    // the quiet night still shows its timeline; the short one hides charts
    expect(screen.queryAllByRole("img", { name: "Night timeline" })).toHaveLength(1);
    const part = nightRecords();
    part.minutes = part.minutes.slice(0, 250);
    await renderReport([part]);
    expect(screen.getByText(/Listened 4 h 10 m of 8 h 00 m/)).toBeInTheDocument();
  });

  it("every clip row has Me, each person, + Someone, Not this, Something else…", async () => {
    const people = [
      { id: "p_sam", name: "Sam" },
      { id: "p_jo", name: "Jo" },
    ];
    const labelNewPerson = jest.fn(async () => true);
    const { r } = await renderReport(undefined, { people, labelNewPerson });
    const rows = screen.getAllByRole("group", { name: /^Label the/ });
    expect(rows).toHaveLength(3);
    const first = within(rows[0]);
    for (const name of ["Me", "Sam", "Jo", "+ Someone", "Not this", "Something else…"]) {
      expect(first.getByRole("button", { name })).toBeInTheDocument();
    }
    fireEvent.click(first.getByRole("button", { name: "Jo" }));
    expect(r.label).toHaveBeenCalledWith(
      expect.objectContaining({ id: "evt_ses_a_s0" }),
      "partner",
      null,
      "p_jo",
    );
    // add someone new from the clip: name and an optional relation
    fireEvent.click(first.getByRole("button", { name: "+ Someone" }));
    fireEvent.change(screen.getByLabelText("Their name"), { target: { value: " Alex " } });
    fireEvent.click(screen.getByRole("button", { name: "Sibling" }));
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(labelNewPerson).toHaveBeenCalledWith(
      expect.objectContaining({ id: "evt_ses_a_s0" }),
      { name: "Alex", relation: "sibling" },
    );
    fireEvent.click(first.getByRole("button", { name: "Something else…" }));
    fireEvent.change(screen.getByLabelText("What was it?"), { target: { value: "Fan" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(r.label).toHaveBeenLastCalledWith(
      expect.objectContaining({ cls: "snore" }),
      "other",
      "Fan",
      null,
    );
  });

  it("a row labelled with a person shows their name and presses their button", async () => {
    const base = await reportHook();
    const people = [{ id: "p_sam", name: "Sam" }];
    const clips = base.views.clips.map((c, i) =>
      i === 0 ? { ...c, verdict: "partner", personId: "p_sam", verdictText: "Sam" } : c,
    );
    useNightReport.mockReturnValue({ ...base, people, views: withClips(base.views, clips) });
    render(<NightReport />);
    const first = within(screen.getAllByRole("group", { name: /^Label the/ })[0]);
    expect(first.getByRole("button", { name: "Sam" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Labelled: Sam")).toBeInTheDocument();
  });

  it("clip states: missing file, no recording kept, star, delete with confirm, undo a label", async () => {
    const base = await reportHook();
    const labelled = base.views.clips.map((c, i) =>
      i === 0 ? { ...c, verdict: "me", verdictText: "Me" } : c,
    );
    const noClip = { ...base.views.clips[1], id: "x", clipId: null, clipState: "noClip" };
    const views = withClips(base.views, [...labelled, noClip], { moreClips: 25 });
    const r = { ...base, views };
    useNightReport.mockReturnValue(r);
    render(<NightReport />);
    expect(screen.getByText("No recording kept for this event.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show 20 more (25 hidden)" }));
    expect(r.setList).toHaveBeenCalledWith({ limit: 40 });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(r.unlabel).toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "☆ Keep" })[0]);
    expect(r.star).toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Delete recording?" }));
    expect(r.removeClip).toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: /^Play/ })[0]);
    expect(await screen.findByText("Recording was removed.")).toBeInTheDocument();
  });

  it("night tags, notes, filters and delete night", async () => {
    const { r } = await renderReport();
    fireEvent.click(screen.getByRole("button", { name: "Alcohol" }));
    expect(r.toggleTag).toHaveBeenCalledWith("tag_alcohol");
    const notes = screen.getByPlaceholderText("Anything worth remembering");
    fireEvent.change(notes, { target: { value: "late dinner" } });
    fireEvent.blur(notes);
    expect(r.saveNotes).toHaveBeenCalledWith("late dinner");
    fireEvent.click(screen.getByRole("radio", { name: "Cough" }));
    expect(r.setList).toHaveBeenCalledWith({ filter: "cough" });
    fireEvent.click(screen.getByRole("button", { name: "Delete this night" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete this night and its clips?" }));
    expect(r.deleteNight).toHaveBeenCalled();
  });

  it("who snored: friendly empty state, then the split once clips are labelled", async () => {
    await renderReport();
    const who = within(screen.getByRole("region", { name: "Who snored" }));
    expect(who.getByText(/21 snores tonight. Label a few clips/)).toBeInTheDocument();
    const base = await reportHook();
    const night = {
      events: [1, 2, 3].map((n) => ({ id: `e${n}`, cls: "snore", start: 0, end: 60000 })),
      labels: [
        { eventId: "e1", verdict: "me" },
        { eventId: "e2", verdict: "partner" },
      ],
    };
    const views = { ...base.views, who: view.whoView(night) };
    useNightReport.mockReturnValue({ ...base, views });
    const { container } = render(<NightReport />);
    expect(within(container).getByText("You 1 · Partner 1 · 1 not sure yet")).toBeInTheDocument();
    expect(within(container).getByText("Dead heat so far")).toBeInTheDocument();
  });

  it("Share: partner clips need an explicit OK, then tap 2 shares; talk has no Share", async () => {
    const result = { kind: "video", files: [], title: "t", text: "x" };
    const share = {
      prepare: jest.fn(() => null),
      make: jest.fn(async () => result),
      send: jest.fn(async () => "cancelled"),
    };
    const base = await reportHook();
    const clips = base.views.clips.map((c, i) => (i === 0 ? { ...c, verdict: "partner" } : c));
    useNightReport.mockReturnValue({ ...base, share, views: withClips(base.views, clips) });
    render(<NightReport />);
    // fixture clips: snore, cough, talk; the talk clip offers no Share
    expect(screen.getAllByRole("button", { name: "Share" })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: "Share" })[0]);
    const panel = within(screen.getByRole("region", { name: "Share this clip" }));
    expect(panel.getByText("Share with their OK 🙂")).toBeInTheDocument();
    expect(share.make).not.toHaveBeenCalled();
    fireEvent.click(panel.getByRole("button", { name: "They're OK with this" }));
    expect(share.prepare).toHaveBeenCalled();
    const ready = within(screen.getByRole("region", { name: "Share this clip" }));
    expect(ready.getByRole("img", { name: /Caught you. Caught: Partner/ })).toBeInTheDocument();
    fireEvent.click(await ready.findByRole("button", { name: "Share video" }));
    expect(share.send).toHaveBeenCalledWith(result);
    fireEvent.click(ready.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("region", { name: "Share this clip" })).toBeNull();
  });
});
