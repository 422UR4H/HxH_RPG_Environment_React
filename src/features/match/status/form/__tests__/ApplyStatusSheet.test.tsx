import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StatusEffect } from "../../../combat/combatMessages";
import type { WsError } from "../../../combat/combatErrorMessages";
import type { StatusOwner } from "../../statusVisibility";
import type { CharacterRow } from "../characterRow";
import ApplyStatusSheet from "../ApplyStatusSheet";

const layout = vi.hoisted(() => ({ value: { stacked: false, landscape: false } }));
vi.mock("../../../combat/useMatchLayout", () => ({ useMatchLayout: () => layout.value }));

const rows: CharacterRow[] = [
  { characterId: "c1", name: "Gon", className: "Hunter", isNpc: false },
  { characterId: "c2", name: "Bandido", className: "Capanga", isNpc: true },
  { characterId: "c3", name: "Kurapika", className: "Chain", isNpc: false },
];
const owners: Record<string, StatusOwner> = {
  c1: { isNpc: false, ownerUserId: "u1" }, c2: { isNpc: true }, c3: { isNpc: false, ownerUserId: "u3" },
};
const ownerOf = (id: string) => owners[id];
const effect = (kind: StatusEffect["kind"]): StatusEffect => ({ id: `e-${kind}`, kind, params: {}, appliedAt: "" });

type Over = { statusEffects?: Record<string, StatusEffect[]>; lastError?: WsError | null };
function setup(over: Over = {}) {
  const send = vi.fn();
  const onClose = vi.fn();
  const ui = (o: Over) => (
    <ApplyStatusSheet
      rows={rows} statusEffects={o.statusEffects ?? {}} ownerOf={ownerOf} initialRecipientId="c1"
      send={send} lastError={o.lastError ?? null} onClose={onClose}
    />
  );
  const view = render(ui(over));
  return { send, onClose, rerender: (o: Over) => view.rerender(ui(o)) };
}

beforeEach(() => {
  localStorage.clear();
  layout.value = { stacked: false, landscape: false };
});

describe("ApplyStatusSheet (window)", () => {
  it("says to choose a status first and keeps the button blocked", () => {
    setup();
    expect(screen.getAllByText("Escolha um status.").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Aplicar" })).toHaveAttribute("aria-disabled", "true");
  });

  it("applies to one character with the exact payload and closes when the list changes", async () => {
    const { send, onClose, rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar em Gon" }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      characterIds: ["c1"], kind: "restrained", params: {}, visibility: { mode: "default" },
    });
    expect(screen.getByRole("button", { name: "Aplicando…" })).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
    rerender({ statusEffects: { c1: [effect("restrained")] } });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("applies to two characters through Confira", async () => {
    const { send } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Paralisado/ }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByText("Confira")).toBeInTheDocument();
    expect(screen.getByText("Paralisado, antes de aplicar")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2" }));
    expect(send).toHaveBeenCalledWith({
      characterIds: ["c1", "c3"], kind: "paralyzed",
      params: { domains: ["attack", "defense", "movement", "dodge"] }, visibility: { mode: "default" },
    });
  });

  it("goes back from Confira keeping the choices", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    await userEvent.click(screen.getByRole("button", { name: "Voltar e ajustar" }));
    expect(screen.getByRole("button", { name: "Aplicar nos 2 personagens" })).toBeInTheDocument();
  });

  it("on status_effect_exists marks those rows, unmarks them and applies to nobody", async () => {
    const { send, rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2" }));
    expect(send).toHaveBeenCalledTimes(1);
    rerender({
      lastError: {
        code: "status_effect_exists", message: "Kurapika já está preso.", sentType: "apply_status_effect",
        characterIds: ["c3"], at: 1,
      },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Kurapika já está preso.");
    expect(screen.getByText("já tem")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Recebe Kurapika" })).toBeNull();
    expect(screen.getByRole("button", { name: "Aplicar em Gon" })).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("shows a refusal of another code in the error box and lets the master try again", async () => {
    const { send, rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar em Gon" }));
    rerender({ lastError: { code: "forbidden", message: "Só o mestre pode.", sentType: "apply_status_effect", at: 5 } });
    expect(screen.getByRole("alert")).toHaveTextContent("Só o mestre pode.");
    await userEvent.click(screen.getByRole("button", { name: "Aplicar em Gon" }));
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("ignores an error of another message type", async () => {
    const { rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar em Gon" }));
    rerender({ lastError: { code: "forbidden", message: "Outra coisa.", sentType: "end_match", at: 5 } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Aplicando…" })).toBeDisabled();
  });

  it("blocks before sending when a required field is empty and says why", async () => {
    const { send } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Compelido/ }));
    const button = screen.getByRole("button", { name: /Aplicar em Gon/ });
    expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button);
    expect(send).not.toHaveBeenCalled();
    expect((await screen.findAllByText("Escreva a conduta.")).length).toBeGreaterThan(0);
  });

  it("dims a status that every recipient already has", () => {
    setup({ statusEffects: { c1: [effect("restrained")] } });
    const item = screen.getByRole("button", { name: /^Preso/ });
    expect(item).toHaveAttribute("aria-disabled", "true");
    expect(item).toHaveTextContent("já tem");
  });
});

describe("ApplyStatusSheet (sheet)", () => {
  beforeEach(() => { layout.value = { stacked: true, landscape: false }; });

  it("starts at the status list, then the form with Voltar back to the list", async () => {
    const { send } = setup();
    expect(screen.queryByText("Escolha um status.")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    expect(screen.getByRole("button", { name: "Voltar" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByRole("button", { name: /^Preso/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar em Gon" }));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("uses the sheet on a landscape phone too", () => {
    layout.value = { stacked: false, landscape: true };
    setup();
    expect(screen.queryByText("Escolha um status.")).toBeNull();
    expect(screen.getByRole("button", { name: /^Preso/ })).toBeInTheDocument();
  });
});
