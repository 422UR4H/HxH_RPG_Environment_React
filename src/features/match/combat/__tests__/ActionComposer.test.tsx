import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import type { ReactNode } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ActionComposer from "../ActionComposer";
import { chooseDestination, chooseTarget, chooseWallTarget, draftVerdict, emptyDraft, resolveDraft } from "../actionDraft";
import type { ActionDraft, ReachContext } from "../actionDraft";
import { isSameSlot } from "../../../tactical-map/utils/coords";
import { wallContactSlots } from "../../../tactical-map/utils/wallReach";
import type { GridShape, SlotCoord, WallSegment } from "../../../../types/tacticalMap";

const catalogue = {
  weapons: [
    { name: "Fist", dice: [6, 6, 4], flatDamage: 0, defenseBonus: 0, proficiencyLevel: 0 },
    { name: "Sword", dice: [10, 4], flatDamage: 2, defenseBonus: 0, proficiencyLevel: 4 },
  ],
  skills: ["Force"],
};

const grid: GridShape = {
  kind: "square", cols: 14, rows: 10, cellSize: 64, skewRatio: 1, rotation: 0,
  color: "#fff", opacity: 1, lineStyle: "solid",
};
const sq = (col: number, row: number): SlotCoord => ({ kind: "square", col, row });
// Gon (ator) em (2,4); Hisoka longe em (8,4); Killua colado em (3,4).
const positions: Record<string, SlotCoord> = { gon: sq(2, 4), hisoka: sq(8, 4), killua: sq(3, 4) };
// Porta na aresta entre (7,4) e (8,4).
const door: WallSegment = {
  id: "door", p1: [512, 256], p2: [512, 320], wallType: "door", material: "wood", move: true,
  sense: "full", direction: "both", open: false, locked: false, hp: 10, maxHp: 10, resistance: 0,
  destroyed: false,
};
const ctx: ReachContext = {
  grid,
  actorSlot: positions.gon,
  actorZ: 0,
  targetOf: (id) =>
    id === "door"
      ? { kind: "wall", wall: door, reach: wallContactSlots(door, grid) }
      : positions[id] ? { kind: "character", slot: positions[id] } : undefined,
  isFree: (s) => !Object.values(positions).some((p) => isSameSlot(p, s)),
};
const nameOf = (id: string) => ({ gon: "Gon", hisoka: "Hisoka", killua: "Killua", door: "Porta" }[id] ?? id);

