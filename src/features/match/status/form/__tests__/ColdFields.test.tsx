import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { StatusEffect } from "../../../combat/combatMessages";
import { defaultValues } from "../../statusForm";
import ColdFields from "../ColdFields";

const values = defaultValues({ kind: "freezing" });
function saved(mode: "cold" | "warmed", bar: number): StatusEffect {
  return {
    id: "f",
    kind: "freezing",
    appliedAt: "",
    params: {
      intensity: mode === "cold" ? 4 : undefined,
      cold: { mode, bar, step: 5, elapsed: 0, descents: 3, unconsciousRises: 12 },
    },
  };
}

it("computes both countdowns from the live effect even when the draft uses a different rate", () => {
  const props = { values, onChange: vi.fn() };
  const { rerender } = render(<ColdFields {...props} effect={saved("cold", 37)} />);
  expect(screen.getByText("18 minutos")).toBeVisible();
  rerender(<ColdFields {...props} effect={saved("warmed", 27)} />);
  expect(screen.getByText("8 minutos")).toBeVisible();
  rerender(<ColdFields {...props} effect={saved("cold", 0)} />);
  fireEvent.click(screen.getByRole("radio", { name: "Se aquecendo" }));
  expect(props.onChange).not.toHaveBeenCalled();
});

it("opens the cold table above the form and returns without editing", () => {
  const onChange = vi.fn();
  render(<ColdFields values={values} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "Ver tabela" }));
  expect(screen.getByRole("dialog", { name: "Tabela do frio" })).toHaveTextContent("Força de Vontade");
  expect(screen.getByText("Tato prejudicado")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Fechar/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});
