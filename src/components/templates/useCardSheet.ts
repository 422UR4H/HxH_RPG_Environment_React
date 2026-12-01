import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import {
  afterPick,
  cardCover,
  compactVisible,
  isUserMove,
  nextHeight,
  shouldCollapse,
  type CardHeight,
  type CardMeasures,
} from "./cardSheet";

/** Sem rolagem por este tempo, a altura parou (o Safari só há pouco tem `scrollend`). */
const SETTLE_MS = 120;
/** Duas voltas da roda (ou do trackpad) mais próximas que isto são o mesmo gesto. */
const WHEEL_GAP_MS = 250;

/**
 * O cartão do painel se arrasta pela rolagem nativa da zona (espaçador transparente + cartão). Aqui:
 * a altura de cada abertura, quem manda nela (o conteúdo, até a pessoa mexer), o recolher e quanto do
 * mapa está coberto. Nada re-renderiza por quadro: a cobertura vai para o CSS pelo `onCover(px, false)`
 * e só chega à página com a altura parada (`settled`). Em jsdom tudo mede 0 e nada acontece.
 */
export function useCardSheet({
  open,
  compact,
  zoneRef,
  spacerRef,
  contentRef,
  onCollapse,
  onCover,
}: {
  open: boolean;
  /** Algo se escolhe no mapa: o cartão encolhe e depois volta. */
  compact: boolean;
  zoneRef: RefObject<HTMLElement | null>;
  spacerRef: RefObject<HTMLElement | null>;
  /** O conteúdo, sem a altura mínima do cartão. */
  contentRef: RefObject<HTMLElement | null>;
  onCollapse?: () => void;
  onCover: (px: number, settled: boolean) => void;
}): void {
  const height = useRef<CardHeight | null>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  const latest = useRef({ onCollapse, onCover });

  // Com colunas laterais o espaçador some: não há cartão a medir.
  const measure = useCallback((): (CardMeasures & { width: number }) | null => {
    const stage = spacerRef.current?.offsetHeight ?? 0;
    const content = contentRef.current;
    if (stage <= 0 || !content || content.offsetHeight <= 0) return null;
    return { stage, content: content.offsetHeight, width: content.offsetWidth, windowHeight: window.innerHeight };
  }, [spacerRef, contentRef]);

  const place = useCallback(
    (visible: number, m: CardMeasures) => {
      const zone = zoneRef.current;
      const h = height.current;
      if (!zone || !h) return;
      if (Math.abs(zone.scrollTop - visible) > 1) zone.scrollTop = visible;
      h.visible = visible;
      h.stage = m.stage;
    },
    [zoneRef],
  );

  const noteUserMove = useCallback((m: CardMeasures): boolean => {
    const top = zoneRef.current?.scrollTop ?? 0;
    const h = height.current;
    if (!h || !isUserMove(h, { top, stage: m.stage })) return false;
    h.visible = top;
    h.moved = true;
    h.beforePick = null;
    return true;
  }, [zoneRef]);

  // Na fase de layout de todo commit e quando o conteúdo ou o palco mudam de tamanho: ao girar, o mapa
  // se enquadra junto com o canvas e já precisa saber quanto está coberto.
  const sync = useCallback(() => {
    const h = height.current;
    if (!h) return;
    const m = measure();
    if (!m) {
      latest.current.onCover(0, true);
      return;
    }
    const resized = m.stage !== h.stage;
    noteUserMove(m);
    if (!h.moved || resized || h.beforePick !== null) place(nextHeight(h, m), m);
    const settled = resized || settleTimer.current === undefined;
    latest.current.onCover(cardCover(h.visible, m.stage, m.width), settled);
  }, [measure, noteUserMove, place]);

  useLayoutEffect(() => {
    latest.current = { onCollapse, onCover };
  });

  useLayoutEffect(() => {
    if (!open) return;
    const zone = zoneRef.current;
    height.current = { visible: 0, stage: 0, moved: false, beforePick: null };
    return () => {
      height.current = null;
      window.clearTimeout(settleTimer.current);
      settleTimer.current = undefined;
      // A coluna em que o painel pode virar começa do topo.
      if (zone) zone.scrollTop = 0;
    };
  }, [open, zoneRef]);

  const wasCompact = useRef(compact);
  useLayoutEffect(() => {
    const before = wasCompact.current;
    wasCompact.current = compact;
    const m = measure();
    const h = height.current;
    // Aberto já durante a escolha, o cartão nasce na altura inicial: a pessoa pediu para vê-lo.
    if (!open || before === compact || !m || !h || h.stage === 0) return;
    noteUserMove(m);
    if (compact) {
      h.beforePick = h.visible;
      place(compactVisible(h.visible, m.stage), m);
    } else {
      place(afterPick(h, m), m);
      h.beforePick = null;
    }
  }, [open, compact, measure, noteUserMove, place]);

  useLayoutEffect(() => {
    sync();
  });

  useEffect(() => {
    const zone = zoneRef.current;
    if (!open || !zone) return;
    let frame = 0;
    let interacted = false;
    let lastWheel = -Infinity;
    let pressedInside = false;
    const isInside = (e: Event) => e.target instanceof Node && zone.contains(e.target);
    const onPointerDown = (e: Event) => {
      pressedInside = isInside(e);
      if (pressedInside) interact();
    };
    // Um botão que responde ao pointerup pode encolher o cartão: o click do mesmo toque cairia no que
    // ficou debaixo do dedo (um botão de canto do mapa). `detail` 0 é teclado ou leitor de tela.
    const onClick = (e: MouseEvent) => {
      if (e.detail > 0 && pressedInside && !isInside(e)) claim(e);
    };
    const interact = () => {
      interacted = true;
    };
    // O cartão desce de baixo do ponteiro e o resto do gesto da roda cairia no canvas, dando zoom: o
    // gesto que começou no cartão segue sendo dele.
    const onWheel = (e: WheelEvent) => {
      const inside = isInside(e);
      if (!inside && e.timeStamp - lastWheel > WHEEL_GAP_MS) return;
      lastWheel = e.timeStamp;
      interact();
      if (inside) return;
      claim(e);
      if (!e.ctrlKey) zone.scrollTop += e.deltaY;
    };
    const onFrame = () => {
      frame = 0;
      const m = measure();
      const h = height.current;
      if (!m || !h) return;
      if (m.stage !== h.stage) {
        sync();
        return;
      }
      if (noteUserMove(m) && shouldCollapse({ visible: h.visible, interacted })) {
        swallowWheelBurst(lastWheel);
        latest.current.onCollapse?.();
        return;
      }
      const px = cardCover(h.visible, m.stage, m.width);
      latest.current.onCover(px, false);
      window.clearTimeout(settleTimer.current);
      settleTimer.current = window.setTimeout(() => {
        settleTimer.current = undefined;
        latest.current.onCover(px, true);
      }, SETTLE_MS);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(onFrame);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(zone);
    if (contentRef.current) observer.observe(contentRef.current);
    const passive = { passive: true } as const;
    zone.addEventListener("scroll", onScroll, passive);
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    zone.addEventListener("keydown", interact, passive);
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    window.addEventListener("click", onClick, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      zone.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel, true);
      zone.removeEventListener("keydown", interact);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("click", onClick, true);
    };
  }, [open, zoneRef, contentRef, measure, noteUserMove, sync]);
}

const claim = (e: Event) => {
  e.preventDefault();
  e.stopImmediatePropagation();
};

/** Recolhido pela roda: o fim do gesto, já sem cartão, também não é do mapa. */
function swallowWheelBurst(lastWheel: number) {
  let last = lastWheel;
  let timer = 0;
  const stop = () => window.removeEventListener("wheel", swallow, true);
  const restart = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(stop, WHEEL_GAP_MS);
  };
  const swallow = (e: WheelEvent) => {
    if (e.timeStamp - last > WHEEL_GAP_MS) return;
    last = e.timeStamp;
    claim(e);
    restart();
  };
  window.addEventListener("wheel", swallow, { capture: true, passive: false });
  restart();
}
