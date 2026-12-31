import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Participant } from "../../../../../types/match";
import type { WsError } from "../../../combat/combatErrorMessages";
import type { StatusEffect } from "../../../combat/combatMessages";
import MasterStatusEditor from "../MasterStatusEditor";

vi.mock("../../../combat/useMatchLayout", () => ({ useMatchLayout: () => ({ stacked: false, landscape: false }) }));

const participants = [
  { characterSheet: { uuid: "c1", nickName: "Gon", playerUuid: "p1" } },
] as unknown as Participant[];
const eff = (over: Partial<StatusEffect> & Pick<StatusEffect, "kind">): StatusEffect => ({
  id: `e-${over.kind}`, params: {}, appliedAt: "", ...over,
});
const hidden = eff({ kind: "hidden" });
const hiddenWithActions = eff({ kind: "hidden", cancelledActionIds: ["a1"] });

function setup(effect: StatusEffect, extra: Partial<ComponentProps<typeof MasterStatusEditor>> = {}) {
  type Screen = ComponentProps<typeof MasterStatusEditor>["screen"];
  const calls: string[] = [];
  const onRemoved = vi.fn(() => { calls.push("removed"); });
  const onClose = vi.fn(() => { calls.push("close"); });
  const removeStatusEffect = vi.fn();
  const ui = (
    statusEffects: Record<string, StatusEffect[]>, lastError: WsError | null = null,
    screen: Screen = { mode: "edit", characterId: "c1", effectId: effect.id },
  ) => (
    <MasterStatusEditor
      screen={screen} behind={false}
      onClose={onClose} onRemoved={onRemoved} participants={participants} statusEffects={statusEffects}
      lastError={lastError} cancelledActions={{}} knownReactions={{}}
      ownerOf={() => ({ isNpc: false, ownerUserId: "u1" })} nameOf={() => "Gon"} gridKind="square"
      applyStatusEffect={vi.fn()} editStatusEffect={vi.fn()} removeStatusEffect={removeStatusEffect} {...extra}
    />
  );
  const view = render(ui({ c1: [effect] }));
  return { calls, onRemoved, onClose, removeStatusEffect, rerender: (s: Record<string, StatusEffect[]>, e?: WsError | null, screen?: Screen) => view.rerender(ui(s, e, screen)) };
}

describe("MasterStatusEditor while reconnecting", () => {
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

  it("can retry an unsent application with the same points", () => {
    const applyStatusEffect = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    const view = setup(hidden, { screen: { mode: "apply", characterId: "c1" }, applyStatusEffect });
    click(/^Atordoado/);
    click("Aumentar");
    click("Aplicar em Gon");
    view.rerender({ c1: [hidden] });
    click("Aplicar em Gon");
    expect(applyStatusEffect).toHaveBeenNthCalledWith(2, expect.objectContaining({ params: { points: 1 } }));
    expect(screen.getByRole("button", { name: "Aplicando…" })).toBeDisabled();
    view.rerender({ c1: [hidden, eff({ kind: "stunned", params: { points: 1 } })] });
    expect(view.onClose).toHaveBeenCalledOnce();
  });

  it("can retry an unsent edit with the same intensity", () => {
    const effect = eff({ kind: "burning", params: { intensity: 10 } });
    const editStatusEffect = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    const view = setup(effect, { editStatusEffect });
    click("Aumentar");
    click("Salvar");
    view.rerender({ c1: [effect] });
    click("Salvar");
    expect(editStatusEffect).toHaveBeenNthCalledWith(2, { statusEffectId: effect.id, params: { intensity: 11 } });
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
    view.rerender({ c1: [{ ...effect, params: { intensity: 11 } }] });
    expect(view.onClose).toHaveBeenCalledOnce();
  });

  it("can retry an unsent removal with the same HP", () => {
    const effect = eff({ kind: "dead" });
    const view = setup(effect);
    view.removeStatusEffect.mockReturnValueOnce(false).mockReturnValue(true);
    click("Tirar status");
    click("Aumentar");
    click("Tirar");
    view.rerender({ c1: [effect] });
    click("Tirar");
    expect(view.removeStatusEffect).toHaveBeenNthCalledWith(2, { statusEffectId: effect.id, hp: 1 });
    expect(screen.getByRole("button", { name: "Tirando…" })).toBeDisabled();
    view.rerender({ c1: [] });
    expect(view.onRemoved).toHaveBeenCalledOnce();
  });

  it("does not claim a later disappearance after an unsent direct removal", () => {
    const view = setup(hidden);
    view.removeStatusEffect.mockReturnValue(false);
    click("Tirar status");
    view.rerender({ c1: [] });
    expect(view.onRemoved).not.toHaveBeenCalled();
  });
});

describe("MasterStatusEditor onRemoved", () => {
  it("reports the removed effect once, before onClose, after a direct remove", async () => {
    const view = setup(hidden);
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    expect(view.onRemoved).not.toHaveBeenCalled();
    view.rerender({ c1: [] });
    expect(view.onRemoved).toHaveBeenCalledTimes(1);
    expect(view.onRemoved).toHaveBeenCalledWith(hidden, "c1");
    expect(view.calls[0]).toBe("removed");
    expect(view.calls.slice(1).every((c) => c === "close")).toBe(true);
  });

  it("reports it after the Tirar dialog too", async () => {
    const view = setup(hiddenWithActions);
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    await userEvent.click(screen.getByRole("button", { name: /Tirar sem devolver/ }));
    view.rerender({ c1: [] });
    expect(view.onRemoved).toHaveBeenCalledTimes(1);
    expect(view.onRemoved).toHaveBeenCalledWith(hiddenWithActions, "c1");
    expect(view.calls[0]).toBe("removed");
  });

  it("does not report a refused removal, even if the effect leaves later by another cause", async () => {
    const view = setup(hidden);
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    view.rerender({ c1: [hidden] }, { code: "nope", message: "Falhou.", sentType: "remove_status_effect", at: 1 });
    expect(view.onRemoved).not.toHaveBeenCalled();
    view.rerender({ c1: [] }, { code: "nope", message: "Falhou.", sentType: "remove_status_effect", at: 1 });
    expect(view.onRemoved).not.toHaveBeenCalled();
    expect(view.onClose).toHaveBeenCalled();
  });

  it("does not report an effect that left without a removal sent by this editor", () => {
    const view = setup(hidden);
    view.rerender({ c1: [] });
    expect(view.onRemoved).not.toHaveBeenCalled();
    expect(view.onClose).toHaveBeenCalled();
  });

  it("does not report when the editor is dismissed while the removal is still pending", async () => {
    const view = setup(hidden);
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(view.onRemoved).not.toHaveBeenCalled();
  });

  it("forgets the pending removal when the page switches to another screen", async () => {
    const other = eff({ kind: "stunned" });
    const view = setup(hidden);
    await userEvent.click(screen.getByRole("button", { name: "Tirar status" }));
    // A página troca para a tela de outro efeito antes de o efeito mandado tirar sair.
    view.rerender({ c1: [hidden, other] }, null, { mode: "edit", characterId: "c1", effectId: other.id });
    view.rerender({ c1: [other] }, null, { mode: "edit", characterId: "c1", effectId: other.id });
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(view.onRemoved).not.toHaveBeenCalled();
    expect(view.onClose).toHaveBeenCalled();
  });
});
