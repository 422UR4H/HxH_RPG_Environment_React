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
      characterIds: ["c1"], kind: "restrained", params: {}, visibility: { mode: "players", playerIds: ["u1"] },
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

  it("labels the life and Lento steppers Intensidade, and keeps Penalidade for Sentido", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Sangrando/ }));
    expect(screen.getByText("Intensidade")).toBeInTheDocument();
    expect(screen.queryByText("Vida por rodada")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /^Lento/ }));
    expect(screen.getByText("Intensidade")).toBeInTheDocument();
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
    expect(screen.getByText(/ataque machucado, esquiva inutilizada/)).toBeInTheDocument();
  });

  it("makes the Lesionado adjective agree with feminine and masculine parts", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^Lesionado/ }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Defesa" })).getByRole("radio", { name: "Machucado" }));
    await userEvent.click(within(screen.getByRole("radiogroup", { name: "Movimento" })).getByRole("radio", { name: "Inutilizado" }));
    await userEvent.click(screen.getByRole("button", { name: /Aplicar em/, expanded: false }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Recebe Kurapika" }));
    await userEvent.click(screen.getByRole("button", { name: "Aplicar nos 2 personagens" }));
    expect(screen.getByText(/defesa machucada, movimento inutilizado/)).toBeInTheDocument();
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

  it("standing up, Confira scrolls its summary and footer but keeps the header (and its X) outside", async () => {
    setup();
    const sheet = await openConfirm();
    const apply = screen.getByRole("button", { name: "Aplicar nos 2" });
    const body = [...sheet.children].find((c) => c.contains(apply));
    expect(body).toBeDefined();
    expect(body).toContainElement(screen.getByText("Em quem"));
    expect(body).not.toContainElement(screen.getByRole("button", { name: "Fechar" }));
    expect(body).not.toContainElement(screen.getByText("Confira"));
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
