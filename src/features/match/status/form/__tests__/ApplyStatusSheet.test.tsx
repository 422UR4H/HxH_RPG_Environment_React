import { fireEvent, render, screen, within } from "@testing-library/react";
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
  it("shows only the status list before a choice: no empty pane, no form, button blocked with the reason", () => {
    setup();
    expect(screen.getByRole("group", { name: "Status" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
    // O texto "Escolha um status." existe só como motivo do botão (descrição acessível), não como painel vazio.
    const apply = screen.getByRole("button", { name: "Aplicar" });
    expect(apply).toHaveAttribute("aria-disabled", "true");
    expect(apply).toHaveAccessibleDescription("Escolha um status.");
    expect(screen.queryAllByText("Escolha um status.")).toHaveLength(1);
    expect(screen.queryByText("Quem vê")).toBeNull();
    expect(screen.queryByRole("group", { name: "Aplicar em" })).toBeNull();
  });

  it("brings the form in on the first pick and keeps the list", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    expect(screen.getByText("Quem vê")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Status" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
  });

  it("applies to one character with the exact payload and closes when the list changes", async () => {
    const { send, onClose, rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar em Gon" }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      characterIds: ["c1"], kind: "restrained", params: { by: "thing" }, visibility: { mode: "default" },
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
    expect(screen.getByText("já aplicado")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Recebe Kurapika" })).toBeNull();
    expect(screen.getByRole("button", { name: "Aplicar em Gon" })).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("keeps the Vê eye of a row that became 'já aplicado', toggleable, and sends what the screen shows", async () => {
    const { send, rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("radio", { name: /^Escolher/ }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    expect(screen.getByRole("checkbox", { name: "Vê Kurapika" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2" }));
    rerender({
      lastError: {
        code: "status_effect_exists", message: "Kurapika já está preso.", sentType: "apply_status_effect",
        characterIds: ["c3"], at: 1,
      },
    });
    expect(screen.getByText("já aplicado")).toBeInTheDocument();
    const eye = screen.getByRole("checkbox", { name: "Vê Kurapika" });
    expect(eye).toHaveAttribute("aria-checked", "true");
    await userEvent.click(eye);
    expect(screen.getByRole("checkbox", { name: "Vê Kurapika" })).toHaveAttribute("aria-checked", "false");
    await userEvent.click(screen.getByRole("button", { name: "Aplicar em Gon" }));
    expect(send).toHaveBeenLastCalledWith({
      characterIds: ["c1"], kind: "restrained", params: { by: "thing" }, visibility: { mode: "players", playerIds: ["u1"] },
    });
  });

  it("shows the Vê eye, checked, on the initial recipient once it already has the status", async () => {
    const { rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("radio", { name: /^Escolher/ }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    rerender({ statusEffects: { c1: [effect("restrained")] } });
    expect(within(screen.getByTestId("status-row-c1")).getByText("já aplicado")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Vê Gon" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByRole("checkbox", { name: "Recebe Gon" })).toBeNull();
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

  it("keeps the refusal on screen after the error is dismissed, with the button enabled again", async () => {
    const { rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar em Gon" }));
    rerender({ lastError: { code: "forbidden", message: "Só o mestre pode.", sentType: "apply_status_effect", at: 5 } });
    rerender({ lastError: null });
    expect(screen.getByRole("alert")).toHaveTextContent("Só o mestre pode.");
    expect(screen.getByRole("button", { name: "Aplicar em Gon" })).toBeEnabled();
  });

  it("clears the shown refusal when another status is picked", async () => {
    const { rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar em Gon" }));
    rerender({ lastError: { code: "forbidden", message: "Só o mestre pode.", sentType: "apply_status_effect", at: 5 } });
    await userEvent.click(screen.getByRole("button", { name: /^Atordoado/ }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("distinguishes intensity from disadvantage and penalty", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Sangrando/ }));
    expect(screen.getByText("Intensidade")).toBeInTheDocument();
    expect(screen.queryByText("Vida por rodada")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /^Lento/ }));
    expect(screen.getByText("Desvantagem")).toBeInTheDocument();
    expect(screen.queryByText("Penalidade")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /^Visão/ }));
    expect(screen.getByText("Penalidade")).toBeInTheDocument();
  });

  it("summarizes Lesionado parts in Confira", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Lesionado/ }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Ataque" })).getByRole("radio", { name: "Machucado" }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Esquiva" })).getByRole("radio", { name: "Inutilizado" }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    expect(screen.getByText(/ataque machucado \(1 de desvantagem\), esquiva inutilizada/)).toBeInTheDocument();
  });

  it("makes the Lesionado adjective agree with feminine and masculine parts", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Lesionado/ }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Defesa" })).getByRole("radio", { name: "Machucado" }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Movimento" })).getByRole("radio", { name: "Inutilizado" }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    expect(screen.getByText(/defesa machucada \(1 de desvantagem\), movimento inutilizado/)).toBeInTheDocument();
  });

  it("makes the sense level agree with the sense gender in Confira", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Olfato/ }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    expect(screen.getByText(/prejudicado/)).toBeInTheDocument();
  });

  it("summarizes an annulled feminine sense in Confira", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Visão/ }));
    await userEvent.click(screen.getByRole("radio", { name: "Anulado" }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    expect(screen.getByText(/anulada/)).toBeInTheDocument();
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
    expect(item).toHaveTextContent("já aplicado");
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

  it("opens the list as a bottom sheet with no close button; tapping the scrim closes it after the exit", () => {
    const { onClose } = setup();
    const sheet = screen.getByRole("dialog", { name: "Aplicar status" });
    expect(within(sheet).queryByRole("button", { name: "Fechar" })).toBeNull();
    expect(within(sheet).getByText("Aplicar status")).toBeInTheDocument();
    expect(within(sheet).getByText("· em Gon")).toBeInTheDocument();
    fireEvent.animationEnd(sheet); // fim da subida
    fireEvent.click(screen.getByTestId("status-sheet-scrim"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.animationEnd(sheet); // fim da descida
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when the handle is dragged down, and stays when it is only tapped", () => {
    const { onClose } = setup();
    const sheet = screen.getByRole("dialog", { name: "Aplicar status" });
    const zone = within(sheet).getByText("Aplicar status").closest("[data-drag-zone]") as Element;
    fireEvent.pointerDown(zone, { pointerId: 1, pointerType: "touch", clientY: 100 });
    fireEvent.pointerUp(zone, { pointerId: 1, pointerType: "touch", clientY: 100 });
    fireEvent.animationEnd(sheet);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.pointerDown(zone, { pointerId: 2, pointerType: "touch", clientY: 100 });
    fireEvent.pointerMove(zone, { pointerId: 2, pointerType: "touch", clientY: 300 });
    fireEvent.pointerUp(zone, { pointerId: 2, pointerType: "touch", clientY: 300 });
    fireEvent.animationEnd(sheet);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a short drag snaps back with a transition, and without one under reduced motion", () => {
    setup();
    const sheet = screen.getByRole("dialog", { name: "Aplicar status" });
    const zone = within(sheet).getByText("Aplicar status").closest("[data-drag-zone]") as Element;
    Object.defineProperty(sheet, "offsetHeight", { value: 600 }); // o jsdom não mede: sem altura, qualquer arraste fecharia
    // Relógio controlado: 10 px em 1 ms seria um arremesso (velocidade) e fecharia.
    let now = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => (now += 1000));
    const shortDrag = (id: number) => {
      fireEvent.pointerDown(zone, { pointerId: id, pointerType: "touch", clientY: 100 });
      fireEvent.pointerMove(zone, { pointerId: id, pointerType: "touch", clientY: 110 });
      fireEvent.pointerUp(zone, { pointerId: id, pointerType: "touch", clientY: 110 });
    };
    shortDrag(1);
    expect(sheet.style.transition).toContain("translate");

    const real = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes("prefers-reduced-motion"), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      shortDrag(2);
      expect(sheet.style.transition).toBe("none");
    } finally {
      window.matchMedia = real;
      clock.mockRestore();
    }
  });

  it("Voltar from the form brings the list back", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    expect(screen.queryByRole("group", { name: "Status" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByRole("group", { name: "Status" })).toBeInTheDocument();
  });

  it("on a landscape phone the form scrolls whole: title, fields and Apply share the scroll body", async () => {
    layout.value = { stacked: false, landscape: true };
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    const apply = screen.getByRole("button", { name: "Aplicar em Gon" });
    const title = screen.getByText("Preso", { selector: "b" });
    const sheet = screen.getByRole("dialog", { name: "Aplicar status" });
    const body = [...sheet.children].find((c) => c.contains(apply));
    expect(body).toBeDefined();
    expect(body).toContainElement(title);
    expect(body).not.toContainElement(screen.getByRole("button", { name: "Voltar" }));
    expect(body).not.toContainElement(screen.getByRole("button", { name: "Fechar" }));
  });

  async function openConfirm() {
    await userEvent.click(screen.getByRole("button", { name: /^Preso/ }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    return screen.getByRole("dialog", { name: "Confira" });
  }

  it("standing up, Confira scrolls the title and keeps the close button outside", async () => {
    setup();
    const sheet = await openConfirm();
    const apply = screen.getByRole("button", { name: "Aplicar nos 2" });
    const body = [...sheet.children].find((c) => c.contains(apply));
    expect(body).toBeDefined();
    expect(body).toContainElement(screen.getByText("Em quem"));
    expect(body).not.toContainElement(screen.getByRole("button", { name: "Fechar" }));
    expect(body).toContainElement(screen.getByText("Confira"));
  });

  it("on a landscape phone, Confira scrolls its title too and only the X bar stays outside", async () => {
    layout.value = { stacked: false, landscape: true };
    setup();
    const sheet = await openConfirm();
    const body = [...sheet.children].find((c) => c.contains(screen.getByRole("button", { name: "Aplicar nos 2" })));
    expect(body).toBeDefined();
    expect(body).toContainElement(screen.getByText("Confira"));
    expect(body).not.toContainElement(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
  });

  it("standing up, the list title sits in the drag zone, outside the scroll body", () => {
    setup();
    const sheet = screen.getByRole("dialog", { name: "Aplicar status" });
    const zone = sheet.querySelector("[data-drag-zone]") as HTMLElement;
    expect(within(zone).getByText("Aplicar status")).toBeInTheDocument();
    expect(screen.getAllByText("Aplicar status")).toHaveLength(1);
  });

  it("on a landscape phone the list title scrolls with the list and only the handle is the drag zone", () => {
    layout.value = { stacked: false, landscape: true };
    setup();
    const sheet = screen.getByRole("dialog", { name: "Aplicar status" });
    const zone = sheet.querySelector("[data-drag-zone]") as HTMLElement;
    const title = screen.getByText("Aplicar status");
    expect(screen.getAllByText("Aplicar status")).toHaveLength(1);
    expect(zone).not.toContainElement(title);
    const body = [...sheet.children].find((c) => c.contains(screen.getByRole("group", { name: "Status" })));
    expect(body).toContainElement(title);
  });

  it("uses the sheet on a landscape phone too", () => {
    layout.value = { stacked: false, landscape: true };
    setup();
    expect(screen.queryByText("Escolha um status.")).toBeNull();
    expect(screen.getByRole("button", { name: /^Preso/ })).toBeInTheDocument();
  });
});

describe("status parameters", () => {
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
  const pick = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
  it.each([false, true])("returns to the recovery field with focus (sheet %s)", (stacked) => {
    layout.value = { stacked, landscape: false };
    const { send } = setup();
    click(/^Visão/);
    pick("Com testes");
    click("Teste: Tenacidade");
    const dialog = screen.getByRole("dialog", { name: "Teste para se recuperar" });
    fireEvent.click(within(dialog).getByRole("button", { name: stacked ? "Voltar" : "Fechar" }));
    expect(screen.getByRole("button", { name: "Teste: Tenacidade" })).toHaveFocus();
    click("Teste: Tenacidade");
    fireEvent.click(within(screen.getByRole("dialog", { name: "Teste para se recuperar" })).getByRole("button", { name: "Tato" }));
    expect(screen.getByRole("button", { name: "Teste: Tato" })).toHaveFocus();
    expect(screen.getByRole("radio", { name: "Toque" })).toBeChecked();
    pick("Equilíbrio");
    click("Aplicar em Gon");
    expect(send.mock.calls[0][0].params).toMatchObject({ exit: "recovery", recoveryTest: { skill: "Tact", face: "balance" } });
  });

  it("uses the local result, resets it on a dice change and rolls on the server", () => {
    const { send } = setup();
    click(/^Preso/);
    pick("Dados");
    click("Pôr um D4");
    click("Rolar");
    expect(screen.getByRole("spinbutton", { name: "CD" })).toBeVisible();
    click("Pôr um D6");
    expect(screen.queryByRole("spinbutton", { name: "CD" })).toBeNull();
    click("Rolar e aplicar em Gon");
    expect(send.mock.calls[0][0].params).toEqual({ by: "thing", difficulty: { dice: [4, 6] }, difficultyDisplayMode: "afterRoll" });
  });

  it("sends the adjusted number and disables new dice at eight", () => {
    const { send } = setup();
    click(/^Preso/);
    pick("Dados");
    const add = screen.getByLabelText("Pôr um D4");
    for (let i = 0; i < 8; i++) fireEvent.click(add);
    expect(add).toBeDisabled();
    click("Rolar");
    const value = Number(screen.getByRole("spinbutton", { name: "CD" }).getAttribute("aria-valuenow"));
    expect(value).toBeGreaterThanOrEqual(8);
    click("Aumentar");
    click("Aplicar em Gon");
    expect(send.mock.calls[0][0].params.difficulty).toEqual({ value: value + 1 });
  });

  it("excludes the target and closes the single-choice box on selection", () => {
    const { send } = setup();
    click(/^Preso/);
    pick("Alguém");
    expect(screen.queryByRole("radio", { name: /Gon/ })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /Kurapika/ }));
    expect(screen.getByRole("button", { name: /Quem segura/ })).toHaveAttribute("aria-expanded", "false");
    click("Aplicar em Gon");
    expect(send.mock.calls[0][0].params).toEqual({ by: "character", holderId: "c3" });
  });

  it("omits untouched aliases and visibility on a mixed sum and ignores unrelated ticks", () => {
    const one: StatusEffect = { ...effect("stunned"), alias: "A", params: { points: 20 } };
    const other: StatusEffect = { ...effect("stunned"), alias: "B", visibility: { mode: "owner" } };
    const { send, onClose, rerender } = setup({ statusEffects: { c1: [one], c3: [other] } });
    click(/^Atordoado/);
    expect(screen.getByRole("textbox")).toHaveValue("A");
    click("Aumentar");
    click(/Aplicar em/);
    fireEvent.click(screen.getByLabelText("Recebe Kurapika"));
    expect(screen.getAllByText(/cada um mantém o seu/i)).toHaveLength(2);
    expect(screen.getByText("21")).toBeVisible();
    click("Somar nos 2 personagens");
    click("Somar nos 2");
    expect(send.mock.calls[0][0]).toStrictEqual({ characterIds: ["c1","c3"], kind: "stunned", params: { points: 1 } });
    rerender({ statusEffects: { c1: [{ ...one, params: { points: 8 } }], c3: [other] } });
    expect(onClose).not.toHaveBeenCalled();
    rerender({ statusEffects: { c1: [{ ...one, params: { points: 9 } }], c3: [other] } });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it.each([
    ["bleeding", /^Sangrando/, "O mestre e Kurapika"],
    ["burning", /^Queimando/, "Todos"],
  ] as const)("shows the creation defaults only for the new recipient of %s", (kind, label, audience) => {
    const saved: StatusEffect = {
      ...effect(kind), alias: "Ferida", params: { intensity: 3 }, visibility: { mode: "players", playerIds: [] },
    };
    const { send } = setup({ statusEffects: { c1: [saved] } });
    click(label);
    click(/Aplicar em/);
    fireEvent.click(screen.getByLabelText("Recebe Kurapika"));
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.getAllByText(/cada um mantém o seu/i)).toHaveLength(2);
    click("Aplicar nos 2 personagens");
    expect(screen.getByText(/Kurapika · sem apelido/)).toBeVisible();
    expect(screen.getByText(/Kurapika · .*\(padrão\)/)).toHaveTextContent(audience);
    click("Aplicar nos 2");
    expect(send.mock.calls[0][0]).toStrictEqual({ characterIds: ["c1", "c3"], kind, params: { intensity: 10 } });
  });

  it("confirms the cold starting point with the selected effects by name", () => {
    const { send } = setup();
    click(/^Congelando/);
    click("Aumentar");
    fireEvent.click(screen.getByRole("combobox", { name: "O que o frio já causou" }));
    fireEvent.click(screen.getByRole("option", { name: "Inconsciente" }));
    fireEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    fireEvent.click(screen.getByLabelText("Recebe Kurapika"));
    click("Aplicar nos 2 personagens");
    expect(screen.getByText(/barra em 1, já causou tudo, até Inconsciente/)).toBeVisible();
    click("Aplicar nos 2");
    expect(send.mock.calls[0][0].params.cold).toEqual({ mode: "cold", bar: 1, step: 5 });
  });

  it("opts out of the prone companion only at application time", () => {
    const { send } = setup();
    click(/^Inconsciente/);
    fireEvent.click(screen.getByRole("checkbox", { name: "O Caído vem junto" }));
    click("Aplicar em Gon");
    expect(send.mock.calls[0][0].bringAlong).toEqual({ prone: false });
  });

  it.each(["Todos", "Escolher"])("does not promise redacted cold details when sharing with %s", (audience) => {
    setup();
    click(/^Congelando/);
    expect(screen.getByRole("radio", { name: /^Mestre e alvo/ })).toBeChecked();
    pick(audience);
    expect(screen.getByRole("radio", { name: audience })).toBeChecked();
    expect(screen.queryByText(/Os outros veem só/)).toBeNull();
    if (audience === "Escolher") expect(screen.getByText(/Marcados com/)).toBeVisible();
  });
});

describe("application acknowledgements", () => {
  it("does not accept a different version of the same effect as the requested application", () => {
    const { onClose, rerender } = setup();
    fireEvent.click(screen.getByRole("button", { name: /^Atordoado/ }));
    fireEvent.click(screen.getByLabelText("Aumentar"));
    fireEvent.click(screen.getByText("Aplicar em Gon"));
    rerender({ statusEffects: { c1: [{ ...effect("stunned"), params: { points: 8 } }] } });
    expect(onClose).not.toHaveBeenCalled();
    rerender({ lastError: { message: "Recusado.", code: "invalid_payload", sentType: "apply_status_effect", at: 1 } });
    expect(screen.getByRole("alert")).toHaveTextContent("Recusado.");
  });

  it("closes a no-op sum even after an alias is changed back to its initial value", () => {
    const { onClose, send } = setup({ statusEffects: { c1: [{ ...effect("stunned"), alias: "Zonzo" }] } });
    fireEvent.click(screen.getByRole("button", { name: /^Atordoado/ }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Outro" } });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Zonzo" } });
    fireEvent.click(screen.getByText("Somar em Gon"));
    expect(send).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("clears an existing alias without overwriting a custom audience in a mixed batch", () => {
    const { send } = setup({ statusEffects: { c1: [{ ...effect("bleeding"), alias: "Corte", params: { intensity: 7 }, visibility: { mode: "public" } }] } });
    fireEvent.click(screen.getByRole("button", { name: /^Sangrando/ }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Aplicar em/ }));
    fireEvent.click(screen.getByLabelText("Recebe Kurapika"));
    fireEvent.click(screen.getByText("Aplicar nos 2 personagens"));
    fireEvent.click(screen.getByText("Aplicar nos 2"));
    expect(send.mock.calls[0][0]).toStrictEqual({ characterIds: ["c1", "c3"], kind: "bleeding", params: { intensity: 10 }, alias: "" });
  });
});
