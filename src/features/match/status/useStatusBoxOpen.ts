import { useCallback, useEffect, useState } from "react";

/**
 * Qual caixa de status está aberta (a chave é a da peça de cima da casa). Fecha num toque fora dela
 * (ouvido em captura: o toque na faixa não chega ao mapa, mas esta escuta o vê) no Escape e ao girar a roda (zoom do mapa).
 * Tocar noutra faixa fecha esta e abre aquela.
 */
export function useStatusBoxOpen() {
  const [entry, setEntry] = useState<{ key: string; fromBars: boolean } | null>(null);
  const openKey = entry?.key ?? null;
  const toggle = useCallback((key: string, fromBars = false) => {
    setEntry((cur) => cur?.key === key && cur.fromBars === fromBars ? null : { key, fromBars });
  }, []);
  const close = useCallback(() => setEntry(null), []);

  useEffect(() => {
    if (openKey === null) return;
    const onDown = (e: Event) => {
      const anchor = e.target instanceof Element ? e.target.closest("[data-status-anchor]") : null;
      if (anchor?.getAttribute("data-status-anchor") !== openKey) setEntry(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEntry(null);
    };
    // Zoom de roda/trackpad não dispara pointerdown e move a peça: a caixa aberta sairia da camada.
    const onWheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-status-box]")) return;
      setEntry(null);
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("wheel", onWheel, { capture: true, passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [openKey]);

  return { openKey, openedFromBars: entry?.fromBars ?? false, toggle, close };
}
