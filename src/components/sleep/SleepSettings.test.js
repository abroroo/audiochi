import { act, fireEvent, render, screen } from "@testing-library/react";
import useSettings from "../../hooks/sleep/useSettings";
import SleepSettings from "./SleepSettings";
import { view } from "./__fixtures__/views";

jest.mock("../../hooks/sleep/useSettings", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../../hooks/sleep/useTagsManager", () => ({
  __esModule: true,
  default: () => ({ tags: { active: [], archived: [] }, status: null, max: 24 }),
}));
jest.mock("../../hooks/sleep/usePeopleManager", () => ({
  __esModule: true,
  default: () => ({ people: [], status: null, removing: null }),
}));

function renderSettings(extra = {}) {
  const s = {
    banners: [],
    onAction: jest.fn(),
    prefs: { clipDays: 30, keepTalk: true },
    storage: view.storageRows({
      usageMb: 12.3,
      quotaMb: 2048,
      persisted: false,
      clipCount: 4,
      clipMb: 1.2,
      nights: 3,
    }),
    status: {},
    recording: false,
    retentionOptions: view.retentionOptions(30),
    setClipDays: jest.fn(),
    setKeepTalk: jest.fn(),
    exportData: jest.fn(),
    importData: jest.fn(),
    deleteAll: jest.fn(async () => {}),
    ...extra,
  };
  useSettings.mockReturnValue(s);
  render(<SleepSettings />);
  return s;
}

describe("SleepSettings", () => {
  it("clip retention and talk clips (on by default)", () => {
    const s = renderSettings();
    fireEvent.change(screen.getByRole("combobox", { name: "Keep clips for" }), {
      target: { value: "14" },
    });
    expect(s.setClipDays).toHaveBeenCalledWith("14");
    const talk = screen.getByRole("checkbox", { name: /Keep sleep-talk clips/ });
    expect(talk).toBeChecked();
    fireEvent.click(talk);
    expect(s.setKeepTalk).toHaveBeenCalledWith(false);
  });

  it("storage usage and persistence, export and import", () => {
    const s = renderSettings({
      status: { import: { text: "Imported 2 nights (900 records).", tone: "ok" } },
    });
    expect(screen.getByText("12.3 MB of 2.0 GB")).toBeInTheDocument();
    expect(screen.getByText(/may clear it/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Export JSON" }));
    expect(s.exportData).toHaveBeenCalledWith("json");
    fireEvent.click(screen.getByRole("button", { name: "Export ZIP with clips" }));
    expect(s.exportData).toHaveBeenCalledWith("zip");
    const file = new File(["{}"], "a.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Import file"), { target: { files: [file] } });
    expect(s.importData).toHaveBeenCalledWith(file);
    expect(screen.getByText("Imported 2 nights (900 records).")).toBeInTheDocument();
  });

  it("delete all needs the typed word and no night running", async () => {
    const s = renderSettings();
    const btn = screen.getByRole("button", { name: "Delete everything" });
    expect(btn).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/to confirm/), { target: { value: "delete" } });
    await act(async () => fireEvent.click(btn));
    expect(s.deleteAll).toHaveBeenCalled();
    expect(screen.getByLabelText(/to confirm/)).toHaveValue("");
    renderSettings({ recording: true });
    expect(screen.getByText(/Stop tonight's recording first/)).toBeInTheDocument();
  });

  it("loading and error lines", () => {
    renderSettings({
      prefs: null,
      storage: null,
      status: { load: { text: "Could not read settings: x", tone: "bad" } },
    });
    expect(screen.getByLabelText("Loading settings")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not read settings");
  });
});
