import { useCallback, useEffect, useState } from "react";

/**
 * Qual caixa de status está aberta (a chave é a da peça de cima da casa). Fecha num toque fora dela
 * (ouvido em captura: o toque na faixa não chega ao mapa, mas esta escuta o vê) no Escape e ao girar a roda (zoom do mapa).
 * Tocar noutra faixa fecha esta e abre aquela.
 */
export function useStatusBoxOpen(): { openKey: string | null; toggle: (key: string) => void; close: () => void } {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const toggle = useCallback((key: string) => setOpenKey((cur) => (cur === key ? null : key)), []);
  const close = useCallback(() => setOpenKey(null), []);

  useEffect(() => {
    if (openKey === null) return;
    const onDown = (e: Event) => {
      const anchor = e.target instanceof Element ? e.target.closest("[data-status-anchor]") : null;
      if (anchor?.getAttribute("data-status-anchor") !== openKey) setOpenKey(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenKey(null);
    };
    // Zoom de roda/trackpad não dispara pointerdown e move a peça: a caixa aberta sairia da camada.
    const onWheel = () => setOpenKey(null);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("wheel", onWheel, { capture: true, passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [openKey]);

  return { openKey, toggle, close };
}
