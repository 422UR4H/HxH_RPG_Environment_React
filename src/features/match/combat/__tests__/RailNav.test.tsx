import { beforeEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import RailNav from "../RailNav";
import { NAV_RAISE, notchPath } from "../railNotch";
import { RAIL_BAR_HEIGHT } from "../../../../components/templates/MatchStageTemplate.styles";
import { colors } from "../../../../styles/tokens";

// O jsdom mede tudo 0: a largura do rodapé é dada por aqui.
const measured = vi.hoisted(() => ({ width: 0, height: 0 }));
vi.mock("../../../../hooks/useResizeObserver", () => ({ useResizeObserver: () => measured }));
beforeEach(() => {
  measured.width = 0;
});

describe("RailNav", () => {
  it("marca o item ativo (com o painel aberto) e dispara onSelect com o id clicado", () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <RailNav
        items={[{ id: "fila", label: "Fila" }, { id: "agir", label: "Agir" }]}
        active="fila"
        panelOpen
        onSelect={onSelect}
      />,
    );
    expect(screen.getByRole("button", { name: "Fila" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Agir" })).toHaveAttribute("aria-pressed", "false");
    screen.getByRole("button", { name: "Agir" }).click();
    expect(onSelect).toHaveBeenCalledWith("agir");

    // Painel fechado: nenhum item aparece pressionado.
    rerender(
      <RailNav
        items={[{ id: "fila", label: "Fila" }, { id: "agir", label: "Agir" }]}
        active="fila"
        panelOpen={false}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByRole("button", { name: "Fila" })).toHaveAttribute("aria-pressed", "false");
  });

  it("a locked item keeps firing onSelect, has the lock and aria-disabled, and keeps its name", () => {
    const onSelect = vi.fn();
    render(
      <RailNav
        items={[{ id: "acao", label: "Ação", icon: "⚔", locked: true }, { id: "ficha", label: "Ficha" }]}
        active="acao"
        panelOpen={false}
        onSelect={onSelect}
      />,
    );
    const locked = screen.getByRole("button", { name: "Ação" });
    expect(locked).toHaveAttribute("aria-disabled", "true");
    expect(locked).not.toBeDisabled();
    const lock = within(locked).getByTestId("rail-lock");
    expect(lock).toHaveAttribute("aria-hidden", "true");
    expect(lock).toHaveStyle({ color: colors.feedbackDanger });
    fireEvent.click(locked);
    expect(onSelect).toHaveBeenCalledWith("acao");
    // O vizinho não ganha nada.
    const other = screen.getByRole("button", { name: "Ficha" });
    expect(other).not.toHaveAttribute("aria-disabled");
    expect(within(other).queryByTestId("rail-lock")).toBeNull();
  });

  it("mostra o contador quando há badge", () => {
    render(<RailNav items={[{ id: "fila", label: "Fila", badge: 3 }]} active="fila" panelOpen onSelect={() => {}} />);
    expect(screen.getByRole("button", { name: /Fila/ })).toHaveTextContent("3");
  });

  // O mesmo componente é rodapé deitado e rail em pé: quem decide a orientação é o
  // container (MatchStageTemplate), por CSS. jsdom não avalia media query — o que dá para
  // afirmar é o CSS emitido.
  it("follows the container orientation through CSS variables instead of a media query", () => {
    render(<RailNav items={[{ id: "a", label: "A" }]} active="a" panelOpen onSelect={() => {}} />);
    const css = document.head.innerHTML;
    expect(css).toMatch(/\.\S+\{display:flex;flex-direction:inherit;justify-content:inherit;width:100%;height:100%;\}/);
    expect(css).toContain("flex:var(--rail-item-flex, 1);");
    expect(css).toContain("min-height:var(--rail-item-min-height, auto);");
  });

  it("marks an item pressed by its own pressed flag", () => {
    render(
      <RailNav
        items={[{ id: "a", label: "A" }, { id: "b", label: "B", pressed: true }]}
        active="a"
        panelOpen
        onSelect={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "A" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "B" })).toHaveAttribute("aria-pressed", "true");
  });

  it("marks a coming-soon item as disabled with em breve", () => {
    const onSelect = vi.fn();
    render(
      <RailNav
        items={[{ id: "inventario", label: "Inventário", comingSoon: true }]}
        active="acao"
        panelOpen
        onSelect={onSelect}
      />,
    );
    const item = screen.getByRole("button", { name: /Inventário/ });
    expect(item).toBeDisabled();
    expect(item).toHaveTextContent("em breve");
    // Fora do fluxo: ícone e rótulo ficam na altura dos vizinhos.
    expect(screen.getByText("em breve")).toHaveStyle({ position: "absolute", bottom: "2px" });
    expect(getComputedStyle(item).padding).toBe("8px 4px");
    fireEvent.click(item);
    expect(onSelect).not.toHaveBeenCalled();
  });

  describe("sending item", () => {
    const items = [
      { id: "ficha", label: "Ficha" },
      { id: "acao", label: "Ação" },
      { id: "inventario", label: "Inventário", comingSoon: true },
    ];
    const setup = (disabled: boolean) => {
      const onSend = vi.fn();
      const onSelect = vi.fn();
      const { container } = render(
        <RailNav
          items={items}
          active="acao"
          panelOpen
          onSelect={onSelect}
          send={{ itemId: "acao", label: "Enviar ação", disabled, onSend }}
        />,
      );
      return { onSend, onSelect, container };
    };
    // O fundo do rodapé é o único svg com path em coordenadas da barra.
    const barPath = (container: HTMLElement) => container.querySelector("svg[data-rail-bar] path");

    it("turns the sending item into a round button labelled Enviar ação", () => {
      const { onSend, onSelect } = setup(false);
      expect(screen.queryByRole("button", { name: "Ação" })).toBeNull();
      const button = screen.getByRole("button", { name: "Enviar ação" });
      expect(button).toHaveTextContent("Enviar ação");
      expect(button).toHaveAttribute("aria-disabled", "false");
      expect(button).not.toHaveAttribute("aria-pressed");
      fireEvent.click(button);
      expect(onSend).toHaveBeenCalledTimes(1);
      expect(onSelect).not.toHaveBeenCalled();
    });

    it("does not send while disabled", () => {
      const { onSend, onSelect } = setup(true);
      const button = screen.getByRole("button", { name: "Enviar ação" });
      expect(button).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(button);
      expect(onSend).not.toHaveBeenCalled();
      expect(onSelect).not.toHaveBeenCalled();
    });

    it("draws the bar as one notched path once the width is known", () => {
      measured.width = 328;
      const { container } = setup(false);
      expect(container.querySelectorAll("svg[data-rail-bar] path")).toHaveLength(1);
      expect(barPath(container)).toHaveAttribute("d", notchPath(328, RAIL_BAR_HEIGHT + NAV_RAISE));
      expect(barPath(container)).toHaveAttribute("fill", colors.surfaceNav);
    });

    it("keeps the bar painted without the notch until the width is measured", () => {
      const { container } = setup(false);
      expect(barPath(container)).toBeNull();
      expect(container.firstElementChild).toHaveStyle({ background: colors.surfaceNav });
    });

    it("draws no notch without a sending item", () => {
      measured.width = 328;
      const { container } = render(<RailNav items={items} active="acao" panelOpen onSelect={() => {}} />);
      expect(barPath(container)).toBeNull();
      expect(screen.getByRole("button", { name: "Ação" })).toBeInTheDocument();
    });
  });
});
