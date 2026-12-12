import { act, fireEvent, render, screen, within } from "@testing-library/react";
import Landing from "./Landing";
import { demoNight } from "./demoNight";

jest.mock("next/link", () => {
  const Link = ({ children, href, ...rest }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  return Link;
});

// jsdom has no WebGL: the renderer reports that (null), so the demo falls back to the heatmap.
const createLandscapeView = jest.fn(() => null);
jest.mock("../../sleep/platform/landscape.web", () => ({
  createLandscapeView: (...a) => createLandscapeView(...a),
}));
const drawHeatmap = jest.fn();
jest.mock("../../sleep/platform/heatmap.web", () => ({ drawHeatmap: (...a) => drawHeatmap(...a) }));

async function renderLanding() {
  await act(async () => {
    render(<Landing />);
  });
}

describe("Landing", () => {
  it("pitches the sleep logger with two ways in", async () => {
    await renderLanding();
    expect(screen.getByRole("heading", { level: 1, name: "See and hear your night." })).toBeInTheDocument();
    expect(screen.getByText(/Snoring, coughs and sleep talk, logged on your phone/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start tonight" })).toHaveAttribute("href", "/sleep");
    expect(screen.getByRole("link", { name: "Open the sound lab" })).toHaveAttribute("href", "/lab");
    const nav = screen.getByRole("navigation", { name: "Site" });
    expect(within(nav).getByRole("link", { name: "Sleep" })).toHaveAttribute("href", "/sleep");
    expect(within(nav).getByRole("link", { name: "Lab" })).toHaveAttribute("href", "/lab");
  });

  it("runs the demo night through the report's landscape renderer, with a working scrubber", async () => {
    await renderLanding();
    expect(createLandscapeView).toHaveBeenCalled();
    const grid = createLandscapeView.mock.calls[0][1];
    expect(grid.rows.length).toBeGreaterThan(400);
    expect(screen.getByRole("img", { name: /Night heatmap/ })).toBeInTheDocument();
    expect(drawHeatmap).toHaveBeenCalled();
    // opens on the loudest snoring so the readout has something to say
    expect(screen.getByText(/Snore · very loud$/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider", { name: "Time of night" }), { target: { value: "0" } });
    expect(screen.getByText("11:12 pm · quiet")).toBeInTheDocument();
  });

  it("shows the real features, how it works, privacy, install help and the wellness note", async () => {
    await renderLanding();
    for (const name of ["Your night, wrapped", "Who snored?", "Caught you", "Trends"]) {
      expect(screen.getByRole("heading", { level: 3, name })).toBeInTheDocument();
    }
    expect(screen.getByRole("heading", { name: /^Who snored Mostly you/ })).toBeInTheDocument(); // the report block
    expect(screen.getByRole("link", { name: /Open trends/ })).toHaveAttribute("href", "/sleep/trends");
    for (const img of screen.getAllByRole("img").filter((i) => i.tagName === "IMG")) {
      expect(img).toHaveAttribute("width");
      expect(img).toHaveAttribute("height");
    }
    expect(screen.getByRole("link", { name: /See the pipeline as a machine/ })).toHaveAttribute(
      "href",
      "/lab?view=bench",
    );
    expect(screen.getByRole("heading", { name: "On the device" })).toBeInTheDocument();
    expect(screen.getByText("Choose Add to Home Screen.")).toBeInTheDocument();
    expect(screen.getByText("Choose Install app or Add to Home screen.")).toBeInTheDocument();
    expect(screen.getByText(/not a medical device/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/apnea|diagnos/i);
  });
});

describe("demoNight", () => {
  it("is the same night every time", () => {
    expect(demoNight()).toEqual(demoNight());
  });
});
