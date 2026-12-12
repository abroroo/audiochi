import { act, fireEvent, render, screen } from "@testing-library/react";
import useTagsManager from "../../hooks/sleep/useTagsManager";
import TagsManager from "./TagsManager";
import { view } from "./__fixtures__/views";

jest.mock("../../hooks/sleep/useTagsManager", () => ({ __esModule: true, default: jest.fn() }));

function renderTags(extra = {}) {
  const m = {
    tags: view.tagRows([
      { id: "tag_alcohol", name: "Alcohol", kind: "factor" },
      { id: "tag_nasalStrip", name: "Nasal strip", kind: "remedy" },
      { id: "tag_old", name: "Old habit", archived: true },
    ]),
    status: null,
    max: 24,
    add: jest.fn(async () => true),
    rename: jest.fn(async () => true),
    archive: jest.fn(async () => true),
    restore: jest.fn(async () => true),
    ...extra,
  };
  useTagsManager.mockReturnValue(m);
  render(<TagsManager />);
  return m;
}

describe("TagsManager", () => {
  it("adds a tag and clears the field only when it worked", async () => {
    const m = renderTags();
    const input = screen.getByLabelText("New tag name");
    fireEvent.change(input, { target: { value: "Late screen" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add" })));
    expect(m.add).toHaveBeenCalledWith("Late screen");
    expect(input).toHaveValue("");
    m.add.mockResolvedValueOnce(false);
    fireEvent.change(input, { target: { value: "Alcohol" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add" })));
    expect(input).toHaveValue("Alcohol");
  });

  it("renames in place, archives and restores", async () => {
    const m = renderTags({ status: { text: "Renamed.", tone: "ok" } });
    fireEvent.click(screen.getByRole("button", { name: "Rename Alcohol" }));
    const box = screen.getByLabelText("New name for Alcohol");
    fireEvent.change(box, { target: { value: "Wine" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(m.rename).toHaveBeenCalledWith("tag_alcohol", "Wine");
    expect(screen.queryByLabelText("New name for Alcohol")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Archive Nasal strip" }));
    expect(m.archive).toHaveBeenCalledWith("tag_nasalStrip");
    fireEvent.click(screen.getByRole("button", { name: "Archived (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(m.restore).toHaveBeenCalledWith("tag_old");
    expect(screen.getByRole("status")).toHaveTextContent("Renamed.");
    expect(screen.getByText("remedy")).toBeInTheDocument();
  });

  it("shows a skeleton while loading", () => {
    renderTags({ tags: null });
    expect(screen.getByLabelText("Loading tags")).toBeInTheDocument();
  });
});