/** O composer controlado de verdade: o rascunho vive aqui, como na página. */
function Harness({
  initial = emptyDraft(),
  onDeclare = () => {},
  canDeclare = true,
  blockedReason,
  unavailableReason,
  spy,
  actors,
  balances,
  showDeclare,
  collapsible,
}: {
  actors?: Array<{ id: string; name: string }>;
  balances?: ReactNode;
  showDeclare?: boolean;
  collapsible?: boolean;
  initial?: ActionDraft;
  onDeclare?: () => void;
  canDeclare?: boolean;
  blockedReason?: string;
  unavailableReason?: string;
  spy?: (d: ActionDraft) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const resolved = resolveDraft(draft, ctx, "Dash");
  return (
    <ActionComposer
      actors={actors}
      actorId="gon"
      onActorChange={() => {}}
      onClearActor={() => {}}
      balances={balances}
      showDeclare={showDeclare}
      collapsible={collapsible}
      draft={draft}
      resolved={resolved}
      verdict={draftVerdict(resolved)}
      catalogue={catalogue}
      defaultCategory="Dash"
      nameOf={nameOf}
      onDraftChange={(d) => {
        spy?.(d);
        setDraft(d);
      }}
      onDeclare={onDeclare}
      canDeclare={canDeclare}
      blockedReason={blockedReason}
      unavailableReason={unavailableReason}
    />
  );
}

const moveToggle = () => screen.getByRole("button", { name: /Mover/ });
const attackToggle = () => screen.getByRole("button", { name: /Atacar/ });
const declare = () => screen.getByRole("button", { name: /^Declarar/ });

const WAIT = "Aguarde o mestre abrir a sala para agir.";

describe("ActionComposer", () => {
  it("disables Mover and Atacar with the wait message while the room is not ready", () => {
    render(<Harness unavailableReason={WAIT} />);
    expect(moveToggle()).toHaveAttribute("aria-disabled", "true");
    expect(attackToggle()).toHaveAttribute("aria-disabled", "true");
    expect(declare()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByTestId("composer-hint")).toHaveTextContent(WAIT);
    fireEvent.click(moveToggle());
    expect(moveToggle()).toHaveAttribute("aria-pressed", "false");
  });

  it("makes the blocked wrappers fill their cell", () => {
    render(<Harness unavailableReason={WAIT} />);
    expect(moveToggle().parentElement).toHaveStyle({ display: "flex" });
    expect(declare().parentElement).toHaveStyle({ display: "flex" });
    expect(screen.getByRole("group", { name: "O que fazer" })).toContainElement(moveToggle().parentElement);
  });

  it("re-enables when the room becomes ready", () => {
    const { rerender } = render(<Harness unavailableReason={WAIT} />);
    rerender(<Harness />);
    expect(moveToggle()).not.toHaveAttribute("aria-disabled");
    fireEvent.click(moveToggle());
    expect(moveToggle()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("composer-hint")).not.toHaveTextContent(WAIT);
  });

  it("nasce sem mover e sem atacar, e explica como começar", () => {
    render(<Harness />);
    expect(moveToggle()).toHaveAttribute("aria-pressed", "false");
    expect(attackToggle()).toHaveAttribute("aria-pressed", "false");
    expect(declare()).toBeDisabled();
    expect(screen.getByTestId("composer-hint")).toHaveTextContent(/Toque num espaço vazio/);
  });

  it("não oferece campo de perícia", () => {
    render(<Harness initial={chooseTarget(emptyDraft(), "killua")} />);
    expect(screen.queryByLabelText(/perícia/i)).toBeNull();
  });

  it("só movimento: com destino, declara movimento; Dash/Shift trocam a categoria", () => {
    const spy = vi.fn();
    render(<Harness initial={chooseDestination(emptyDraft(), [5, 4, 0])} spy={spy} />);
    expect(moveToggle()).toHaveAttribute("aria-pressed", "true");
    expect(attackToggle()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText(/Destino/)).toBeNull();
    expect(declare()).toHaveTextContent("Declarar movimento");
    expect(screen.getByRole("radio", { name: "Dash" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(screen.getByRole("radio", { name: "Shift" }));
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ category: "Shift" }));
    expect(screen.getByRole("radio", { name: "Shift" })).toHaveAttribute("aria-checked", "true");
  });

  it("ligar Mover sem destino trava o envio até tocar no mapa", () => {
    render(<Harness />);
    fireEvent.click(moveToggle());
    expect(moveToggle()).toHaveAttribute("aria-pressed", "true");
    expect(declare()).toBeDisabled();
    expect(screen.getByTestId("composer-hint")).toHaveTextContent(/escolher o destino/);
  });

  it("só ataque em alvo colado: não se move", () => {
    const onDeclare = vi.fn();
    render(<Harness initial={chooseTarget(emptyDraft(), "killua")} onDeclare={onDeclare} />);
    expect(moveToggle()).toHaveAttribute("aria-pressed", "false");
    expect(attackToggle()).toHaveAttribute("aria-pressed", "true");
    expect(declare()).toHaveTextContent("Declarar ataque");
    fireEvent.click(declare());
    expect(onDeclare).toHaveBeenCalled();
  });

  it("ataque em alvo longe liga a aproximação — e dá para desligar e atacar à distância", () => {
    render(<Harness initial={chooseTarget(emptyDraft(), "hisoka")} />);
    expect(moveToggle()).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText(/ao lado de/)).toBeNull();
    expect(declare()).toHaveTextContent("Declarar movimento + ataque");

    fireEvent.click(moveToggle());
    expect(moveToggle()).toHaveAttribute("aria-pressed", "false");
    expect(declare()).toHaveTextContent("Declarar ataque");
    expect(screen.getByText(/Hisoka está a 6 espaços/)).toBeInTheDocument();
  });

  it("escolhe a arma e remove o alvo pelo chip", () => {
    const spy = vi.fn();
    render(<Harness initial={chooseTarget(emptyDraft(), "killua")} spy={spy} />);
    expect(screen.getByRole("radio", { name: /Desarmado/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("radio", { name: /Sword/ }));
    expect(spy).toHaveBeenLastCalledWith(
      expect.objectContaining({ act: { targets: ["killua"], weapon: "Sword" } }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Remover Killua" }));
    expect(attackToggle()).toHaveAttribute("aria-pressed", "false");
    expect(declare()).toBeDisabled();
  });

  it("Limpar volta ao rascunho vazio", () => {
    render(<Harness initial={chooseTarget(chooseDestination(emptyDraft(), [2, 5, 0]), "killua")} />);
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(moveToggle()).toHaveAttribute("aria-pressed", "false");
    expect(attackToggle()).toHaveAttribute("aria-pressed", "false");
  });

  it("rascunho pronto mas conexão travada: desabilita e diz por quê", () => {
    render(
      <Harness
        initial={chooseTarget(emptyDraft(), "killua")}
        canDeclare={false}
        blockedReason="Sem conexão com a mesa."
      />,
    );
    expect(declare()).toBeDisabled();
    expect(screen.getByTestId("composer-hint")).toHaveTextContent("Sem conexão com a mesa.");
  });

  it("parede como alvo: o botão vira o verbo, o seletor oferece o que a porta aceita, armas só no ataque", () => {
    const spy = vi.fn();
    render(<Harness initial={chooseWallTarget(emptyDraft(), door)} spy={spy} />);
    const actToggle = screen.getByRole("button", { name: /Abrir/ });
    expect(actToggle).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Remover Porta" })).toBeInTheDocument();
    expect(screen.queryByText(/ao lado de/)).toBeNull();
    expect(declare()).toHaveTextContent("Declarar movimento + abertura");
    const verbs = screen.getByRole("radiogroup", { name: "O que fazer" });
    expect(verbs).toHaveTextContent("Abrir");
    expect(verbs).toHaveTextContent("Atacar");
    expect(screen.queryByRole("radiogroup", { name: "Arma" })).toBeNull();
    expect(screen.queryByText(/Ataque à distância/)).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "Atacar" }));
    expect(screen.getByText(/Ataque à distância/)).toBeInTheDocument();
    expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ act: { targets: ["door"] } }));
    expect(attackToggle()).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("radiogroup", { name: "Arma" })).toBeInTheDocument();
    expect(declare()).toHaveTextContent("Declarar movimento + ataque");
  });

  it("personagem como alvo não mostra o seletor de verbo", () => {
    render(<Harness initial={chooseTarget(emptyDraft(), "killua")} />);
    expect(screen.queryByRole("radiogroup", { name: "O que fazer" })).toBeNull();
  });
});

