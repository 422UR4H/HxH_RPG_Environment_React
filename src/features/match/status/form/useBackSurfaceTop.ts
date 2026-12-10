import { useLayoutEffect, useState, type CSSProperties } from "react";

/**
 * As superfícies da mesa que uma folha de status cobre (o painel, a ficha, a cabeça do painel que vaza sobre o
 * mapa). Quem as marca é a mesa (`MatchStageTemplate`, `ActionHead`), sem saber de status.
 */
const SURFACE_SELECTOR = "[data-table-surface]";

export type SurfaceBox = { top: number; height: number; closing: boolean };

/**
 * O topo visível do que está atrás: o mais alto entre as superfícies à mostra. Fechada (`display: none`, altura
 * 0) ou saindo (`data-closing`) não conta. Sem nenhuma, `null`.
 */
export function backSurfaceTop(boxes: readonly SurfaceBox[]): number | null {
  let top: number | null = null;
  for (const box of boxes) {
    if (box.closing || box.height <= 0) continue;
    if (top === null || box.top < top) top = box.top;
  }
  return top;
}

function measure(): number | null {
  const boxes = Array.from(document.querySelectorAll<HTMLElement>(SURFACE_SELECTOR), (el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, height: r.height, closing: el.closest("[data-closing]") !== null };
  });
  return backSurfaceTop(boxes);
}

/**
 * A folha de status com no mínimo a altura da folha de trás: mede o topo visível das superfícies da mesa ao abrir,
 * quando a tela muda de tamanho e quando elas mudam de tamanho, e devolve o estilo que o `sheetFrame` lê
 * (`--status-back-top`). Desligado (janela) ou sem nada atrás: sem estilo, a folha fica na altura do conteúdo.
 */
export function useBackSurfaceTop(active: boolean): CSSProperties | undefined {
  const [top, setTop] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!active) return;
    const update = () => setTop(measure());
    update();
    window.addEventListener("resize", update);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    document.querySelectorAll(SURFACE_SELECTOR).forEach((el) => ro?.observe(el));
    return () => {
      window.removeEventListener("resize", update);
      ro?.disconnect();
    };
  }, [active]);
  return !active || top === null ? undefined : ({ "--status-back-top": `${top}px` } as CSSProperties);
}
