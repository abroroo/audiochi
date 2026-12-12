import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import useWrapped from "../../hooks/sleep/useWrapped";
import WrappedStory from "./WrappedStory";
import { slide } from "../../sleep/view/wrappedParts";
import { slideLayout } from "../../sleep/view/wrappedLayout";

jest.mock("../../hooks/sleep/useWrapped", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("night=2026-12-10") }));

const slides = [
  slide(0, { id: "intro", eyebrow: "Your night, wrapped", big: "Thu 10 Dec", lines: ["Listened 7 h"] }),
  slide(1, {
    id: "loudest",
    eyebrow: "The loudest moment",
    big: "1:20 am",
    clip: { clipId: "c", cls: "snore", verdict: "partner", durationSec: 5 },
  }),
  slide(2, { id: "outro", eyebrow: "Thu 10 Dec", big: "7.0", unit: "min/h snoring" }),
];

function ready() {
  const api = {
    clip: jest.fn(async () => null),
    audible: () => true,
    unlock: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
    prepare: jest.fn(() => null),
    make: jest.fn(async () => ({ kind: "image", files: [], title: "t", text: "x" })),
    send: jest.fn(async () => "downloaded"),
  };
  const w = {
    status: "ready",
    kind: "night",
    story: { slides, share: { title: "t", text: "x", fileBase: "f" } },
    layouts: slides.map((s) => slideLayout(s)),
    api,
    draw: jest.fn(),
    close: jest.fn(),
  };
  useWrapped.mockReturnValue(w);
  render(<WrappedStory />);
  return w;
}

describe("WrappedStory", () => {
  it("plays the story: slide text for screen readers, next by tap, close", () => {
    const w = ready();
    expect(screen.getByText(/Slide 1 of 3\. Your night, wrapped\. Thu 10 Dec/)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText(/Slide 2 of 3\. The loudest moment/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(w.close).toHaveBeenCalled();
  });

  it("Share my wrapped asks for their OK first, then makes the video", async () => {
    const w = ready();
    fireEvent.click(screen.getByRole("button", { name: "Share my wrapped" }));
    expect(screen.getByText("Share with their OK 🙂")).toBeInTheDocument();
    expect(w.api.make).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Leave clips out" }));
    fireEvent.click(await screen.findByRole("button", { name: "Share picture" }));
    expect(w.api.send).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText("Saved to your downloads.")).toBeInTheDocument());
  });

  it("missing and loading states", () => {
    useWrapped.mockReturnValue({ status: "missing" });
    const { unmount } = render(<WrappedStory />);
    expect(screen.getByText("Nothing to wrap up here yet.")).toBeInTheDocument();
    unmount();
    useWrapped.mockReturnValue({ status: "loading" });
    render(<WrappedStory />);
    expect(screen.getByLabelText("Loading your story")).toBeInTheDocument();
  });
});
