import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { claimEvent, listenPress } from "../../utils/ghostPress";
import {
  afterPick,
  cardCover,
  cardLimits,
  coastFloor,
  coastLands,
  CARD_MIN_VISIBLE,
  compactVisible,
  createWheelBurst,
  headTuck,
  isUserMove,
  nearestScroll,
  nextHeight,
  refitBeforePick,
  shouldCollapse,
  WHEEL_BURST_MS,
  WHEEL_GAP_MS,
  type CardHeight,
  type CardLimits,
  type InitialHeight,
} from "./cardSheet";

/** Sem rolagem por este tempo, a altura parou (o Safari só há pouco tem `scrollend`). */
const SETTLE_MS = 120;
/** Sem rolagem por este tempo, a inércia acabou: folgado, para um quadro lento não a encerrar no meio. */
const COAST_END_MS = 1000;
/** A zona sem rolagem por este tempo: é o que faz o navegador largar uma inércia em curso. */
const FREEZE_MS = 100;
/** Uma linha da roda, nos navegadores que contam em linhas. */
const WHEEL_LINE_PX = 16;

/**
 * O cartão do painel e a ficha se arrastam pela rolagem nativa da zona (espaçador transparente + cartão). Aqui:
 * a altura de cada abertura, quem manda nela (o conteúdo, até a pessoa mexer), o recolher e quanto do
 * mapa está coberto (só o cartão). Nada re-renderiza por quadro: a cobertura vai para o CSS pelo `onCover(px, false)`
 * e só chega à página com a altura parada (`settled`). Em jsdom tudo mede 0 e nada acontece.
 */
