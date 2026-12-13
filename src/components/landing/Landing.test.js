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
    for (const l of screen.getAllByRole("link", { name: "Start tonight" })) expect(l).toHaveAttribute("href", "/sleep");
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

  it("shows the hero film: portrait cut on narrow screens, webm then mp4, poster first", async () => {
    await renderLanding();
    const film = screen.getByLabelText(/^audiochi in use:/);
    expect(film.tagName).toBe("VIDEO");
    expect(film).toHaveAttribute("preload", "metadata");
    expect(film.muted).toBe(true);
    expect(film).toHaveAttribute("loop");
    expect(film).toHaveAttribute("playsinline");
    expect(film).not.toHaveAttribute("autoplay"); // started from JS, never under reduced motion
    const srcs = [...film.querySelectorAll("source")].map((s) => [s.getAttribute("src"), s.getAttribute("media")]);
    expect(srcs).toEqual([
      ["/landing/video/hero-vertical.mp4", "(max-width: 639px)"],
      ["/landing/video/hero.webm", null],
      ["/landing/video/hero.mp4", null],
    ]);
    const box = film.parentElement;
    expect(box.className).toMatch(/aspect-\[9\/16\]/);
    expect(box.className).toMatch(/sm:aspect-video/);
    expect(box.querySelector("picture source")).toHaveAttribute("media", "(max-width: 639px)");
    expect(within(box).getByRole("button", { name: /^Play: audiochi in use/ })).toBeInTheDocument();
  });

  it("shows four feature films that load nothing until near the screen", async () => {
    await renderLanding();
    const names = ["Your night as a mountain range", "Your night, wrapped", "Who snored? Caught you.", "Trends that stay honest"];
    for (const name of names) expect(screen.getByRole("heading", { level: 3, name })).toBeInTheDocument();
    const loops = [...document.querySelectorAll("video")].filter((v) => v.getAttribute("preload") === "none");
    expect(loops.map((v) => v.querySelector("source").getAttribute("src"))).toEqual(
      ["landscape", "wrapped", "caught", "trends"].map((n) => `/landing/video/loop-${n}.mp4`),
    );
    for (const v of loops) {
      expect(v.parentElement.className).toMatch(/aspect-\[4\/5\]/);
      expect(v).toHaveAccessibleName();
    }
    expect(screen.getByRole("link", { name: /Open trends/ })).toHaveAttribute("href", "/sleep/trends");
    for (const img of document.querySelectorAll("img")) {
      expect(img).toHaveAttribute("width");
      expect(img).toHaveAttribute("height");
    }
  });

  it("toggles a film with its own button", async () => {
    await renderLanding();
    const film = screen.getByLabelText(/^Your night as a mountain range|^The Night landscape being turned/);
    const play = jest.spyOn(film, "play").mockImplementation(function () {
      fireEvent.playing(this);
      return Promise.resolve();
    });
    jest.spyOn(film, "pause").mockImplementation(function () {
      fireEvent.pause(this);
    });
    fireEvent.click(screen.getByRole("button", { name: /^Play: The Night landscape/ }));
    expect(play).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Pause: The Night landscape/ })).toBeInTheDocument();
  });

  it("keeps how it works, privacy, install help, the wellness note and the credits", async () => {
    await renderLanding();
    expect(screen.getByRole("heading", { level: 2, name: "Turn the demo night" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See the pipeline as a machine/ })).toHaveAttribute(
      "href",
      "/lab?view=bench",
    );
    expect(screen.getByRole("heading", { name: "On the device" })).toBeInTheDocument();
    expect(screen.getByText("Choose Add to Home Screen.")).toBeInTheDocument();
    expect(screen.getByText("Choose Install app or Add to Home screen.")).toBeInTheDocument();
    expect(screen.getByText(/not a medical device/)).toBeInTheDocument();
    expect(screen.getByText(/ESC-50 \(Piczak, CC BY-NC\)/)).toBeInTheDocument();
    const footer = screen.getByRole("navigation", { name: "Footer" });
    expect(within(footer).getByRole("link", { name: /Source/ })).toHaveAttribute("href", "https://github.com/abroroo/audiochi");
    expect(document.body.textContent).not.toMatch(/apnea|diagnos/i);
  });
});

describe("demoNight", () => {
  it("is the same night every time", () => {
    expect(demoNight()).toEqual(demoNight());
  });
});
