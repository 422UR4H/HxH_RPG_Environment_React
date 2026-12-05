import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { claimEvent, listenPress } from "../../utils/ghostPress";
import { prefersReducedMotion } from "../../utils/prefersReducedMotion";
import {
  afterPick,
  cardCover,
  cardLimits,
  coastFloor,
  coastAction,
  coastLands,
  coastVelocity,
  closeSpeedAt,
  CARD_FLING_CLOSE_SPEED,
  CARD_MIN_VISIBLE,
  compactVisible,
  createWheelBurst,
  headTuck,
  isUserMove,
  nearestScroll,
  nextHeight,
  refitBeforePick,
  releaseVelocity,
  glideAt,
  glideDuration,
  sheetMotionAt,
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
/**
 * A rolagem nativa parada ao passar a ficha à descida, até o `data-closing` (o commit que fecha) a manter parada pelo
 * CSS. O `onCollapse` precisa fechar: a descida vai até 0 de qualquer jeito.
 */
const HANDOFF_FREEZE_MS = 500;
/** Um quadro a 60 Hz: o que a descida de um gesto avança no primeiro quadro, quando não se mediu o quadro da tela. */
const FIRST_FRAME_MS = 16;
/** O quadro mais curto que se aceita medir (uma tela de 240 Hz): menos que isso é ruído do relógio. */
const MIN_FRAME_MS = 4;
/** O mais que um quadro adianta o movimento: o que ficou parado numa trava longa não pula. */
const MAX_FRAME_MS = 34;
/** Uma linha da roda, nos navegadores que contam em linhas. */
const WHEEL_LINE_PX = 16;
/** O passo da seta do teclado no Chrome. */
const KEY_LINE_PX = 40;
/** Quanto da janela uma página do teclado rola no Chrome. */
const KEY_PAGE_RATIO = 0.875;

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
  collapseAfterDescent = false,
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
  /**
   * A ficha: a inércia do dedo é do navegador, com dois ímãs (`coastAction`): perto da altura inicial ela termina
   * exatamente nela, sem passar e voltar; abaixo do ímã do fechar, fecha continuando o movimento. A roda e o teclado
   * param na inicial. Com o dedo na tela, desce e fecha abaixo do mínimo.
   */
  holdsCoast?: boolean;
  /**
   * O cartão: recolhido pelo gesto, a página só fica sabendo (`onCollapse`) no fim da descida. O render dela ao fechar é
   * uma tarefa longa (~67 ms medidos no headless) que parava a descida no meio; no fim, ele cai com o cartão já
   * escondido. Enquanto desce, a zona leva o `data-closing` pela mão (sem toque, sem rolagem nativa).
   */
  collapseAfterDescent?: boolean;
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
}): { shown: boolean } {
  const height = useRef<CardHeight | null>(null);
  /** A subida ou a descida em curso: quem escreve o `scrollTop` enquanto ela dura. */
  const motion = useRef<{ kind: MotionKind; frame: number; takeOver?: boolean; frozen?: boolean } | null>(null);
  /** Desmontando: nada começa nem termina animação (o `onCover`/`onFocusLost` cairiam numa página que sai). */
  const unmounting = useRef(false);
  /** O recolher veio do gesto da pessoa: a descida o continua, sem hesitar. */
  const collapsedByGesture = useRef(false);
  /** A velocidade (px/ms) com que o gesto descia ao recolher: a descida parte dela. */
  const handoffVelocity = useRef<number | undefined>(undefined);
  /** O recolher pelo gesto que a página só recebe no fim da descida (`collapseAfterDescent`). */
  const pendingCollapse = useRef(false);
  /** O quadro em que ele sai: o seguinte ao que chegou a 0, para o 0 ser pintado antes do render da página. */
  const collapseFrame = useRef(0);
  /** Para a rolagem nativa por um tempo (o `freeze` do efeito dos gestos, com o timer dele). */
  const freezeZone = useRef<(ms: number) => void>(() => {});
  // `shown`: aberto, ou ainda descendo. A decisão de descer é tomada na renderização em que `open` vira falso,
  // para a zona não sumir (e perder a rolagem) nesse commit.
  const [closing, setClosing] = useState(false);
  const [previousOpen, setPreviousOpen] = useState(open);
  if (previousOpen !== open) {
    setPreviousOpen(open);
    setClosing(!open && (height.current?.visible ?? 0) > 0 && !prefersReducedMotion());
  }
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

  const stopMotion = useCallback(() => {
    if (motion.current) cancelAnimationFrame(motion.current.frame);
    if (motion.current?.takeOver || motion.current?.frozen) zoneRef.current?.style.removeProperty("overflow-y");
    motion.current = null;
  }, [zoneRef]);

  const syncRef = useRef<() => void>(() => {});
  const hadFocus = useRef(false);
  /** A descida do gesto terminou (ou não pode seguir): a página fecha agora. */
  const deliverCollapse = useCallback(() => {
    cancelAnimationFrame(collapseFrame.current);
    if (!pendingCollapse.current) return;
    pendingCollapse.current = false;
    zoneRef.current?.removeAttribute("data-closing");
    latest.current.onCollapse?.();
  }, [zoneRef]);
  const endClosing = useCallback(() => {
    motion.current = null;
    height.current = null;
    window.clearTimeout(settleTimer.current);
    settleTimer.current = undefined;
    if (zoneRef.current) zoneRef.current.scrollTop = 0;
    setHeadTuck(contentRef.current, 0);
    latest.current.onCover?.(0, true);
    setClosing(false);
    if (hadFocus.current) latest.current.onFocusLost?.();
    hadFocus.current = false;
    if (pendingCollapse.current) collapseFrame.current = requestAnimationFrame(deliverCollapse);
  }, [zoneRef, contentRef, deliverCollapse]);

  // A altura é o `scrollTop`: animar é escrevê-lo a cada quadro, com `place` e `paint` como a rolagem do dedo,
  // para `isUserMove` não contar o movimento como gesto e a cobertura (dicas, círculo) subir junto. O relógio só
  // começa no primeiro quadro: o que se vê antes dele é a altura de partida, sem tranco.
  // `settle`: a inércia de um gesto, freando até parar na altura inicial (a rolagem nativa fica parada enquanto dura).
  // `now`: o primeiro quadro é este (quem chama já está num quadro): o congelamento e o primeiro passo vão no mesmo
  // commit, sem um quadro parado entre a inércia nativa e a animação (a "tremida").
  const startMotion = useCallback(
    (kind: MotionKind, h: CardHeight, from: number, velocity?: number, now?: number, frameMs = FIRST_FRAME_MS) => {
      cancelAnimationFrame(motion.current?.frame ?? 0);
      const current: NonNullable<typeof motion.current> = { kind, frame: 0 };
      const continuing = kind === "settle" || (kind === "close" && collapsedByGesture.current);
      let speed = kind === "close" ? (continuing ? handoffVelocity.current : undefined) : velocity;
      collapsedByGesture.current = false;
      handoffVelocity.current = undefined;
      let start = from;
      let duration = 0;
      motion.current = current;
      if (kind === "settle" && zoneRef.current) {
        // Para a inércia nativa já: daqui em diante só esta animação mexe na rolagem.
        zoneRef.current.style.overflowY = "hidden";
        current.frozen = true;
      }
      let elapsed = 0;
      let last: number | undefined;
      let lastMeasure: (CardLimits & { width: number }) | null = measure();
      const tick = (now: number) => {
        if (motion.current !== current) return;
        if (unmounting.current) {
          motion.current = null;
          return;
        }
        // Um quadro longo (o conteúdo do cartão montando) não engole a subida: avança no máximo isto.
        elapsed += Math.min(Math.max(0, now - (last ?? now)), MAX_FRAME_MS);
        // Descendo, o conteúdo pode ter mudado no mesmo commit que fechou (rascunho enviado): sem medida nova, vale a última.
        const m = measure() ?? (kind === "close" ? lastMeasure : null);
        lastMeasure = m;
        if (!m || height.current !== h) {
          if (kind === "close") endClosing();
          else stopMotion();
          return;
        }
        const first = last === undefined;
        last = now;
        const top = zoneRef.current?.scrollTop ?? start;
        // O dedo ainda na tela (ou a inércia, até parar) já levou a rolagem além do ponto lido: parte do que se vê agora.
        if (continuing && first) {
          start = top;
          // O gesto já estava em movimento: o primeiro quadro conta como um quadro de descida (o da tela), não como parado.
          elapsed = frameMs;
          if (kind === "settle") duration = glideDuration(Math.max(0, start - m.initial), speed ?? 0);
        }
        // O alvo é relido a cada quadro: conteúdo que cresce ou cartão que encolhe durante a subida.
        const to = kind === "open" ? nextHeight(h, m) : kind === "settle" ? m.initial : 0;
        // Continuando um gesto, o que a inércia nativa ainda andou além do previsto não volta: se ela já passou da
        // inicial antes de parar, a ficha para onde está (abaixo da linha, sem voltar e sem fechar).
        const at = () =>
          kind === "settle"
            ? glideAt(start, to, elapsed, speed ?? 0, duration)
            : sheetMotionAt(start, to, elapsed, kind, continuing, speed);
        let planned = at();
        // Fechando, a rolagem nativa (o resto do arraste) passou à frente da curva: a descida recomeça de onde ela
        // está, em vez de esperar a curva alcançá-la parada.
        if (kind === "close" && continuing && top < planned) {
          // Na velocidade que a descida já tinha, não na do gesto (que podia ser 0: um soluço no começo).
          speed = closeSpeedAt(start, to, elapsed - frameMs, speed ?? 0);
          start = top;
          elapsed = frameMs;
          planned = at();
        }
        const value = continuing ? Math.min(planned, top) : planned;
        place(value, m);
        // Na inicial ou menos de 1 px abaixo dela (`scrollTop` fracionário): para onde está, sem voltar.
        const done = kind === "settle" ? value <= to : value === to;
        paint(h, m, done && kind !== "close");
        // A pessoa tocou antes de o cartão chegar ao mínimo: segue até lá e só então é dela (abaixo dele, o toque
        // recolheria o cartão que acabou de abrir).
        if (current.takeOver && value >= CARD_MIN_VISIBLE) {
          motion.current = null;
          h.moved = true;
          h.beforePick = null;
          zoneRef.current?.style.removeProperty("overflow-y");
          return;
        }
        if (!done) {
          current.frame = requestAnimationFrame(tick);
        } else if (kind === "close") {
          endClosing();
        } else {
          stopMotion();
          if (kind === "settle") {
            h.moved = true;
            // O congelamento vale um commit depois: parada no primeiro quadro, a inércia nativa ainda andaria.
            freezeZone.current(FREEZE_MS);
          }
          syncRef.current();
        }
      };
      // O fechar que continua a inércia começa no commit que fecha, sem esperar um quadro com a ficha parada.
      if (now !== undefined || (kind === "close" && continuing && speed !== undefined)) tick(now ?? performance.now());
      else current.frame = requestAnimationFrame(tick);
    },
    [measure, place, paint, endClosing, stopMotion, zoneRef],
  );

  /**
   * Recolhe pelo gesto: a descida continua dali, na velocidade que ele tinha (se se sabe), e começa já, neste quadro
   * (`now`): esperar a página fechar (um render inteiro dela, mais um quadro) deixava a ficha ou o cartão parado antes de
   * descer. O commit que fecha encontra a descida correndo e a deixa seguir.
   */
  const collapseByGesture = useCallback(
    (velocity?: number, now?: number, frameMs?: number) => {
      collapsedByGesture.current = true;
      handoffVelocity.current = velocity;
      const h = height.current;
      const zone = zoneRef.current;
      if (latest.current.onCollapse && h && zone && h.visible > 0 && !prefersReducedMotion()) {
        if (collapseAfterDescent) {
          pendingCollapse.current = true;
          zone.setAttribute("data-closing", "");
        }
        startMotion("close", h, zone.scrollTop, undefined, now ?? performance.now(), frameMs);
      }
      if (!pendingCollapse.current) latest.current.onCollapse?.();
    },
    [startMotion, zoneRef, collapseAfterDescent],
  );

  // Na fase de layout de todo commit e quando o conteúdo ou o palco mudam de tamanho: ao girar, o mapa
  // se enquadra junto com o canvas e já precisa saber quanto está coberto.
  const sync = useCallback(() => {
    const h = height.current;
    if (!h || motion.current) return;
    const m = measure();
    if (!m) {
      // A ficha vira coluna sem fechar: de volta, é como se abrisse de novo.
      Object.assign(h, unplaced());
      setHeadTuck(contentRef.current, 0);
      latest.current.onCover?.(0, true);
      return;
    }
    // A primeira posição de uma abertura sobe do rodapé em vez de aparecer.
    if (h.stage === 0 && !prefersReducedMotion()) {
      place(0, m);
      paint(h, m, false);
      startMotion("open", h, 0);
      return;
    }
    const resized = m.stage !== h.stage;
    noteUserMove(m);
    if (resized) h.beforePick = refitBeforePick(h, m.stage);
    place(nextHeight(h, m), m);
    const settled = resized || settleTimer.current === undefined;
    paint(h, m, settled);
  }, [measure, noteUserMove, paint, place, contentRef, startMotion]);

  useLayoutEffect(() => {
    latest.current = { onCollapse, onFocusLost, onCover };
    syncRef.current = sync;
  });

  useLayoutEffect(() => {
    unmounting.current = false;
    return () => {
      unmounting.current = true;
    };
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      // Descendo, o foco só se perde no fim da descida.
      if (motion.current?.kind === "close") return;
      if (hadFocus.current) latest.current.onFocusLost?.();
      hadFocus.current = false;
      return;
    }
    collapsedByGesture.current = false;
    handoffVelocity.current = undefined;
    const zone = zoneRef.current;
    const content = contentRef.current;
    const sliding = height.current;
    if (sliding) {
      // Reaberto no meio da descida: sobe dali, como uma abertura nova.
      stopMotion();
      sliding.moved = false;
      sliding.beforePick = null;
      if (!prefersReducedMotion()) startMotion("open", sliding, zone?.scrollTop ?? 0);
    } else {
      height.current = unplaced();
    }
    return () => {
      // Ainda nesta fase: escondido o cartão, o navegador só solta o foco no quadro seguinte.
      hadFocus.current = !!zone?.contains(document.activeElement);
      window.clearTimeout(settleTimer.current);
      settleTimer.current = undefined;
      // A descida do gesto já corre desde o quadro em que ele recolheu: segue, sem recomeçar.
      if (motion.current?.kind === "close" && !unmounting.current) return;
      stopMotion();
      const h = height.current;
      if (zone && h && h.visible > 0 && !unmounting.current && !prefersReducedMotion()) {
        startMotion("close", h, zone.scrollTop);
        return;
      }
      height.current = null;
      // A coluna em que o painel pode virar começa do topo.
      if (zone) zone.scrollTop = 0;
      setHeadTuck(content, 0);
    };
  }, [open, zoneRef, contentRef, stopMotion, startMotion]);

  // Desmontado no meio do movimento, nada mais escreve; um recolher pelo gesto ainda chega à página.
  useEffect(
    () => () => {
      stopMotion();
      deliverCollapse();
    },
    [stopMotion, deliverCollapse],
  );

  const wasCompact = useRef(compact);
  useLayoutEffect(() => {
    const before = wasCompact.current;
    wasCompact.current = compact;
    const m = measure();
    const h = height.current;
    // Aberto já durante a escolha, o cartão nasce na altura inicial: a pessoa pediu para vê-lo.
    // Descendo pelo gesto (a página ainda não fechou), a descida é que mexe na altura.
    if (!open || before === compact || !m || !h || h.stage === 0 || motion.current?.kind === "close") return;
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
    /** A rajada da roda em curso: começou em `start`. */
    let gesture: { start: number; lifted: number | null } | null = null;
    /**
     * O toque em curso ou a inércia dele: onde começou, os pontos do dedo, onde soltou, a velocidade do dedo ao soltar
     * e os quadros da inércia (a velocidade dela, depois de dois quadros).
     */
    let coast: {
      start: number;
      samples: { t: number; y: number }[];
      lifted: number | null;
      released: number;
      /** A zona rolou durante o toque: só então o soltar decide algo (um gesto comido por um controle não decide). */
      scrolled: boolean;
      /** Para onde o dedo andou por último. */
      going?: "down" | "up";
      /** O cartão, solto com o dedo descendo rápido: fecha assim que a zona descer (o soltar ou um quadro). */
      flung?: boolean;
    } | null = null;
    /** Os últimos quadros da rolagem (do dedo ou, depois de soltar, só da inércia): a velocidade dela. */
    let recent: { t: number; top: number }[] = [];
    let lastCoast = 0;
    let wheelGesture = { start: 0, last: -Infinity };
    let freezeTimer: number | undefined;
    const isPlaced = () => (height.current?.stage ?? 0) > 0;
    const isInside = (e: Event) => e.target instanceof Node && zone.contains(e.target);
    const isUnder = (e: Event) => e.target instanceof Node && !!underRef.current?.contains(e.target);
    const interact = () => {
      interacted = true;
    };
    // A pessoa pôs a mão no cartão que sobe: a animação para onde está e a rolagem nativa segue dela.
    const interrupt = (e: Event) => {
      const h = height.current;
      if (!h || !isInside(e)) return;
      // A ficha freando até a inicial: a mão a segura onde está.
      if (motion.current?.kind === "settle") {
        stopMotion();
        return;
      }
      if (motion.current?.kind !== "open") return;
      if (h.visible < CARD_MIN_VISIBLE) {
        motion.current.takeOver = true;
        // Até lá o dedo não rola nada: a animação ainda escreve a rolagem.
        zone.style.overflowY = "hidden";
        return;
      }
      stopMotion();
      h.moved = true;
      h.beforePick = null;
    };
    const onPointerDown = (e: Event) => {
      interrupt(e);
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
      interrupt(e);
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
      interrupt(e);
      // Um toque fora (no mapa) não para a inércia da ficha nem a tira dos ímãs: o `coast` segue.
      if (!isInside(e)) return;
      unfreeze();
      gesture = null;
      coast = null;
      if (e.touches.length !== 1) return;
      coast = {
        start: zone.scrollTop,
        samples: [{ t: e.timeStamp, y: e.touches[0].clientY }],
        lifted: null,
        released: 0,
        scrolled: false,
      };
      stopListeningTouched();
      const touched = e.target as Node;
      touched.addEventListener("touchend", onTouchEnd, passive);
      touched.addEventListener("touchcancel", onTouchEnd, passive);
      stopListeningTouched = () => {
        touched.removeEventListener("touchend", onTouchEnd);
        touched.removeEventListener("touchcancel", onTouchEnd);
      };
    };
    // Os pontos do dedo: a velocidade ao soltar diz até onde a inércia iria.
    const onTouchMove = (e: TouchEvent) => {
      if (!coast || coast.lifted !== null || e.touches.length !== 1) return;
      const samples = coast.samples;
      const y = e.touches[0].clientY;
      const dy = y - samples[samples.length - 1].y;
      if (dy !== 0) coast.going = dy > 0 ? "down" : "up";
      samples.push({ t: e.timeStamp, y });
      while (samples.length > 2 && e.timeStamp - samples[1].t > RELEASE_HISTORY_MS) samples.shift();
    };
    // A rolagem nativa corre no compositor: o JS só a vê depois de andar. A inércia é do navegador; o código só entra
    // quando a ficha chega a um ímã (`coastAction`), aqui ou a cada quadro dela (`onFrame`), e nunca a puxa de volta.
    const onTouchEnd = (e: Event) => {
      if ((e as TouchEvent).touches.length > 0) return;
      stopListeningTouched();
      if (!coast || coast.lifted !== null) return;
      coast.lifted = zone.scrollTop;
      lastCoast = performance.now();
      const frameMs = frameGap(recent);
      // A velocidade da inércia sai só dos quadros dela (o primeiro ainda traz o resto do arraste).
      recent = [];
      const h = height.current;
      const m = measure();
      if (!h || !m) return;
      // O navegador não lança inércia de um toque cancelado.
      coast.released = e.type === "touchcancel" ? 0 : releaseVelocity(coast.samples, e.timeStamp);
      // O dedo andou mas a zona não rolou (um controle comeu o gesto): nada a decidir; se ela rolar depois, os quadros
      // decidem.
      // O cartão arremessado para baixo fecha, continuando do dedo; devagar ou subindo, a inércia é do navegador.
      if (!holdsCoast) coast.flung = coast.released >= CARD_FLING_CLOSE_SPEED;
      if (!coast.scrolled && Math.abs(coast.lifted - coast.start) < 1) return;
      if (!holdsCoast) {
        // O compositor já rolou com o dedo: fecha no soltar. Senão, no primeiro quadro em que a zona descer (`onFrame`).
        if (coast.lifted < coast.start) closeFlung(h, coast.released, performance.now(), frameMs);
        return;
      }
      ruleCoast(h, m, coast.lifted, coast.released, coast.going);
    };
    /** Fecha o cartão arremessado para baixo, continuando do dedo (ou da inércia que ele soltou). */
    const closeFlung = (h: CardHeight, velocity: number, now: number, frameMs?: number) => {
      if (!coast?.flung || !latest.current.onCollapse || motion.current || h.beforePick !== null) return false;
      coast = null;
      h.moved = true;
      freeze(HANDOFF_FREEZE_MS);
      collapseByGesture(velocity, now, frameMs);
      return true;
    };
    /**
     * Aplica o ímã em que a ficha está, se algum. `now`: chamado de um quadro (a animação começa nele). Devolve se
     * o código assumiu a inércia.
     */
    const ruleCoast = (
      h: CardHeight,
      m: CardLimits & { width: number },
      top: number,
      velocity: number,
      going: "down" | "up" | undefined,
      now?: number,
      frameMs?: number,
    ): boolean => {
      // Só a ficha tem ímãs; subindo do rodapé (a mão tomou a abertura) ou durante a escolha no mapa, nada a decidir.
      if (!holdsCoast || !coast || motion.current || h.beforePick !== null) return false;
      const action = coastAction({ start: coast.start, top, velocity, initial: m.initial, going });
      // Sem quem feche, a ficha fica onde a inércia a deixar.
      if (action === "native" || (action === "close" && !latest.current.onCollapse)) return false;
      coast = null;
      h.moved = true;
      h.beforePick = null;
      if (action === "close") {
        // A rolagem nativa para: daqui só a descida mexe (o `data-closing` a mantém parada depois).
        freeze(HANDOFF_FREEZE_MS);
        collapseByGesture(velocity, now, frameMs);
        return true;
      }
      if (prefersReducedMotion()) {
        freeze(FREEZE_MS);
        // A inércia pode já estar abaixo do que o JS leu: nunca a sobe de volta.
        place(Math.min(m.initial, zone.scrollTop), m);
        paint(h, m, false);
        return true;
      }
      startMotion("settle", h, top, velocity, now, frameMs);
      return true;
    };
    // Só a roda: o dedo é decidido ao soltar, e a tecla rola daqui.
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
    freezeZone.current = freeze;
    const onKeyDown = (e: KeyboardEvent) => {
      if (scrollKeys.has(e.key)) interrupt(e);
      tabbing = e.key === "Tab";
      gesture = null;
      coast = null;
      if (isInside(e)) interact();
      const h = height.current;
      if (!holdsCoast || !h || !isPlaced() || !scrollsUp(e) || !scrollsZone(e, zone)) return;
      const m = measure();
      if (!m) return;
      // O navegador rolaria no compositor e o JS só veria depois de passar do limite: a tecla rola daqui, até ele.
      // O limite é a altura inicial, ou onde a ficha já estava, se mais baixa.
      const floor = coastFloor({ start: Infinity, lifted: h.visible, initial: m.initial }) ?? 0;
      e.preventDefault();
      const target = Math.max(floor, zone.scrollTop - keyStep(e, zone));
      if (target < zone.scrollTop - 1) scrollZone(zone, target);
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
      if (now - lastCoast > COAST_END_MS) {
        if (gesture && gesture.lifted !== null) gesture = null;
        if (coast && coast.lifted !== null) coast = null;
      }
      lastCoast = now;
      // Descendo pelo gesto: quem rola é a descida.
      if (motion.current?.kind === "close") return;
      const m = measure();
      const h = height.current;
      if (!m || !h) return;
      if (m.stage !== h.stage) {
        sync();
        return;
      }
      const previous = h.visible;
      const movedNow = noteUserMove(m);
      recent.push({ t: now, top: h.visible });
      if (recent.length > 4) recent.shift();
      if (coast && coast.lifted === null && Math.abs(zone.scrollTop - coast.start) >= 1) coast.scrolled = true;
      const frameMs = frameGap(recent);
      const floor = floorNow(m);
      if (floor !== null && coastLands({ visible: h.visible, previous, floor })) {
        place(floor, m);
        freeze(WHEEL_GAP_MS);
      }
      // A inércia solta, quadro a quadro: a velocidade dela é a dos últimos quadros (a do navegador); até ela ter dois,
      // a do dedo ao soltar (o primeiro quadro ainda traz o resto do arraste).
      // O cartão arremessado cuja zona só agora desce (o compositor rola depois do soltar).
      if (!holdsCoast && coast?.flung && coast.lifted !== null && h.visible < previous) {
        if (closeFlung(h, Math.max(coastVelocity(recent) ?? 0, coast.released), now, frameMs)) return;
      }
      if (coast && coast.lifted !== null && !motion.current) {
        const going = h.visible < previous ? "down" : h.visible > previous ? "up" : undefined;
        if (ruleCoast(h, m, h.visible, coastVelocity(recent) ?? coast.released, going, now, frameMs)) return;
      }
      // Um commit entre a rolagem e este quadro já pode tê-la anotado: vale o `moved`.
      if (h.moved && h.beforePick === null && shouldCollapse({ visible: h.visible, interacted })) {
        swallowWheelBurst(wheelBurst, zone, isUnder);
        // A descida continua o dedo (ou a inércia) na velocidade dele, já neste quadro; a rolagem nativa para.
        freeze(HANDOFF_FREEZE_MS);
        collapseByGesture(Math.max(0, coastVelocity(recent) ?? 0), now, frameMs);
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
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    window.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    window.addEventListener("touchmove", onTouchMove, { capture: true, passive: true });
    window.addEventListener("touchend", onTouchEnd, { capture: true, passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { capture: true, passive: true });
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
      window.removeEventListener("touchmove", onTouchMove, true);
      window.removeEventListener("touchend", onTouchEnd, true);
      window.removeEventListener("touchcancel", onTouchEnd, true);
      stopListeningTouched();
      unfreeze();
      stopListeningPress();
    };
  }, [
    open,
    holdsCoast,
    zoneRef,
    underRef,
    contentRef,
    measure,
    noteUserMove,
    paint,
    place,
    sync,
    stopMotion,
    startMotion,
    collapseByGesture,
  ]);
  return { shown: open || closing };
}

type MotionKind = "open" | "close" | "settle";

/** O quadro da tela, dos dois últimos quadros da rolagem (a 120 Hz, 8 ms): o primeiro passo de uma descida anda isso. */
function frameGap(frames: readonly { t: number }[]): number {
  const n = frames.length;
  if (n < 2) return FIRST_FRAME_MS;
  const gap = frames[n - 1].t - frames[n - 2].t;
  return gap >= MIN_FRAME_MS ? Math.min(gap, MAX_FRAME_MS) : FIRST_FRAME_MS;
}

/** Até onde do fim do arraste os pontos do dedo ficam guardados (a velocidade usa os últimos 100 ms). */
const RELEASE_HISTORY_MS = 150;

const scrollKeys = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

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

/** Quem já usa a tecla para si: campos, o Espaço de um controle, as setas e o Home de um widget composto. */
const KEY_FIELDS = "input, textarea, select, [contenteditable]:not([contenteditable=false])";
const SPACE_CONTROLS = "button, a[href], summary, [role=button], [role=checkbox], [role=switch], [role=tab], [role=option]";
const KEY_WIDGETS =
  "[role=listbox], [role=menu], [role=radiogroup], [role=slider], [role=spinbutton], [role=tablist], [role=tree], [role=grid], [role=combobox]";

/**
 * A tecla rolaria a ficha: o foco dentro dela, num lugar que não usa a tecla para si, ou em lugar nenhum (o navegador
 * rola o que foi tocado por último). Cancelar a tecla com o foco no `body` é inofensivo: com a folha aberta no
 * empilhado, o véu cobre o resto e não há outra rolagem por trás para ela.
 */
function scrollsZone(e: KeyboardEvent, zone: HTMLElement): boolean {
  const target = e.target;
  if (target === document.body || target === document.documentElement) return true;
  if (!(target instanceof HTMLElement) || !zone.contains(target)) return false;
  if (target.closest(KEY_FIELDS) || target.closest(KEY_WIDGETS)) return false;
  return !(e.key === " " && target.closest(SPACE_CONTROLS));
}

/** Quanto a tecla desce a ficha, nos passos do Chrome. */
const keyStep = (e: KeyboardEvent, zone: HTMLElement): number =>
  e.key === "Home" ? Infinity : e.key === "ArrowUp" ? KEY_LINE_PX : zone.clientHeight * KEY_PAGE_RATIO;

/** Rola a ficha até `top`, macio como a tecla rolaria (o compositor anima até o alvo exato, sem passar dele). */
function scrollZone(zone: HTMLElement, top: number) {
  if (typeof zone.scrollTo !== "function") {
    zone.scrollTop = top;
    return;
  }
  zone.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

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
