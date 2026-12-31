import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import SkillPicker from "../SkillPicker";
import { subjectLabel } from "../skillSubjects";

it("chooses skills and attributes by wire name with a static physical diagram", () => {
  const pick = vi.fn();
  const { container } = render(<SkillPicker value={{ skill: "Tenacity" }} onPick={pick} />);
  expect(screen.getByRole("button", { name: "Tenacidade", pressed: true })).toBeVisible();
  expect(container.querySelector("[data-motion=off]")).toBeInTheDocument();
  for (const [name, subject] of [
    ["Constituição", { attribute: "Constitution" }],
    ["Resiliência", { attribute: "Resilience" }],
    ["Controle de Aura", { skill: "Coa" }],
    ["Tato", { skill: "Tact", face: "touch" }],
  ] as const) {
    fireEvent.click(screen.getByRole("button", { name }));
    expect(pick).toHaveBeenLastCalledWith(subject);
    expect(subjectLabel(subject)).toBe(name);
  }
  expect(screen.queryByText(/MOP|AOP/)).toBeNull();
});

it("marks a selected attribute, shows sheet values and prevents picking the replaced skill", () => {
  render(
    <SkillPicker
      value={{ attribute: "Resistance" }}
      onPick={vi.fn()}
      original={{ skill: "Vitality" }}
      values={{ Resistance: 5, Vitality: 8 }}
    />,
  );
  expect(screen.getByRole("button", { name: "Resistência", pressed: true })).toHaveTextContent("5");
  expect(screen.getByRole("button", { name: /Vitalidade/ })).toBeDisabled();
});
