import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddNpcPicker, EndMatchButton, HeaderRound, QueueHeader, RoundModeSwitch, TurnControls } from "../MasterControls";
import { npcFixture } from "../../../../test/fixtures/campaign";
import type { RoundMode } from "../combatMessages";

function setup(mode: RoundMode, queueLength: number, orderLength: number, roundTurns?: number) {
  const onOpenNext = vi.fn();
  render(
    <TurnControls
      mode={mode}
      onOpenNext={onOpenNext}
      onCloseTurn={vi.fn()}
      canCloseTurn
      queueLength={queueLength}
      orderLength={orderLength}
      roundTurns={roundTurns}
    />,
  );
  return onOpenNext;
}

describe("TurnControls — Abrir próxima", () => {
  it("Corrida com ordem vazia vira 'Encerrar rodada', habilitado", () => {
    const onOpenNext = setup("Race", 0, 0);
    const btn = screen.getByRole("button", { name: "Encerrar rodada" });
    expect(btn).not.toHaveAttribute("aria-disabled");
    fireEvent.click(btn);
    expect(onOpenNext).toHaveBeenCalledTimes(1);
  });

  it("Corrida sem nenhum turno na rodada: 'Encerrar rodada' travado, e o hover diz por quê", () => {
    const onOpenNext = setup("Race", 0, 0, 0);
    const btn = screen.getByRole("button", { name: "Encerrar rodada" });
    expect(btn).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(btn);
    expect(onOpenNext).not.toHaveBeenCalled();
    fireEvent.pointerEnter(btn, { pointerType: "mouse" });
    expect(screen.getByRole("tooltip", { hidden: true })).toHaveTextContent("Nenhum turno aconteceu nesta rodada ainda");
  });

  it("Corrida com turno na rodada: encerra", () => {
    const onOpenNext = setup("Race", 0, 0, 2);
    fireEvent.click(screen.getByRole("button", { name: "Encerrar rodada" }));
    expect(onOpenNext).toHaveBeenCalledTimes(1);
  });

  it("Livre sem fila: aria-disabled, não envia e o hover explica", () => {
    const onOpenNext = setup("Free", 0, 0);
    const btn = screen.getByRole("button", { name: "Abrir próxima" });
    expect(btn).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(btn);
    expect(onOpenNext).not.toHaveBeenCalled();
    fireEvent.pointerEnter(btn, { pointerType: "mouse" });
    expect(screen.getByRole("tooltip", { hidden: true })).toHaveTextContent("A fila de ações está vazia");
  });

  it("Livre com fila: botão normal", () => {
    const onOpenNext = setup("Free", 2, 0);
    const btn = screen.getByRole("button", { name: "Abrir próxima" });
    expect(btn).not.toHaveAttribute("aria-disabled");
    fireEvent.click(btn);
    expect(onOpenNext).toHaveBeenCalledTimes(1);
    fireEvent.pointerEnter(btn, { pointerType: "mouse" });
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
  });
});

