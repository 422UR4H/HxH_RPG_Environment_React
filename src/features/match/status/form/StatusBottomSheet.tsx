import { useRef, useState, type AnimationEvent, type PointerEvent, type ReactNode } from "react";
import styled, { css } from "styled-components";
import { releaseVelocity } from "../../../../components/templates/cardSheet";
import { useClosingFallback } from "../../../../hooks/useClosingFallback";
import {
  MOTION_CLOSE_MS, MOTION_FALLBACK_MS, MOTION_OPEN_EASING, MOTION_OPEN_MS, slideBottomMotion, type MotionPhase,
} from "../../../../styles/motion";
import { alpha, colors } from "../../../../styles/tokens";
import { prefersReducedMotion } from "../../../../utils/prefersReducedMotion";
import { SHEET_BORDER, SHEET_PADDING } from "./closePlacement";
import { dragDismisses } from "./dragDismiss";
import { sheetBehind, sheetFrame } from "./sheetFrame";
import { useStatusBehind } from "./statusStack";
import { ScrollBody, SheetScrim } from "./StatusLayer";
import { useBackSurfaceTop } from "./useBackSurfaceTop";

type Props = {
  label: string;
  /** O título, logo abaixo da alça (faz parte da área de arrastar, salvo em `titleScrolls`). */
  title: ReactNode;
  /**
   * Celular deitado: o título vai para dentro do corpo e rola com a lista; a área de arrastar fica só a alça.
   * Um só título no DOM, posto conforme o layout.
   */
  titleScrolls?: boolean;
  /** Sobe de baixo ao montar. Desligado quando ela volta a aparecer (Voltar do formulário). */
  animateIn?: boolean;
  /** Chamado ao fim da saída (arrastou para baixo ou tocou no véu). */
  onDismiss: () => void;
  children: ReactNode;
};

type Drag = { id: number; startY: number; offset: number; samples: { t: number; y: number }[] };

/** Quanto do fim do arraste a velocidade considera (a janela de `releaseVelocity`). */
const SAMPLE_WINDOW_MS = 100;
const CORNER_RADIUS = 22;

/**
 * A lista de status em bottom sheet (folha: celular e tablet em pé, celular deitado). Sobe de baixo com o
 * movimento de `motion.ts`; sem X. Fecha arrastando a alça/cabeçalho para baixo (passou de 25% da altura ou soltou
 * num arremesso, `dragDismisses`) ou tocando no véu. Só a alça e o cabeçalho arrastam (`touch-action: none`); a
 * lista continua rolando com o dedo. O arraste anda em `translate` e as animações em `transform`: as duas se
 * somam, então a saída continua de onde o dedo soltou.
 */
export default function StatusBottomSheet({ label, title, titleScrolls = false, animateIn = true, onDismiss, children }: Props) {
  const [phase, setPhase] = useState<MotionPhase>(() => (animateIn && !prefersReducedMotion() ? "enter" : null));
  const sheetRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const done = useRef(false);
  const closing = phase === "exit";
  const backTop = useBackSurfaceTop(true);
  const behind = useStatusBehind();

  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDismiss();
  };
  const dismiss = () => {
    if (closing) return;
    if (prefersReducedMotion()) finish();
    else setPhase("exit");
  };
  useClosingFallback(closing, finish, MOTION_CLOSE_MS + MOTION_FALLBACK_MS);
  useClosingFallback(phase === "enter", () => setPhase(null), MOTION_OPEN_MS + MOTION_FALLBACK_MS);
  const onAnimationEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (closing) finish();
    else setPhase(null);
  };

  // Escrito direto no elemento: o arraste não re-renderiza a lista a cada quadro.
  const placeAt = (offset: number, transition = "none") => {
    const el = sheetRef.current;
    if (!el) return;
    el.style.transition = transition;
    el.style.translate = offset > 0 ? `0 ${offset}px` : "";
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (closing || drag.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag.current = { id: e.pointerId, startY: e.clientY, offset: 0, samples: [{ t: performance.now(), y: e.clientY }] };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    placeAt(0);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const t = performance.now();
    d.offset = Math.max(0, e.clientY - d.startY);
    d.samples.push({ t, y: e.clientY });
    while (d.samples.length > 2 && t - d.samples[0].t > SAMPLE_WINDOW_MS) d.samples.shift();
    placeAt(d.offset);
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    const height = sheetRef.current?.offsetHeight ?? 0;
    const velocity = releaseVelocity(d.samples, performance.now());
    if (!cancelled && dragDismisses({ offset: d.offset, height, velocity })) dismiss();
    else placeAt(0, prefersReducedMotion() ? "none" : `translate ${MOTION_OPEN_MS}ms ${MOTION_OPEN_EASING}`);
  };

  return (
    <>
      <SheetScrim $behind={behind} onClick={dismiss} />
      <Sheet
        ref={sheetRef}
        role="dialog"
        aria-label={label}
        style={backTop}
        $phase={phase}
        $behind={behind}
        // Saindo, ou atrás da ficha: fora do Tab, do leitor de tela e do toque.
        inert={closing || behind}
        onAnimationEnd={onAnimationEnd}
      >
        <DragZone
          data-drag-zone
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => endDrag(e, false)}
          onPointerCancel={(e) => endDrag(e, true)}
        >
          <Handle aria-hidden />
          {!titleScrolls && title}
        </DragZone>
        <ScrollBody>
          {titleScrolls && title}
          {children}
        </ScrollBody>
      </Sheet>
    </>
  );
}

const Sheet = styled.div<{ $phase: MotionPhase; $behind: boolean }>`
  ${sheetFrame}
  ${sheetBehind}
  padding: 0 ${SHEET_PADDING}px ${SHEET_PADDING}px;
  border: ${SHEET_BORDER}px solid ${colors.borderInput};
  border-bottom: 0;
  border-radius: ${CORNER_RADIUS}px ${CORNER_RADIUS}px 0 0;
  ${({ $phase }) => slideBottomMotion($phase)}
  ${({ $phase }) => $phase === "exit" && css`pointer-events: none;`}
`;

/* A alça e o título: a faixa toda, de borda a borda, é a área de arrastar. */
const DragZone = styled.div`
  flex: none;
  margin: 0 -${SHEET_PADDING}px;
  padding: 8px ${SHEET_PADDING}px 12px;
  touch-action: none;
  cursor: grab;
  user-select: none;
`;

const Handle = styled.div`
  width: 40px;
  height: 4px;
  margin: 0 auto 10px;
  border-radius: 2px;
  background: ${alpha(colors.textMuted, 0.5)};
`;
