import { act, fireEvent, render, screen } from "@testing-library/react";
import NightLandscape from "./NightLandscape";
import { createReports } from "../../sleep/services/reports";
import { nightRecords, seededRepos } from "../../sleep/__fixtures__/night";

if (typeof globalThis.structuredClone !== "function") {
  globalThis.structuredClone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
}

async function setup(view) {
  const { repos, config } = await seededRepos([nightRecords()]);
  const night = await createReports({ repos, config }).night("2026-12-10");
  const platform = {
    landscape: jest.fn(async () => ({ createLandscapeView: jest.fn(() => view) })),
    drawHeatmap: jest.fn(),
  };
  const r = { night, platform, clipUrl: jest.fn(async () => null), revokeUrl: jest.fn() };
  await act(async () => {
    render(<NightLandscape r={r} />);
  });
  return { platform };
}

describe("NightLandscape (D38)", () => {
  it("without WebGL: the 2D heatmap, a scrubber, a readout and ▶ on an event with a clip", async () => {
    const { platform } = await setup(null);
    expect(platform.landscape).toHaveBeenCalled();
    expect(screen.getByRole("img", { name: /Night heatmap/ })).toBeInTheDocument();
    expect(platform.drawHeatmap).toHaveBeenCalled();
    const slider = screen.getByRole("slider", { name: "Time of night" });
    fireEvent.change(slider, { target: { value: "140" } }); // 01:20, the first snore
    expect(screen.getByText("1:20 am · Snore · light")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Play 1:20 am/ })).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: "30" } });
    expect(screen.getByText("11:30 pm · quiet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Play/ })).toBeNull();
  });

  it("with WebGL: the 3D view gets the cursor and a reset button", async () => {
    const view = { setCursor: jest.fn(), resetView: jest.fn(), dispose: jest.fn() };
    await setup(view);
    fireEvent.change(screen.getByRole("slider", { name: "Time of night" }), { target: { value: "5" } });
    expect(view.setCursor).toHaveBeenLastCalledWith(5);
    fireEvent.click(screen.getByRole("button", { name: "Reset view" }));
    expect(view.resetView).toHaveBeenCalled();
  });
});