describe("ActionComposer — leaner panel", () => {
  const two = [{ id: "gon", name: "Gon" }, { id: "killua", name: "Killua" }];

  it("hides Agindo como with a single actor", () => {
    render(<Harness actors={[two[0]]} />);
    expect(screen.queryByText(/Agindo como/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Soltar ator" })).toBeNull();
  });

  it("shows the selector and the release button with two actors", () => {
    render(<Harness actors={two} />);
    expect(screen.getByText(/Agindo como/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Personagem" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Soltar ator" })).toBeInTheDocument();
  });

  it("never prints the destination", () => {
    render(<Harness initial={chooseDestination(emptyDraft(), [5, 4, 0])} />);
    expect(screen.queryByText(/Destino/)).toBeNull();
    expect(screen.getByRole("radiogroup", { name: "Tipo de movimento" })).toBeInTheDocument();
  });

  it("has no Declarar but keeps Limpar without showDeclare", () => {
    render(<Harness showDeclare={false} initial={chooseTarget(emptyDraft(), "killua")} />);
    expect(screen.queryByRole("button", { name: /^Declarar/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Limpar" })).toBeInTheDocument();
  });

  it("renders no footer when it would be empty", () => {
    render(<Harness showDeclare={false} />);
    expect(screen.getByTestId("composer-hint").previousElementSibling).toBe(
      screen.getByRole("group", { name: "O que fazer" }),
    );
  });

  it("explains Mover in the empty hint when collapsible", () => {
    render(<Harness collapsible />);
    expect(screen.getByTestId("composer-hint")).toHaveTextContent(/ou em Mover para escolher para onde ir\./);
  });

  it("renders the balances above Mover", () => {
    render(<Harness balances={<div data-testid="bal" />} />);
    const bal = screen.getByTestId("bal");
    expect(bal.compareDocumentPosition(moveToggle()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("ActionComposer — wall distance hint", () => {
  const renderWith = (outOfReach: boolean) => {
    const draft: ActionDraft = { ...chooseWallTarget(emptyDraft(), door), moveMode: "stay" };
    const resolved = { act: { targets: ["door"], kind: "open" as const, verbs: ["open" as const, "attack" as const] }, targetSteps: 6, approachBlocked: false, outOfReach };
    render(
      <ActionComposer
        draft={draft} resolved={resolved} verdict={draftVerdict(resolved)} catalogue={catalogue}
        defaultCategory="Dash" nameOf={nameOf} onDraftChange={() => {}} onDeclare={() => {}} canDeclare
      />,
    );
  };

  it("asks to turn Move on only when the wall is actually out of reach", () => {
    renderWith(true);
    expect(screen.getByText("Porta está a 6 espaços — ligue Mover para chegar até lá.")).toBeInTheDocument();
  });

  it("a wall in reach from the piece shows no distance hint", () => {
    renderWith(false);
    expect(screen.queryByText(/Porta está a/)).not.toBeInTheDocument();
  });
});
