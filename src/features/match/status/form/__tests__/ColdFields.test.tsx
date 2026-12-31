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

it("summarizes the cold starting point after folding in portrait", () => {
  const original = window.matchMedia;
  const media = vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    ...original(query), matches: query.includes("portrait"),
  }));
  try {
    const onChange = vi.fn();
    const { rerender } = render(<ColdFields values={values} onChange={onChange} />);
    const fold = screen.getByRole("button", { name: /Ponto de partida/ });
    expect(fold).toHaveTextContent("do zero");
    fireEvent.click(fold);
    rerender(<ColdFields values={{ ...values, coldBar: 20, coldStep: 5 }} onChange={onChange} />);
    fireEvent.click(fold);
    expect(fold).toHaveTextContent("barra em 20, já causou tudo, até Inconsciente");
    expect(fold).not.toHaveTextContent("do zero");
    rerender(<ColdFields values={{ ...values, coldStep: 1 }} onChange={onChange} />);
    expect(fold).toHaveTextContent("barra em 0, já causou Lento e Tato prejudicado");
  } finally {
    media.mockRestore();
  }
});

it("keeps the selected heating rate when the same situation is pressed", () => {
  const change = vi.fn();
  render(<ColdFields values={{ ...values, coldMode: "treated", coldBar: 4 }} onChange={change} />);
  fireEvent.click(screen.getByRole("radio", { name: "Se aquecendo" }));
  expect(change).not.toHaveBeenCalled();
});
