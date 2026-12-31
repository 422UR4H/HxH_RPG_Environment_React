import { touchArea } from "../../../styles/touchArea";
import { Fragment, useEffect, useRef, useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import styled, { keyframes } from "styled-components";
import CloseButton from "../../../components/ions/CloseButton";
import { useLatestCallback } from "../../../hooks/useLatestCallback";
import { iconButtonFx } from "../../../styles/iconButtonFx";
import { colors } from "../../../styles/tokens";
import type { StatusEffect } from "../combat/combatMessages";
import type { TextPart } from "./playerStatus";
import StatusTag from "./StatusTag";

export type StageNoticeBoxProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  parts: readonly TextPart[];
  /** Cor da borda (token). */
  tone: string;
  /** Aviso forte (fora de ação, balão do cadeado): borda de 2 px, fonte 14 px, negrito em vermelho. */
  strong?: boolean;
  /** Etiquetas dos status do aviso, numa linha abaixo do texto. */
  effects?: readonly StatusEffect[];
  /**
   * Anel de tempo opcional; só o `StageNotice` o passa. Sem etiquetas vai logo depois do texto (nunca sob o X);
   * com etiquetas, no canto inferior direito.
   */
  timer?: ReactNode;
  action?: ReactNode;
  onClose: () => void;
};

/**
 * A parte visual do aviso da pilha: caixa, texto com negrito (vermelho nos fortes), linha de etiquetas e o
 * X que vaza 10 px para cima e para a direita. Sem relógio: quem quer sumir sozinho usa `StageNotice`; o
 * balão do cadeado usa esta casca direto e fecha só no X/fora/Escape.
 */
export function StageNoticeBox({
  parts,
  tone,
  strong = false,
  effects,
  timer,
  action,
  onClose,
  onPointerDown,
  onContextMenu,
  ...rest
}: StageNoticeBoxProps) {
  const hasEffects = !!effects && effects.length > 0;
  // Como no `Tooltip`: o segurar do dedo abre o menu do navegador (Android); o botão direito do mouse, não.
  const lastPointer = useRef("mouse");
  return (
    <Box
      role="status"
      {...rest}
      onPointerDown={(e) => {
        lastPointer.current = e.pointerType;
        onPointerDown?.(e);
      }}
      onContextMenu={(e) => {
        if (lastPointer.current !== "mouse") e.preventDefault();
        onContextMenu?.(e);
      }}
      $tone={tone}
      $strong={strong}
    >
      <span>
        {parts.map((p, i) => (p.bold ? <b key={i}>{p.text}</b> : <Fragment key={i}>{p.text}</Fragment>))}
        {timer && !hasEffects && <TimerInline>{timer}</TimerInline>}
      </span>
      {hasEffects && (
        <Pills role="list">
          {effects.map((e) => (
            <StatusTag key={e.id} effect={e} />
          ))}
        </Pills>
      )}
      {action}
      {timer && hasEffects && <TimerCorner>{timer}</TimerCorner>}
      <CloseX type="button" aria-label="Fechar aviso" onClick={onClose}>
        <CloseIcon alt="" draggable={false} />
      </CloseX>
    </Box>
  );
}

/**
 * Aviso da pilha que some sozinho em `durationMs` (R5). Com o mouse sobre ele ou um dedo encostado o
 * relógio e o anel PAUSAM; ao sair (mouse) ou soltar o dedo, continuam de onde pararam, com o tempo que
 * faltava (padrão de toast; decisão do dono, 2026-12-19). Segurar com o dedo vale até SOLTAR, mesmo arrastando
 * sobre o aviso: só o mouse solta ao sair; o dedo/caneta só no `pointerup` (ou `pointercancel`, interrupção
 * do sistema). `durationMs` nulo = fica até fechar.
 */
