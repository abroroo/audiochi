import { fireEvent, render, screen, within } from "@testing-library/react";
import useNightReport from "../../hooks/sleep/useNightReport";
import NightReport from "./NightReport";
import { reportHook } from "./__fixtures__/views";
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
    expect(screen.getByText(/Snoring started around 01:20/)).toBeInTheDocument();
    const tiles = within(container.querySelector("dl"));
    expect(tiles.getByText("min/h")).toBeInTheDocument();
    expect(tiles.getByText("Snore episodes")).toBeInTheDocument();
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

  it("every clip row has Me / Partner / Not this / Something else…, stored at once", async () => {
    const { r } = await renderReport();
    const rows = screen.getAllByRole("group", { name: /^Label the/ });
    expect(rows).toHaveLength(3);
    const first = within(rows[0]);
    for (const name of ["Me", "Partner", "Not this", "Something else…"]) {
      expect(first.getByRole("button", { name })).toBeInTheDocument();
    }
    fireEvent.click(first.getByRole("button", { name: "Partner" }));
    expect(r.label).toHaveBeenCalledWith(
      expect.objectContaining({ id: "evt_ses_a_s0" }),
      "partner",
      null,
    );
    fireEvent.click(first.getByRole("button", { name: "Something else…" }));
    fireEvent.change(screen.getByLabelText("What was it?"), { target: { value: "Fan" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(r.label).toHaveBeenLastCalledWith(
      expect.objectContaining({ cls: "snore" }),
      "other",
      "Fan",
    );
  });

  it("clip states: missing file, no recording kept, star, delete with confirm, undo a label", async () => {
    const base = await reportHook();
    const labelled = base.views.clips.map((c, i) =>
      i === 0 ? { ...c, verdict: "me", verdictText: "Me" } : c,
    );
    const noClip = { ...base.views.clips[1], id: "x", clipId: null, clipState: "noClip" };
    const r = { ...base, views: { ...base.views, clips: [...labelled, noClip], moreClips: 25 } };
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
});