export function useCardSheet({
  open,
  compact = false,
  initialHeight,
  holdsCoast = false,
  zoneRef,
  underRef,
  spacerRef,
  contentRef,
  onCollapse,
  onFocusLost,
  onCover,
}: {
  open: boolean;
  /** Algo se escolhe no mapa: o cartão encolhe e depois volta. */
  compact?: boolean;
  /** Estável entre renders. */
  initialHeight?: InitialHeight;
  /** A inércia de um gesto que começou acima da altura inicial, ou o teclado, para nela: só o dedo fecha. */
  holdsCoast?: boolean;
  zoneRef: RefObject<HTMLElement | null>;
  /** O que fica debaixo da janela: no cartão, o palco (o mapa e o que flutua nele); na ficha, tudo entre o header e o fim da tela. */
  underRef: RefObject<HTMLElement | null>;
  spacerRef: RefObject<HTMLElement | null>;
  /** O conteúdo, sem a folga nem a altura mínima. */
  contentRef: RefObject<HTMLElement | null>;
  onCollapse?: () => void;
  /** Fechou com o foco dentro. */
  onFocusLost?: () => void;
  onCover?: (px: number, settled: boolean) => void;
}): void {
  const height = useRef<CardHeight | null>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  const latest = useRef({ onCollapse, onFocusLost, onCover });

  // Com colunas laterais o espaçador some: não há o que arrastar.
  const measure = useCallback((): (CardLimits & { width: number }) | null => {
    const stage = spacerRef.current?.offsetHeight ?? 0;
    const content = contentRef.current;
    if (stage <= 0 || !content || content.offsetHeight <= 0) return null;
    const limits = cardLimits(
      {
        stage,
        content: content.offsetHeight,
        // Só quem conta com a dobra paga a medida dela.
        get fold() {
          return foldOf(content);
        },
        windowHeight: window.innerHeight,
      },
      initialHeight,
    );
    return { ...limits, width: content.offsetWidth };
  }, [spacerRef, contentRef, initialHeight]);

  const place = useCallback(
    (visible: number, m: CardLimits) => {
      const zone = zoneRef.current;
      const h = height.current;
      if (!zone || !h) return;
      if (Math.abs(zone.scrollTop - visible) > 1) zone.scrollTop = visible;
      h.visible = visible;
      h.stage = m.stage;
    },
    [zoneRef],
  );

  const noteUserMove = useCallback((m: CardLimits): boolean => {
    const top = zoneRef.current?.scrollTop ?? 0;
    const h = height.current;
    if (!h || !isUserMove(h, { top, ...m })) return false;
    h.visible = Math.min(top, m.max);
    h.moved = true;
    h.beforePick = null;
    return true;
  }, [zoneRef]);

  const paint = useCallback(
    (h: CardHeight, m: CardLimits & { width: number }, settled: boolean) => {
      setHeadTuck(contentRef.current, headTuck(h.visible, m, m.width));
      latest.current.onCover?.(cardCover(h.visible, m.stage, m.width), settled);
    },
    [contentRef],
  );

  // Na fase de layout de todo commit e quando o conteúdo ou o palco mudam de tamanho: ao girar, o mapa
  // se enquadra junto com o canvas e já precisa saber quanto está coberto.
  const sync = useCallback(() => {
    const h = height.current;
    if (!h) return;
    const m = measure();
    if (!m) {
      // A ficha vira coluna sem fechar: de volta, é como se abrisse de novo.
      Object.assign(h, unplaced());
      setHeadTuck(contentRef.current, 0);
      latest.current.onCover?.(0, true);
      return;
    }
    const resized = m.stage !== h.stage;
    noteUserMove(m);
    if (resized) h.beforePick = refitBeforePick(h, m.stage);
    place(nextHeight(h, m), m);
    const settled = resized || settleTimer.current === undefined;
    paint(h, m, settled);
  }, [measure, noteUserMove, paint, place, contentRef]);

  useLayoutEffect(() => {
    latest.current = { onCollapse, onFocusLost, onCover };
  });

  const hadFocus = useRef(false);
  useLayoutEffect(() => {
    if (!open) {
      if (hadFocus.current) latest.current.onFocusLost?.();
      hadFocus.current = false;
      return;
    }
    const zone = zoneRef.current;
    const content = contentRef.current;
    height.current = unplaced();
    return () => {
      // Ainda nesta fase: escondido o cartão, o navegador só solta o foco no quadro seguinte.
      hadFocus.current = !!zone?.contains(document.activeElement);
      height.current = null;
      window.clearTimeout(settleTimer.current);
      settleTimer.current = undefined;
      // A coluna em que o painel pode virar começa do topo.
      if (zone) zone.scrollTop = 0;
      setHeadTuck(content, 0);
    };
  }, [open, zoneRef, contentRef]);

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
    const passive = { passive: true } as const;
    let frame = 0;
    let interacted = false;
    let pressedInside = false;
    let tabbing = false;
    const wheelBurst = createWheelBurst();
    let gesture: { start: number; lifted: number | null } | null = null;
    let lastCoast = 0;
    let wheelGesture = { start: 0, last: -Infinity };
    let freezeTimer: number | undefined;
    const isPlaced = () => (height.current?.stage ?? 0) > 0;
    const isInside = (e: Event) => e.target instanceof Node && zone.contains(e.target);
    const isUnder = (e: Event) => e.target instanceof Node && !!underRef.current?.contains(e.target);
    const interact = () => {
      interacted = true;
    };
    const onPointerDown = (e: Event) => {
      tabbing = false;
      pressedInside = isInside(e);
      if (pressedInside) interact();
    };
    // O cartão que encolhe ou cresce no pointerup muda o que está debaixo do dedo, e o mousedown e o click
    // do mesmo toque cairiam ali: num botão de canto do mapa, ou num controle do cartão que acabou de
    // aparecer.
    const onGhostPress = (e: MouseEvent) => {
      if (isPlaced() && pressedInside !== isInside(e)) claimEvent(e);
    };
    // O cartão desce de baixo do ponteiro e o resto do gesto da roda cairia no canvas, dando zoom: o
    // gesto que começou no cartão segue sendo dele.
    const onWheel = (e: WheelEvent) => {
      if (!isPlaced()) return;
      const px = wheelPx(e, zone);
      if (isInside(e)) {
        const isNew = e.timeStamp - wheelGesture.last > WHEEL_GAP_MS;
        if (isNew) unfreeze();
        wheelGesture = { start: isNew ? zone.scrollTop : wheelGesture.start, last: e.timeStamp };
        gesture = { start: wheelGesture.start, lifted: Infinity };
        lastCoast = performance.now();
        wheelBurst.onCard(e.timeStamp, px);
        interact();
        if (holdWheel(px, floorNow())) claimEvent(e);
        return;
      }
      if (!isUnder(e) || !wheelBurst.follows(e.timeStamp, px)) return;
      claimEvent(e);
      wheelGesture.last = e.timeStamp;
      const floor = floorNow();
      if (!e.ctrlKey) zone.scrollTop = Math.max(floor ?? 0, zone.scrollTop + px);
      holdWheel(px, floor);
    };
    // No limite, a zona fica presa até a rajada acabar: depois de uma volta que ninguém cancelou, o Chrome manda
    // as seguintes sem deixar cancelar, e a ficha afundaria e voltaria a cada uma.
    const holdWheel = (px: number, floor: number | null): boolean => {
      if (floor === null) return false;
      if (px > 0) unfreeze();
      if (px > 0 || zone.scrollTop > floor + 1) return false;
      freeze(WHEEL_GAP_MS);
      return px < 0;
    };
    // O nó tocado pode sair da página no meio do gesto, e aí o fim do toque só chega nele.
    let stopListeningTouched = () => {};
    const onTouchStart = (e: TouchEvent) => {
      if (!isInside(e)) return;
      unfreeze();
      if (e.touches.length !== 1) return;
      gesture = { start: zone.scrollTop, lifted: null };
      stopListeningTouched();
      const touched = e.target as Node;
      touched.addEventListener("touchend", onTouchEnd, passive);
      touched.addEventListener("touchcancel", onTouchEnd, passive);
      stopListeningTouched = () => {
        touched.removeEventListener("touchend", onTouchEnd);
        touched.removeEventListener("touchcancel", onTouchEnd);
      };
    };
    const onTouchEnd = (e: Event) => {
      if ((e as TouchEvent).touches.length > 0) return;
      stopListeningTouched();
      if (gesture?.lifted !== null) return;
      gesture.lifted = zone.scrollTop;
      lastCoast = performance.now();
    };
    const floorNow = (m?: CardLimits | null) => {
      if (!holdsCoast || !gesture) return null;
      const limits = m ?? measure();
      return limits ? coastFloor({ ...gesture, initial: limits.initial }) : null;
    };
    const freeze = (ms: number) => {
      zone.style.overflowY = "hidden";
      window.clearTimeout(freezeTimer);
      freezeTimer = window.setTimeout(unfreeze, ms);
    };
    const unfreeze = () => {
      window.clearTimeout(freezeTimer);
      zone.style.overflowY = "";
    };
    const onKeyDown = (e: KeyboardEvent) => {
      tabbing = e.key === "Tab";
      gesture = null;
      if (isInside(e)) interact();
      // Com o foco no body o navegador também rola a janela: vale a tecla onde quer que caia.
      const h = height.current;
      if (!holdsCoast || !h || !isPlaced() || !scrollsUp(e)) return;
      gesture = { start: Infinity, lifted: h.visible };
      lastCoast = performance.now();
      const floor = floorNow();
      if (floor !== null && zone.scrollTop <= floor + 1) freeze(FREEZE_MS);
    };
    // Tab: o navegador centraliza quem ganha o foco, e o cartão saltaria até o header.
    const onFocusIn = (e: FocusEvent) => {
      const h = height.current;
      if (!tabbing || !h || !isPlaced() || !(e.target instanceof HTMLElement)) return;
      tabbing = false;
      const focused = e.target;
      const before = h.visible;
      requestAnimationFrame(() => {
        if (height.current !== h || document.activeElement !== focused) return;
        const offset = zone.scrollTop - zone.getBoundingClientRect().top;
        const box = focused.getBoundingClientRect();
        zone.scrollTop = nearestScroll(
          {
            top: before,
            height: zone.clientHeight,
            paddingBottom: parseFloat(getComputedStyle(zone).scrollPaddingBottom) || 0,
          },
          { top: box.top + offset, bottom: box.bottom + offset },
        );
      });
    };
    const onFrame = () => {
      frame = 0;
      // O que rolar depois da inércia (leitor de tela) não é dela.
      const now = performance.now();
      if (gesture && gesture.lifted !== null && now - lastCoast > COAST_END_MS) gesture = null;
      lastCoast = now;
      const m = measure();
      const h = height.current;
      if (!m || !h) return;
      if (m.stage !== h.stage) {
        sync();
        return;
      }
      const previous = h.visible;
      const movedNow = noteUserMove(m);
      const floor = floorNow(m);
      if (floor !== null && coastLands({ visible: h.visible, previous, floor })) {
        place(floor, m);
        freeze(gesture?.lifted === Infinity ? WHEEL_GAP_MS : FREEZE_MS);
      }
      // Um commit entre a rolagem e este quadro já pode tê-la anotado: vale o `moved`.
      if (h.moved && h.beforePick === null && shouldCollapse({ visible: h.visible, interacted })) {
        swallowWheelBurst(wheelBurst, zone, isUnder);
        latest.current.onCollapse?.();
        return;
      }
      // Tecnologia assistiva rola sem ponteiro, roda nem tecla.
      if (movedNow && h.visible >= CARD_MIN_VISIBLE) interact();
      paint(h, m, false);
      window.clearTimeout(settleTimer.current);
      settleTimer.current = window.setTimeout(() => {
        settleTimer.current = undefined;
        sync();
      }, SETTLE_MS);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(onFrame);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(zone);
    if (contentRef.current) observer.observe(contentRef.current);
    zone.addEventListener("scroll", onScroll, passive);
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    zone.addEventListener("focusin", onFocusIn);
    window.addEventListener("keydown", onKeyDown, { capture: true, passive: true });
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    if (holdsCoast) {
      window.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
      window.addEventListener("touchend", onTouchEnd, { capture: true, passive: true });
      window.addEventListener("touchcancel", onTouchEnd, { capture: true, passive: true });
    }
    const stopListeningPress = listenPress(onGhostPress);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      zone.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel, true);
      zone.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("touchstart", onTouchStart, true);
      window.removeEventListener("touchend", onTouchEnd, true);
      window.removeEventListener("touchcancel", onTouchEnd, true);
      stopListeningTouched();
      unfreeze();
      stopListeningPress();
    };
  }, [open, holdsCoast, zoneRef, underRef, contentRef, measure, noteUserMove, paint, place, sync]);
}