export default function StageNotice({
  durationMs,
  onClose,
  ...box
}: Omit<StageNoticeBoxProps, "onPointerEnter" | "onPointerLeave" | "onPointerDown" | "onPointerUp" | "onPointerCancel"> & {
  durationMs: number | null;
}) {
  const [held, setHeld] = useState(false);
  const close = useLatestCallback(onClose);
  // O tempo que falta (pausado entre um segurar e o soltar) e a duração a que ele se refere.
  const remaining = useRef(durationMs);
  const remainingOf = useRef(durationMs);

  useEffect(() => {
    if (durationMs === null) return;
    // Duração nova com o aviso aberto recomeça a conta inteira, como antes.
    if (remainingOf.current !== durationMs) {
      remainingOf.current = durationMs;
      remaining.current = durationMs;
    }
    if (held) return;
    const left = remaining.current ?? durationMs;
    const startedAt = Date.now();
    const timer = setTimeout(close, left);
    return () => {
      clearTimeout(timer);
      // Segurou (ou a duração mudou): guarda o que faltava para retomar dali.
      remaining.current = Math.max(0, left - (Date.now() - startedAt));
    };
  }, [durationMs, held, close]);

  const hold = () => setHeld(true);
  const release = () => setHeld(false);
  return (
    <StageNoticeBox
      {...box}
      onClose={onClose}
      timer={
        durationMs === null ? undefined : (
          <TimerRing
            aria-hidden="true"
            viewBox="0 0 14 14"
            data-testid="notice-timer"
            data-state={held ? "held" : "running"}
            $ms={durationMs}
            $held={held}
            $tone={box.tone}
          >
            <circle cx="7" cy="7" r={RING_R} />
          </TimerRing>
        )
      }
      // Com toque o `pointerdown` já segura; entrar/sair só vale para o mouse (arrastar o dedo não solta).
      onPointerEnter={(e) => { if (e.pointerType === "mouse") hold(); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") release(); }}
      onPointerDown={hold}
      // O mouse continua sobre o aviso depois de soltar o botão: só o dedo/caneta solta aqui.
      onPointerUp={(e) => { if (e.pointerType !== "mouse") release(); }}
      onPointerCancel={release}
    />
  );
}

const RING_R = 5.5;
const RING_LEN = 2 * Math.PI * RING_R;

const drain = keyframes`
  from { stroke-dashoffset: 0; }
  to { stroke-dashoffset: ${RING_LEN}; }
`;

/* Começa nas 12 h e esvazia no sentido horário. Onde ele fica é do `StageNoticeBox` (`TimerInline`/`TimerCorner`). */
const TimerRing = styled.svg<{ $ms: number; $held: boolean; $tone: string }>`
  display: block;
  width: 14px;
  height: 14px;
  pointer-events: none;
  transform: rotate(-90deg);

  circle {
    fill: none;
    stroke: ${({ $tone }) => $tone};
    stroke-width: 2;
    stroke-dasharray: ${RING_LEN};
    stroke-dashoffset: 0;
    /* Uma animação só, da duração inteira: segurar pausa no ponto exato, junto com o relógio. */
    animation: ${drain} ${({ $ms }) => $ms}ms linear forwards;
    animation-play-state: ${({ $held }) => ($held ? "paused" : "running")};
    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }
`;

const Box = styled.div<{ $tone: string; $strong: boolean }>`
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-width: 100%;
  width: 100%;
  padding: 11px 34px 11px 12px;
  border-radius: 6px;
  border: ${({ $strong }) => ($strong ? 2 : 1)}px solid ${({ $tone }) => $tone};
  background: ${colors.surfaceSidebar};
  color: ${colors.textPrimary};
  font-size: ${({ $strong }) => ($strong ? 14 : 13)}px;
  line-height: 1.4;
  /* Segurar o aviso pausa o tempo: sem seleção de texto nem o menu de toque longo (Android e iOS). */
  -webkit-touch-callout: none;
  user-select: none;
  -webkit-user-select: none;
  /* O arraste do dedo sobre o aviso não pode virar gesto do navegador (rolagem/pan), que cancela o toque e
     soltaria o relógio. A pilha de avisos não rola, então nada se perde. */
  touch-action: none;

  /* O reset zera o peso do b: o negrito do texto corrido do site volta aqui. */
  b {
    font-weight: bold;
    ${({ $strong }) => $strong && `color: ${colors.feedbackDanger};`}
  }
`;

/* Aviso sem etiquetas (uma linha, o X encostado): logo depois do texto, no meio da linha, sem altura nova. */
const TimerInline = styled.span`
  display: inline-block;
  margin-left: 6px;
  vertical-align: middle;
  line-height: 0;
`;

/* Aviso com etiquetas: no canto inferior direito, dentro do padding de 34 px, abaixo do X. */
const TimerCorner = styled.span`
  position: absolute;
  right: 10px;
  bottom: 6px;
  line-height: 0;
  pointer-events: none;
`;

const Pills = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
`;

// O X dos botões só de ícone do site: 36 px, vazando 10 px para cima e 10 px para a direita.
const CloseX = styled.button`
  ${touchArea}
  position: absolute;
  top: -10px;
  right: -10px;
  z-index: 1;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  line-height: 0;
  ${iconButtonFx(1.15)}
`;

const CloseIcon = styled(CloseButton)`
  width: 36px;
  height: 36px;
  opacity: 1;
`;
