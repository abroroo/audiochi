import { act, fireEvent, render, screen } from "@testing-library/react";
import usePeopleManager from "../../hooks/sleep/usePeopleManager";
import PeopleManager from "./PeopleManager";
import { view } from "./__fixtures__/views";

jest.mock("../../hooks/sleep/usePeopleManager", () => ({ __esModule: true, default: jest.fn() }));

function renderPeople(extra = {}) {
  const m = {
    people: view.peopleRows([
      { id: "p_partner", name: "Partner", relation: "partner" },
      { id: "p_sam", name: "Sam", relation: null },
    ]),
    status: null,
    removing: null,
    add: jest.fn(async () => true),
    update: jest.fn(async () => true),
    askRemove: jest.fn(),
    cancelRemove: jest.fn(),
    remove: jest.fn(async () => true),
    ...extra,
  };
  usePeopleManager.mockReturnValue(m);
  const utils = render(<PeopleManager />);
  return { m, ...utils };
}

describe("PeopleManager (D51)", () => {
  it("lists people with their relation; just you when empty", () => {
    renderPeople();
    expect(screen.getByRole("heading", { name: "People in the room" })).toBeInTheDocument();
    // a relation that only repeats the name is not shown twice
    expect(screen.queryByText("Partner", { selector: "span > span" })).toBeNull();
    expect(screen.getByText("Sam")).toBeInTheDocument();
    renderPeople({ people: view.peopleRows([{ id: "p_jo", name: "Jo", relation: "sibling" }]) });
    expect(screen.getByText("Sibling", { selector: "span > span" })).toBeInTheDocument();
    renderPeople({ people: [] });
    expect(screen.getByText("Just you so far.")).toBeInTheDocument();
  });

  it("adds someone with an optional relation", async () => {
    const { m } = renderPeople();
    fireEvent.click(screen.getByRole("button", { name: "+ Add someone" }));
    fireEvent.change(screen.getByLabelText("Their name"), { target: { value: "Jo" } });
    fireEvent.click(screen.getByRole("button", { name: "Roommate" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add" })));
    expect(m.add).toHaveBeenCalledWith({ name: "Jo", relation: "roommate" });
    expect(screen.queryByLabelText("Their name")).toBeNull(); // closed after it worked
  });

  it("edits a person, and a second tap on a chip clears the relation", async () => {
    const { m } = renderPeople();
    fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    const input = screen.getByLabelText("Their name");
    expect(input).toHaveValue("Partner");
    fireEvent.change(input, { target: { value: "Alex" } });
    fireEvent.click(screen.getByRole("button", { name: "Partner" })); // unpick
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(m.update).toHaveBeenCalledWith("p_partner", { name: "Alex", relation: null });
  });

  it("asks before removing, saying what happens to their labels", () => {
    const { m } = renderPeople({
      removing: { id: "p_sam", question: view.removeQuestion("Sam", 12) },
    });
    expect(
      screen.getByText("Remove Sam? Their 12 labels go back to unlabelled."),
    ).toBeInTheDocument();
    const removes = screen.getAllByRole("button", { name: "Remove" });
    fireEvent.click(removes[0]);
    expect(m.askRemove).toHaveBeenCalledWith("p_partner");
    fireEvent.click(removes.at(-1));
    expect(m.remove).toHaveBeenCalledWith("p_sam");
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    expect(m.cancelRemove).toHaveBeenCalled();
  });
});
