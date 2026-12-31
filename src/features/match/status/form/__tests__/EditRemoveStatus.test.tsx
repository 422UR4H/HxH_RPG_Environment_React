import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockPointer } from "../../../../../test/mockPointer";
import type { PendingReaction, QueuedAction, StatusEffect } from "../../../combat/combatMessages";
import type { WsError } from "../../../combat/combatErrorMessages";
import type { StatusOwner } from "../../statusVisibility";
import type { CharacterRow } from "../characterRow";
import EditStatusSheet from "../EditStatusSheet";

let restorePointer = () => {};
afterEach(() => restorePointer());
const usePointer = (kind: "mouse" | "touch") => { restorePointer = mockPointer(kind); };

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
const nameOf = (id: string) => rows.find((r) => r.characterId === id)?.name ?? id;
const eff = (over: Partial<StatusEffect> & Pick<StatusEffect, "kind">): StatusEffect => ({
  id: `e-${over.kind}`, params: {}, appliedAt: "", ...over,
});

type Over = {
  effect: StatusEffect;
  statusEffects?: Record<string, StatusEffect[]>;
  lastError?: WsError | null;
  cancelledActions?: Record<string, QueuedAction>;
  knownReactions?: Record<string, PendingReaction>;
  hpRange?: { min: number; max: number };
};
function setup(over: Over) {
  const sendEdit = vi.fn();
  const send = vi.fn();
  const onClose = vi.fn();
  const ui = (o: Over) => (
    <EditStatusSheet
      effect={o.effect} characterId="c1" characterName="Gon" rows={rows}
      statusEffects={o.statusEffects ?? { c1: [o.effect] }} ownerOf={ownerOf} nameOf={nameOf} gridKind="square"
      sendEdit={sendEdit} send={send} lastError={o.lastError ?? null} onClose={onClose}
      cancelledActions={o.cancelledActions ?? {}} knownReactions={o.knownReactions ?? {}} hpRange={o.hpRange}
    />
  );
  const view = render(ui(over));
  return { sendEdit, send, onClose, unmount: view.unmount, rerender: (o: Over) => view.rerender(ui(o)) };
}

beforeEach(() => {
  layout.value = { stacked: false, landscape: false };
});

