import { fireEvent, render, screen } from "@testing-library/react";
import useAllNights from "../../hooks/sleep/useAllNights";
import AllNights from "./AllNights";
import { view } from "./__fixtures__/views";

jest.mock("../../hooks/sleep/useAllNights", () => ({ __esModule: true, default: jest.fn() }));

const card = (nightOf) => ({ nightOf, start: 0, end: 7 * 3600000, summary: { coveragePct: 90 } });

describe("AllNights", () => {
  it("lists every night with a link, pages on demand", () => {
    const a = {
      banners: [],
      nights: view.nightCards([card("2026-12-10"), card("2026-12-09")]),
      more: true,
      error: null,
      showMore: jest.fn(),
      retry: jest.fn(),
    };
    useAllNights.mockReturnValue(a);
    render(<AllNights />);
    expect(screen.getByRole("link", { name: /Thu 10 Dec/ })).toHaveAttribute(
      "href",
      "/sleep/night?id=2026-12-10",
    );
    fireEvent.click(screen.getByRole("button", { name: "Show more nights" }));
    expect(a.showMore).toHaveBeenCalled();
  });

  it("loading, empty and error states", () => {
    useAllNights.mockReturnValue({ banners: [], nights: null, more: false, error: null });
    const { unmount } = render(<AllNights />);
    expect(screen.getByLabelText("Loading nights")).toBeInTheDocument();
    unmount();
    const retry = jest.fn();
    useAllNights.mockReturnValue({ banners: [], nights: [], more: false, error: "x", retry });
    render(<AllNights />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });
});