const unplaced = (): CardHeight => ({ visible: 0, stage: 0, moved: false, beforePick: null });

/** Até onde vai o que o cartão mostra ao abrir. */
function foldOf(content: HTMLElement): number {
  const below = content.querySelector("[data-panel-below]:not(:empty)");
  if (!below) return content.offsetHeight;
  return Math.round(below.getBoundingClientRect().top - content.getBoundingClientRect().top);
}

/** Na cabeça, e não na zona: trocar a variável recalcula o estilo de tudo que está abaixo dela. */
function setHeadTuck(content: HTMLElement | null, px: number) {
  const head = content?.querySelector<HTMLElement>("[data-panel-head]");
  const value = px > 0 ? `${px}px` : "";
  if (!head || head.style.getPropertyValue("--head-tuck") === value) return;
  if (value) head.style.setProperty("--head-tuck", value);
  else head.style.removeProperty("--head-tuck");
}

/** Enter, letras e o resto não rolam; Tab rola pelo foco. */
const scrollsUp = (e: KeyboardEvent): boolean =>
  e.key === "Home" || e.key === "PageUp" || e.key === "ArrowUp" || (e.key === " " && e.shiftKey);

const wheelPx = (e: WheelEvent, zone: HTMLElement) => {
  if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) return e.deltaY * WHEEL_LINE_PX;
  if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) return e.deltaY * zone.clientHeight;
  return e.deltaY;
};

/** Recolhido pela roda: o fim do gesto, já sem cartão, também não é do mapa. */
function swallowWheelBurst(
  burst: ReturnType<typeof createWheelBurst>,
  zone: HTMLElement,
  isUnder: (e: Event) => boolean,
) {
  const swallow = (e: WheelEvent) => {
    if (isUnder(e) && burst.follows(e.timeStamp, wheelPx(e, zone))) claimEvent(e);
  };
  window.addEventListener("wheel", swallow, { capture: true, passive: false });
  window.setTimeout(() => window.removeEventListener("wheel", swallow, true), WHEEL_BURST_MS);
}