describe("EditStatusSheet", () => {
  it("resends all Paralisado parameters without changing alias or visibility", async () => {
    const effect = eff({ kind: "paralyzed", params: { domains: ["attack", "dodge"], points: 2 } });
    const { sendEdit } = setup({ effect });
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(sendEdit).toHaveBeenCalledWith({
      statusEffectId: effect.id, params: { domains: ["attack", "dodge"], points: 3 },
    });
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
  });

  it("emptying the intensity resends params without points", async () => {
    const effect = eff({ kind: "paralyzed", params: { domains: ["attack"], points: 1 } });
    const { sendEdit } = setup({ effect });
    await userEvent.click(screen.getByRole("button", { name: "Diminuir" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(sendEdit.mock.calls[0][0].params).toEqual({ domains: ["attack"] });
  });

  it("omits params when only visibility changes", async () => {
    const { sendEdit } = setup({ effect: eff({ kind: "restrained", alias: "Agarrado" }) });
    await userEvent.click(screen.getByRole("radio", { name: /^Só o mestre/ }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    const payload = sendEdit.mock.calls[0][0];
    expect("params" in payload).toBe(false);
    expect(payload).not.toHaveProperty("alias");
  });

  it("marks the rows of the players in playerIds under Escolher and sends their owners", async () => {
    const effect = eff({ kind: "stupefied", visibility: { mode: "players", playerIds: ["u3"] } });
    const { sendEdit } = setup({ effect });
    expect(screen.getByRole("checkbox", { name: "Vê Kurapika" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("checkbox", { name: "Vê Gon" })).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByRole("checkbox", { name: /^Recebe/ })).toBeNull();
    await userEvent.click(screen.getByRole("checkbox", { name: "Vê Gon" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(sendEdit.mock.calls[0][0].visibility).toEqual({ mode: "players", playerIds: ["u3", "u1"] });
  });

  it("blocks Salvar with the reason when nothing is chosen", async () => {
    const effect = eff({ kind: "stupefied", visibility: { mode: "players", playerIds: ["u3"] } });
    const { sendEdit } = setup({ effect });
    await userEvent.click(screen.getByRole("checkbox", { name: "Vê Kurapika" }));
    const save = screen.getByRole("button", { name: "Salvar" });
    expect(save).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(save);
    expect(sendEdit).not.toHaveBeenCalled();
  });

  it("shows the server refusal and closes when the list changes", async () => {
    const effect = eff({ kind: "stupefied" });
    const { onClose, rerender } = setup({ effect });
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    const error: WsError = { code: "x", message: "Recusado.", sentType: "edit_status_effect", at: 1 };
    rerender({ effect, lastError: error });
    expect(screen.getByRole("alert")).toHaveTextContent("Recusado.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes without sending when Salvar is pressed with nothing changed", async () => {
    const effect = eff({ kind: "paralyzed", params: { domains: ["attack"], points: 1 } });
    const { sendEdit, onClose } = setup({ effect });
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(sendEdit).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Salvando…" })).toBeNull();
  });

  it("closes without sending when a change is undone before Salvar (seers order included)", async () => {
    const effect = eff({ kind: "stupefied", visibility: { mode: "players", playerIds: ["u3", "u1"] } });
    const { sendEdit, onClose } = setup({ effect });
    await userEvent.click(screen.getByRole("checkbox", { name: "Vê Kurapika" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Vê Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(sendEdit).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("closes when the edited effect disappears", () => {
    const effect = eff({ kind: "stupefied" });
    const { onClose, rerender } = setup({ effect });
    rerender({ effect, statusEffects: { c1: [] } });
    expect(onClose).toHaveBeenCalled();
  });

  it("removes directly (no dialog) when nothing was cancelled", async () => {
    const effect = eff({ kind: "stupefied" });
    const { send } = setup({ effect });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    expect(send).toHaveBeenCalledWith({ statusEffectId: effect.id });
  });

  it("keeps the points field and the buttons in the scrollable window body", () => {
    setup({ effect: eff({ kind: "stupefied" }) });
    expect(screen.getByRole("button", { name: "Ajuda: Pontos para se recuperar" })).toHaveAccessibleDescription(/Resiliência/);
    const body = screen.getByRole("dialog").lastElementChild;
    expect(body).toContainElement(screen.getByRole("button", { name: "Salvar" }));
    expect(body).toContainElement(screen.getByText("Pontos para se recuperar"));
  });

  it("works as a sheet", () => {
    layout.value = { stacked: true, landscape: false };
    setup({ effect: eff({ kind: "stupefied" }) });
    expect(screen.getByRole("button", { name: "Salvar" })).toBeInTheDocument();
  });
});

describe("RemoveStatusDialog (through the edit)", () => {
  const withActions = eff({ kind: "stupefied", cancelledActionIds: ["a1", "a2"], swappedReactionIds: ["r1"] });

  it("lists the lost actions and sends the right flag on each button", async () => {
    const cancelledActions: Record<string, QueuedAction> = {
      a1: { actionId: "a1", actorId: "c1", bars: [], action: { attack: { weapon: "Sword" }, targetId: ["c2"] } as never },
    };
    const knownReactions: Record<string, PendingReaction> = { r1: { reactionId: "r1", actorId: "c1", kind: "dodge" } };
    const view = setup({ effect: withActions, cancelledActions, knownReactions });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    expect(screen.getByText("Tirar Atônito de Gon?")).toBeInTheDocument();
    expect(screen.getByText(/Quando ficou atônito neste turno, Gon perdeu estas ações:/)).toBeInTheDocument();
    expect(screen.getByText(/Atacar Bandido/)).toBeInTheDocument();
    expect(screen.getByText("Uma ação da fila")).toBeInTheDocument();
    expect(screen.getByText(/Reação:.*Gon/)).toBeInTheDocument();
    // As perdas são itens de lista, não botões.
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /Uma ação da fila/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Tirar e devolver as ações/ }));
    expect(view.send).toHaveBeenLastCalledWith({ statusEffectId: withActions.id, restoreCancelledActions: true });
  });

  it("uses the singular when only one action was lost", async () => {
    const one = eff({ kind: "stupefied", cancelledActionIds: ["a1"] });
    const view = setup({ effect: one });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    expect(screen.getByText(/perdeu esta ação:/)).toBeInTheDocument();
    expect(screen.queryByText(/estas ações/)).not.toBeInTheDocument();
    expect(screen.getByText("Ela volta para a fila, no mesmo lugar.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tirar sem devolver a ação/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Tirar e devolver a ação/ }));
    expect(view.send).toHaveBeenLastCalledWith({ statusEffectId: one.id, restoreCancelledActions: true });
  });

  it("in the sheet the whole dialog scrolls, and the Cancelar sits at the foot after the choices", async () => {
    layout.value = { stacked: false, landscape: true };
    setup({ effect: withActions });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    const sheet = screen.getByRole("dialog", { name: "Tirar status" });
    const cancel = screen.getByRole("button", { name: "Cancelar" });
    const choice = screen.getByRole("button", { name: /Tirar e devolver as ações/ });
    const body = [...sheet.children].find((c) => c.contains(cancel));
    expect(body).toBeDefined();
    expect(body).toContainElement(choice);
    // O rodapé vem depois das escolhas, no fim do corpo.
    expect(choice.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((cancel.parentElement as HTMLElement).parentElement).toBe(choice.parentElement);
  });

  it("sends restoreCancelledActions false on the second button", async () => {
    const view = setup({ effect: withActions });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    expect(screen.getByText("Uma reação")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Tirar sem devolver as ações/ }));
    expect(view.send).toHaveBeenLastCalledWith({ statusEffectId: withActions.id, restoreCancelledActions: false });
  });

  it("does not hold the dialog for restore_refused and closes when the effect leaves", async () => {
    const view = setup({ effect: withActions });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    await userEvent.click(screen.getByRole("button", { name: /Tirar sem devolver/ }));
    const refused: WsError = { code: "restore_refused", message: "Não deu.", sentType: "remove_status_effect", at: 1 };
    view.rerender({ effect: withActions, statusEffects: { c1: [] }, lastError: refused });
    expect(view.onClose).toHaveBeenCalled();
  });

  it("shows a refusal inside the dialog", async () => {
    const view = setup({ effect: withActions });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    await userEvent.click(screen.getByRole("button", { name: /Tirar sem devolver/ }));
    view.rerender({
      effect: withActions, lastError: { code: "nope", message: "Falhou.", sentType: "remove_status_effect", at: 2 },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Falhou.");
  });

  it("Cancelar goes back to the edit", async () => {
    setup({ effect: withActions });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: "Salvar" })).toBeInTheDocument();
  });

  const dead = eff({ kind: "dead" });

  it("Morto: only header + Tirar; sends no hp when empty", async () => {
    const view = setup({ effect: dead, hpRange: { min: -10, max: 30 } });
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    expect(screen.getByText("Tirar Morto de Gon?")).toBeInTheDocument();
    expect(screen.getByText(/Vazio: a vida fica onde está, nunca abaixo de -10\./)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Tirar" }));
    expect(view.send).toHaveBeenCalledWith({ statusEffectId: dead.id });
  });

  it("Morto without a range says 'do mínimo'", async () => {
    setup({ effect: dead });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    expect(screen.getByText("Vazio: a vida fica onde está, nunca abaixo do mínimo.")).toBeInTheDocument();
  });

  it("Morto: sends the typed hp on the desktop, capped at the top of the bar", async () => {
    usePointer("mouse");
    const view = setup({ effect: dead, hpRange: { min: -10, max: 30 } });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    const input = screen.getByRole("spinbutton", { name: "Vida ao voltar" });
    expect(input.tagName).toBe("INPUT");
    await userEvent.type(input, "99");
    expect(input).toHaveValue("30");
    await userEvent.clear(input);
    await userEvent.type(input, "5");
    await userEvent.click(screen.getByRole("button", { name: "Tirar" }));
    expect(view.send).toHaveBeenCalledWith({ statusEffectId: dead.id, hp: 5 });
  });

  it("Morto: on touch the bar is dragged (no text field), empty until moved, never leaves the range", async () => {
    const view = setup({ effect: dead, hpRange: { min: -10, max: 30 } });
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    const strip = screen.getByRole("spinbutton", { name: "Vida ao voltar" });
    expect(strip.tagName).not.toBe("INPUT");
    expect(strip).not.toHaveAttribute("aria-valuenow");
    await userEvent.click(screen.getByRole("button", { name: "Aumentar" }));
    expect(strip).toHaveAttribute("aria-valuenow", "1"); // de vazio, o primeiro passo é 1, não o mínimo (-10)
    const touch = { pointerId: 1, pointerType: "touch", button: 0 };
    fireEvent.pointerDown(strip, { ...touch, clientX: 800 });
    fireEvent.pointerMove(strip, { ...touch, clientX: 0 });
    expect(strip).toHaveAttribute("aria-valuenow", "30");
    fireEvent.pointerUp(strip, { ...touch, clientX: 0 });
    await userEvent.click(screen.getByRole("button", { name: "Tirar" }));
    expect(view.send).toHaveBeenCalledWith({ statusEffectId: dead.id, hp: 30 });
  });
});

describe("live status updates", () => {
  it("retains the live points and ignores a tick while waiting for an alias edit", () => {
    const effect = eff({ kind: "stunned", alias: "A", params: { points: 30 } });
    const view = setup({ effect });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Novo" } });
    const after = { ...effect, params: { points: 17 } };
    view.rerender({ effect, statusEffects: { c1: [after] } });
    expect(screen.getByRole("spinbutton")).toHaveAttribute("aria-valuenow", "17");
    fireEvent.click(screen.getByText("Salvar"));
    expect(view.sendEdit.mock.calls[0][0]).not.toHaveProperty("params");
    view.rerender({ effect, statusEffects: { c1: [{ ...after, params: { points: 9 } }] } });
    expect(view.onClose).not.toHaveBeenCalled();
    view.rerender({ effect, lastError: { code: "invalid_payload", sentType: "edit_status_effect", message: "Recusado.", at: 1 } });
    expect(screen.getByRole("alert")).toHaveTextContent("Recusado.");
  });

  it("shows all ten existing dice and saves the same value when display mode changes", () => {
    const effect = eff({ kind: "restrained", params: { by: "thing", difficultyDisplayMode: "hidden",
      difficulty: { value: 57, dice: Array(10).fill(10), rolled: [7, 3, 5, 6, 9, 4, 8, 1, 5, 9] } } });
    const view = setup({ effect });
    expect(screen.getAllByRole("button", { name: /Tirar o D10/ })).toHaveLength(10);
    fireEvent.click(screen.getAllByRole("radio", { name: "Todos" })[0]);
    fireEvent.click(screen.getByText("Salvar"));
    expect(view.sendEdit.mock.calls[0][0].params).toEqual({ by: "thing", difficulty: { value: 57 }, difficultyDisplayMode: "explicit" });
  });

  it("zero intensity removes by editing, never by direct removal", () => {
    const effect = eff({ kind: "bleeding", params: { intensity: 1, reserve: 7 } });
    const view = setup({ effect });
    fireEvent.click(screen.getByLabelText("Diminuir"));
    fireEvent.click(screen.getByText("Salvar"));
    expect(view.sendEdit).toHaveBeenCalledWith({ statusEffectId: effect.id, params: { intensity: 0 } });
    expect(view.send).not.toHaveBeenCalled();
  });

  it.each([false, true])("warns before removing effects caused by cold (lost action %s)", (lost) => {
    const effect = eff({ kind: "freezing", params: { intensity: 1, cold: { mode: "cold", step: 1, bar: 7 } },
      cancelledActionIds: lost ? ["a1"] : [] });
    const view = setup({ effect });
    fireEvent.click(screen.getByText("Tirar status"));
    expect(screen.getByText(/O que veio do frio sai junto/)).toBeVisible();
    expect(view.send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: lost ? /Tirar e devolver a ação/ : "Tirar" }));
    expect(view.send.mock.calls[0][0]).toEqual({ statusEffectId: effect.id, ...(lost && { restoreCancelledActions: true }) });
  });

  it("explains the current release suggestion until the holder changes", () => {
    setup({ effect: eff({ kind: "restrained", params: { by: "character", holderId: "c2" }, releaseSuggested: ["prone"] }) });
    expect(screen.getByRole("note")).toHaveTextContent("Bandido está caído. Para soltar Gon, tire o status.");
    fireEvent.click(screen.getByRole("button", { name: /Quem segura/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Kurapika/ }));
    expect(screen.queryByRole("note")).toBeNull();
  });
});
