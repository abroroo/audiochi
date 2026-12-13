import { fireEvent, render, screen } from "@testing-library/react";
import useOnboarding from "../../hooks/sleep/useOnboarding";
import Onboarding from "./Onboarding";

jest.mock("../../hooks/sleep/useOnboarding", () => ({ __esModule: true, default: jest.fn() }));

function renderStep(step, extra = {}) {
  const o = {
    ready: true,
    step,
    os: "ios",
    standalone: false,
    missing: [],
    canInstall: false,
    partner: null,
    keepTalk: true,
    busy: false,
    setPartner: jest.fn(),
    roommate: null,
    setRoommate: jest.fn(),
    setKeepTalk: jest.fn(),
    next: jest.fn(),
    back: jest.fn(),
    install: jest.fn(),
    askMic: jest.fn(),
    finish: jest.fn(),
    ...extra,
  };
  useOnboarding.mockReturnValue(o);
  render(<Onboarding />);
  return o;
}

describe("Onboarding", () => {
  it("install: iPhone steps, two ways on (never a trap); Android shows Install", () => {
    const o = renderStep("install", { alreadyInstalled: jest.fn() });
    expect(screen.getByText("Step 1 of 5")).toBeInTheDocument();
    expect(screen.getByText("Choose Add to Home Screen.")).toBeInTheDocument();
    expect(screen.getByText(/Open Sleep from your Home Screen icon/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue in browser" }));
    expect(o.next).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "I've already installed it" }));
    expect(o.alreadyInstalled).toHaveBeenCalled();
    const a = renderStep("install", { os: "android", canInstall: true });
    fireEvent.click(screen.getByRole("button", { name: "Install" }));
    expect(a.install).toHaveBeenCalled();
  });

  it("about: what it does, and the disclaimer without medical terms", () => {
    renderStep("about", { standalone: true });
    expect(screen.getByText("Step 1 of 4")).toBeInTheDocument();
    expect(screen.getByText(/Nothing is uploaded/)).toBeInTheDocument();
    expect(screen.getByText(/not a medical device/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/apnea/i);
  });

  it("consent: an answer is required; yes asks to tell them; talk clips toggle (on)", () => {
    const o = renderStep("consent");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: "Yes" }));
    expect(o.setPartner).toHaveBeenCalledWith(true);
    const yes = renderStep("consent", { partner: true });
    expect(screen.getByText(/Ask them first/)).toBeInTheDocument();
    // their name is optional (D51)
    fireEvent.change(screen.getByLabelText("Their name"), { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(yes.setRoommate).toHaveBeenCalledWith({ name: "Sam", relation: null });
    renderStep("consent", { partner: true, roommate: { name: "Sam", relation: null } });
    expect(screen.getByText(/Added Sam/)).toBeInTheDocument();
    const box = screen.getAllByRole("checkbox", { name: /Keep sleep-talk clips/ })[0];
    expect(box).toBeChecked();
  });

  it("permission: explains, then asks; blocked shows how to re-enable", () => {
    const o = renderStep("permission");
    fireEvent.click(screen.getByRole("button", { name: "Allow microphone" }));
    expect(o.askMic).toHaveBeenCalled();
    renderStep("permissionDenied");
    expect(screen.getByText("Open Settings → Apps → Safari → Microphone.")).toBeInTheDocument();
    renderStep("permissionError");
    expect(screen.getByText("The microphone did not start")).toBeInTheDocument();
  });

  it("placement finishes; unsupported names the missing features", () => {
    const o = renderStep("placement");
    expect(screen.getByRole("img", { name: /nightstand/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(o.finish).toHaveBeenCalled();
    renderStep("unsupported", { missing: ["audioWorklet", "indexedDB"] });
    expect(screen.getByRole("alert")).toHaveTextContent("IndexedDB (storage)");
  });
});
