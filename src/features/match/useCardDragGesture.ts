import { useCallback, useEffect, useRef, useState, type DragEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createCardDragTracker, type CardDragPoint } from "./cardDragGesture";

/**
 * Rede de segurança para quando o card desmonta no meio do gesto (a gaveta fecha ao começar o
 * arraste): o ouvinte do próprio wrapper some junto, então o do `document` segura a rolagem até
 * soltar. O `touchmove` precisa ser não passivo para o `preventDefault` valer. Os ouvintes de
 * soltura saem sozinhos no fim do gesto.
 */
function blockPageScrollUntilRelease() {
  const block = (e: TouchEvent) => {
    if (e.cancelable) e.preventDefault();
  };
  const release = () => {
    document.removeEventListener("touchmove", block);
    window.removeEventListener("pointerup", release);
    window.removeEventListener("pointercancel", release);
  };
  document.addEventListener("touchmove", block, { passive: false });
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
}

/**
 * Liga o gesto de arrastar a um wrapper do card. Sem `enabled`, os handlers não fazem nada e o
 * card segue um clique comum.
 */
export function useCardDragGesture({
  enabled,
  onDragStart,
}: {
  enabled: boolean;
  onDragStart: (point: CardDragPoint) => void;
}) {
  const onDragStartRef = useRef(onDragStart);
  useEffect(() => {
    onDragStartRef.current = onDragStart;
  });
  // Ainda há um arraste a engolir o clique que vem depois da soltura?
  const swallowClick = useRef(false);
  const touching = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [tracker] = useState(() =>
    createCardDragTracker({
      onStart: (point, pointerType) => {
        swallowClick.current = true;
        if (pointerType === "touch") blockPageScrollUntilRelease();
        onDragStartRef.current(point);
      },
    }),
  );

  const stop = useCallback(() => {
    cleanup.current?.();
    cleanup.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  // O Chrome decide no toque inicial se o gesto pode virar rolagem, olhando os ouvintes que já
  // existem: um `touchmove` não passivo ligado só depois do segurar chega tarde e os eventos
  // vêm não canceláveis (a lista rola e o gesto morre em `pointercancel`). Por isso o ouvinte
  // vive no wrapper desde a montagem e só previne com o arraste já começado.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!enabled || !el) return;
    const onTouchMove = (e: TouchEvent) => {
      if (tracker.isStarted() && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => el.removeEventListener("touchmove", onTouchMove);
  }, [enabled, tracker]);

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (!enabled) return;
      stop();
      swallowClick.current = false;
      touching.current = e.pointerType === "touch";
      // No toque o navegador prende o ponteiro ao elemento tocado; sem soltar, os eventos do
      // dedo não seguem o caminho normal até o canvas do mapa.
      const el = e.target as Element;
      if (touching.current && el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
      tracker.down(e);
      const onMove = (ev: PointerEvent) => tracker.move(ev);
      const onEnd = () => {
        tracker.end();
        stop();
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
      cleanup.current = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        tracker.end();
      };
    },
    [enabled, tracker, stop],
  );

  // O clique que sucede um arraste (soltura sobre o próprio card) não abre a ficha.
  const handleClickCapture = useCallback((e: MouseEvent<HTMLElement>) => {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  }, []);

  // O toque longo abriria o menu do navegador no meio do segurar.
  const handleContextMenu = useCallback((e: MouseEvent<HTMLElement>) => {
    if (touching.current) e.preventDefault();
  }, []);

  // O arrastar nativo de imagem/texto cancelaria os eventos de ponteiro.
  const handleDragStart = useCallback((e: DragEvent<HTMLElement>) => e.preventDefault(), []);

  if (!enabled) return {};
  return {
    ref: wrapperRef,
    onPointerDown: handlePointerDown,
    onClickCapture: handleClickCapture,
    onContextMenu: handleContextMenu,
    onDragStart: handleDragStart,
  };
}
