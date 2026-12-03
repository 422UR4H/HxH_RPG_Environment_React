import { css, keyframes } from "styled-components";

/*
 * O movimento padrão de tudo o que abre e fecha na mesa (e o da folha/cartão, que só usa os números:
 * a curva dela é calculada em JS, `sheetMotionAt`). Abrir é mais longo que fechar: chega devagar, sai logo.
 * Só `transform` e `opacity` animam.
 */
export const MOTION_OPEN_MS = 320;
export const MOTION_CLOSE_MS = 240;
/** Desaceleração cúbica (easeOutCubic). */
export const MOTION_OPEN_EASING = "cubic-bezier(0.33, 1, 0.68, 1)";
/** Aceleração cúbica (easeInCubic). */
export const MOTION_CLOSE_EASING = "cubic-bezier(0.32, 0, 0.67, 0)";
/** Folga além da duração antes de desmontar à força, se `animationend` não chegar. */
export const MOTION_FALLBACK_MS = 100;

/**
 * Entrada da borda direita. O ponto de partida vem da variável `--slide-from` (padrão: a própria largura),
 * porque a porcentagem de um elemento de largura 0 (Histórico ampliado) não leva a lugar nenhum.
 */
const slideInFromRight = keyframes`
  from { transform: translateX(var(--slide-from, 100%)); }
  to   { transform: translateX(0); }
`;
const slideOutToRight = keyframes`
  from { transform: translateX(0); }
  to   { transform: translateX(var(--slide-from, 100%)); }
`;
const fadeIn = keyframes`
  from { opacity: 0; }
  to   { opacity: 1; }
`;
const fadeOut = keyframes`
  from { opacity: 1; }
  to   { opacity: 0; }
`;

const slideInFromBottom = keyframes`
  from { transform: translateY(var(--slide-from, 100%)); }
  to   { transform: translateY(0); }
`;
const slideOutToBottom = keyframes`
  from { transform: translateY(0); }
  to   { transform: translateY(var(--slide-from, 100%)); }
`;
/** Desce um pouco do ponto de onde nasce (a pílula do relógio) e aparece; sai no sentido contrário. */
const dropIn = keyframes`
  from { opacity: 0; transform: translateY(-12px); }
  to   { opacity: 1; transform: translateY(0); }
`;
const dropOut = keyframes`
  from { opacity: 1; transform: translateY(0); }
  to   { opacity: 0; transform: translateY(-12px); }
`;

/** Em que ponto está o que abre e fecha: entrando, saindo ou parado (`null`, sem animação). */
export type MotionPhase = "enter" | "exit" | null;

type Keyframes = ReturnType<typeof keyframes>;

const motionOf = (phase: MotionPhase, enter: Keyframes, exit: Keyframes) =>
  phase === null
    ? css``
    : css`
        animation: ${phase === "exit" ? exit : enter} ${phase === "exit" ? MOTION_CLOSE_MS : MOTION_OPEN_MS}ms
          ${phase === "exit" ? MOTION_CLOSE_EASING : MOTION_OPEN_EASING} ${phase === "exit" ? "forwards" : "none"};
        @media (prefers-reduced-motion: reduce) {
          animation: none;
        }
      `;

/** Desliza da borda direita ao entrar e volta a ela ao sair. */
export const slideRightMotion = (phase: MotionPhase) => motionOf(phase, slideInFromRight, slideOutToRight);

/** Aparece e some junto com o que desliza (véus). */
export const fadeMotion = (phase: MotionPhase) => motionOf(phase, fadeIn, fadeOut);

/** Desliza da borda de baixo ao entrar e volta a ela ao sair. */
export const slideBottomMotion = (phase: MotionPhase) => motionOf(phase, slideInFromBottom, slideOutToBottom);

/** Deslocamento curto para baixo com opacidade (painel que nasce de uma pílula). */
export const dropMotion = (phase: MotionPhase) => motionOf(phase, dropIn, dropOut);