describe("AddNpcPicker", () => {
  const candidates = [
    { id: "n1", sheet: { ...npcFixture, uuid: "n1", nickName: "Goblin" } },
    { id: "n2", sheet: { ...npcFixture, uuid: "n2", nickName: "Orc" } },
  ];

  it("shows only the button until it is opened, then one card per candidate", async () => {
    const user = userEvent.setup();
    render(<AddNpcPicker candidates={candidates} onDragStart={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: "Adicionar à partida" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    // Fechada, os cards nem existem (a campanha grande não paga por eles).
    expect(screen.queryByText("Goblin")).not.toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Goblin").closest("[inert]")).toBeNull();
    expect(screen.getByTestId("character-row-n1")).toHaveTextContent("Goblin");
    expect(screen.getByTestId("character-row-n2")).toHaveTextContent("Orc");
    await user.click(toggle);
    // Fechando, os cards ficam (inertes) até o Collapse terminar.
    expect(screen.getByText("Goblin").closest("[inert]")).not.toBeNull();
  });

  it("keeps the add-to-match cards unmounted while the list is closed", async () => {
    const user = userEvent.setup();
    const { container } = render(<AddNpcPicker candidates={candidates} onDragStart={vi.fn()} />);
    const block = container.querySelector("[data-add-npc]") as HTMLElement;
    const toggle = screen.getByRole("button", { name: "Adicionar à partida" });
    const cards = () => block.querySelectorAll('[data-testid^="character-row-"]');
    expect(cards()).toHaveLength(0);

    await user.click(toggle);
    expect(cards()).toHaveLength(2);

    // Fechando: os cards continuam até o fim da transição do Collapse, e então saem.
    await user.click(toggle);
    expect(cards()).toHaveLength(2);
    fireEvent.transitionEnd(block, { propertyName: "color" });
    expect(cards()).toHaveLength(2);
    fireEvent.transitionEnd(block, { propertyName: "grid-template-rows" });
    expect(cards()).toHaveLength(0);
  });

  it("shows the disclosure arrow and the frame only while open", async () => {
    const user = userEvent.setup();
    const { container } = render(<AddNpcPicker candidates={candidates} onDragStart={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: "Adicionar à partida" });
    expect(toggle.querySelector("img")).not.toBeNull();
    const block = container.querySelector("[data-add-npc]") as HTMLElement;
    expect(block).toHaveAttribute("data-open", "false");
    await user.click(toggle);
    expect(block).toHaveAttribute("data-open", "true");
    expect(block).toContainElement(screen.getByTestId("character-row-n1"));
    expect(block).toContainElement(toggle);
    expect(block).toHaveTextContent("Arraste um NPC");
  });

  it("keeps the frame until the Collapse finishes closing, then drops it", async () => {
    const user = userEvent.setup();
    const { container } = render(<AddNpcPicker candidates={candidates} onDragStart={vi.fn()} />);
    const block = container.querySelector("[data-add-npc]") as HTMLElement;
    const toggle = screen.getByRole("button", { name: "Adicionar à partida" });
    await user.click(toggle);
    await user.click(toggle);
    expect(block).toHaveAttribute("data-open", "true");
    fireEvent.transitionEnd(block, { propertyName: "color" });
    expect(block).toHaveAttribute("data-open", "true");
    fireEvent.transitionEnd(block, { propertyName: "grid-template-rows" });
    expect(block).toHaveAttribute("data-open", "false");
  });

  it("uses the short label when compact and renders nothing without candidates", () => {
    const { rerender } = render(<AddNpcPicker candidates={candidates} onDragStart={vi.fn()} compact />);
    expect(screen.getByRole("button", { name: "Adicionar à partida" })).toHaveTextContent(/^Adicionar$/);
    rerender(<AddNpcPicker candidates={[]} onDragStart={vi.fn()} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("dragging a candidate card reports its id and the pointer position", async () => {
    const onDragStart = vi.fn();
    const user = userEvent.setup();
    render(<AddNpcPicker candidates={candidates} onDragStart={onDragStart} />);
    await user.click(screen.getByRole("button", { name: "Adicionar à partida" }));
    const row = screen.getByTestId("character-row-n2");
    fireEvent.pointerDown(row, { pointerId: 1, button: 0, pointerType: "mouse", clientX: 10, clientY: 10 });
    fireEvent.pointerMove(window, { pointerId: 1, pointerType: "mouse", clientX: 40, clientY: 40 });
    expect(onDragStart).toHaveBeenCalledWith("n2", { x: 40, y: 40 });
  });
});

// Review Focus 4: travado, o botão segue focável e explica o porquê (também no toque).
describe("EndMatchButton", () => {
  it("enabled: opens the end flow", () => {
    const onClick = vi.fn();
    render(<EndMatchButton blockedReason={null} onClick={onClick} />);
    const btn = screen.getByRole("button", { name: "Encerrar partida" });
    expect(btn).not.toHaveAttribute("aria-disabled");
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each([
    "Encerre o combate antes (troque de cena).",
    "Feche o turno aberto antes.",
    "Defina a hora da partida antes.",
  ])("blocked (%s): aria-disabled, no click, and the tooltip explains", (reason) => {
    const onClick = vi.fn();
    render(<EndMatchButton blockedReason={reason} onClick={onClick} />);
    const btn = screen.getByRole("button", { name: "Encerrar partida" });
    expect(btn).toHaveAttribute("aria-disabled", "true");
    expect(btn).not.toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.pointerDown(btn, { pointerType: "touch" });
    fireEvent.click(btn);
    expect(screen.getByRole("tooltip", { hidden: true })).toHaveTextContent(reason);
  });

  it("disables Fechar turno when no turn is open", () => {
    render(
      <TurnControls
        mode="Free"
        onOpenNext={vi.fn()}
        onCloseTurn={vi.fn()}
        canCloseTurn={false}
        queueLength={1}
        orderLength={0}
      />,
    );
    expect(screen.getByRole("button", { name: "Fechar turno" })).toBeDisabled();
  });
});

describe("Round placement on the landscape phone", () => {
  // O jsdom não avalia @media: lemos o CSS gerado e exigimos a regra do celular deitado.
  const css = () =>
    Array.from(document.querySelectorAll("style"))
      .map((el) => el.textContent ?? "")
      .join("\n") +
    Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules).map((r) => r.cssText))
      .join("\n");

  it("keeps the Round in the header and hides it from the queue top", () => {
    render(
      <>
        <HeaderRound mode="Free" onModeChange={vi.fn()} />
        <QueueHeader round={<span>fila-round</span>} turn={<span>turno</span>} />
      </>,
    );
    const headerBox = screen.getByText("Round").parentElement!;
    const queueRound = screen.getByText("fila-round").parentElement!;
    const rules = css();
    const landscape = "(orientation: landscape) and (max-height: 540px)";
    const rulesFor = (el: Element) =>
      Array.from(el.classList)
        .filter((c) => c.startsWith("sc-") === false)
        .map((c) => new RegExp(`@media ${landscape.replace(/[()]/g, "\\$&")}[^{]*\\{\\s*\\.${c}\\s*\\{([^}]*)\\}`).exec(rules)?.[1] ?? "");
    expect(rulesFor(headerBox).join("")).toMatch(/display:\s*flex/);
    expect(rulesFor(queueRound).join("")).toMatch(/display:\s*none/);
  });
});

it.each(["topbar", "panel"] as const)("explains why only the inactive mode is blocked in %s", (placement) => {
  const change = vi.fn();
  const reason = "Feche o turno antes de trocar o regime.";
  render(placement === "topbar"
    ? <HeaderRound mode="Free" onModeChange={change} blockedReason={reason} />
    : <RoundModeSwitch mode="Free" placement={placement} onChange={change} blockedReason={reason} />);
  const active = screen.getByRole("radio", { name: "Livre" });
  const inactive = screen.getByRole("radio", { name: "Disputado" });
  expect(active).toHaveAttribute("aria-checked", "true");
  expect(active).not.toHaveAttribute("aria-disabled");
  expect(inactive).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(inactive);
  fireEvent.click(active);
  expect(change).not.toHaveBeenCalled();
  fireEvent.pointerEnter(inactive, {pointerType: "mouse"});
  expect(screen.getByRole("tooltip", {hidden:true})).toHaveTextContent(reason);
});
