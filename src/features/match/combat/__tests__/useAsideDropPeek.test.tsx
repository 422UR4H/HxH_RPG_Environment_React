import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MOTION_FALLBACK_MS, MOTION_OPEN_MS } from "../../../../styles/motion";
import { ASIDE_DROP_TAB_ATTR } from "../AsideDropTab";
import { DROP_PEEK_DWELL_MS, useAsideDropPeek } from "../useAsideDropPeek";

function Harness({ onLeave, onOpen }: { onLeave: (via: string) => void; onOpen: () => void }) {
  useAsideDropPeek({ active: true, asideOpen: false, listShown: false, onOpen, onSwitch: () => {}, onLeave });
  return (
    <div>
      <button data-testid="tab" {...{ [ASIDE_DROP_TAB_ATTR]: "" }} />
      <aside data-testid="aside" data-aside-zone />
      <div data-testid="map" />
    </div>
  );
}

describe("useAsideDropPeek opening grace", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = () => {
    const onLeave = vi.fn();
    const onOpen = vi.fn();
    const utils = render(<Harness onLeave={onLeave} onOpen={onOpen} />);
    fireEvent.pointerMove(utils.getByTestId("tab"));
    act(() => void vi.advanceTimersByTime(DROP_PEEK_DWELL_MS));
    expect(onOpen).toHaveBeenCalledTimes(1);
    return { ...utils, onLeave, onOpen };
  };

  it("ignores a move off the zones while the aside is still arriving", () => {
    const { getByTestId, onLeave } = setup();
    act(() => void vi.advanceTimersByTime(16));
    fireEvent.pointerMove(getByTestId("map"));
    fireEvent.pointerMove(getByTestId("map"));
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("leaves as before once the grace is over", () => {
    const { getByTestId, onLeave } = setup();
    act(() => void vi.advanceTimersByTime(MOTION_OPEN_MS + 2 * MOTION_FALLBACK_MS));
    fireEvent.pointerMove(getByTestId("map"));
    expect(onLeave).toHaveBeenCalledWith("opened");
  });

  it("a move over the aside inside the grace keeps it, and moving off later leaves", () => {
    const { getByTestId, onLeave } = setup();
    fireEvent.pointerMove(getByTestId("aside"));
    expect(onLeave).not.toHaveBeenCalled();
    // Chegou sob o ponteiro: a carência acabou, sair agora fecha já, sem esperar o tempo.
    fireEvent.pointerMove(getByTestId("map"));
    expect(onLeave).toHaveBeenCalledWith("opened");
  });

  it("ending the drag with the pointer actually over the map undoes the peek even inside the grace", () => {
    const { getByTestId, onLeave, unmount } = setup();
    fireEvent.pointerMove(getByTestId("map"));
    expect(onLeave).not.toHaveBeenCalled();
    unmount(); // o arraste acaba: a limpeza do efeito devolve o Histórico como estava
    expect(onLeave).toHaveBeenCalledWith("opened");
  });

  it("a second opening in the same drag is not cut short by the first opening's grace timer", () => {
    const { getByTestId, onLeave, onOpen } = setup();
    // Chegou sob o ponteiro (acaba a 1a carência) e sai: desfaz. Volta à aba e abre de novo.
    fireEvent.pointerMove(getByTestId("aside"));
    fireEvent.pointerMove(getByTestId("map"));
    expect(onLeave).toHaveBeenCalledTimes(1);
    fireEvent.pointerMove(getByTestId("tab"));
    act(() => void vi.advanceTimersByTime(DROP_PEEK_DWELL_MS));
    expect(onOpen).toHaveBeenCalledTimes(2);
    // O temporizador da 1a carência vence aqui, no meio da 2a: ela não pode acabar por causa dele.
    act(() => void vi.advanceTimersByTime(MOTION_OPEN_MS + 2 * MOTION_FALLBACK_MS - DROP_PEEK_DWELL_MS + 10));
    fireEvent.pointerMove(getByTestId("map"));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });
});
