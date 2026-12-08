import { Fragment, useEffect, useState } from "react";
import type { HTMLAttributes } from "react";
import styled from "styled-components";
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
  onClose: () => void;
};

/**
 * A parte visual do aviso da pilha: caixa, texto com negrito (vermelho nos fortes), linha de etiquetas e o
 * X que vaza 10 px para cima e para a direita. Sem relógio: quem quer sumir sozinho usa `StageNotice`; o
 * balão do cadeado usa esta casca direto e fecha só no X/fora/Escape.
 */
export function StageNoticeBox({ parts, tone, strong = false, effects, onClose, ...rest }: StageNoticeBoxProps) {
  return (
    <Box role="status" {...rest} $tone={tone} $strong={strong}>
      <span>
        {parts.map((p, i) => (p.bold ? <b key={i}>{p.text}</b> : <Fragment key={i}>{p.text}</Fragment>))}
      </span>
      {effects && effects.length > 0 && (
        <Pills role="list">
          {effects.map((e) => (
            <StatusTag key={e.id} effect={e} />
          ))}
        </Pills>
      )}
      <CloseX type="button" aria-label="Fechar aviso" onClick={onClose}>
        <CloseIcon alt="" />
      </CloseX>
    </Box>
  );
}

/**
 * Aviso da pilha que some sozinho em `durationMs` (R5). Com o mouse sobre ele ou um dedo encostado o
 * relógio para; ao sair/soltar, ganha o tempo INTEIRO de novo (para terminar de ler).
 * `durationMs` nulo = fica até fechar.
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

  useEffect(() => {
    if (durationMs === null || held) return;
    const timer = setTimeout(close, durationMs);
    return () => clearTimeout(timer);
  }, [durationMs, held, close]);

  const hold = () => setHeld(true);
  const release = () => setHeld(false);
  return (
    <StageNoticeBox
      {...box}
      onClose={onClose}
      onPointerEnter={hold}
      onPointerLeave={release}
      onPointerDown={hold}
      // O mouse continua sobre o aviso depois de soltar o botão: só o dedo/caneta solta aqui.
      onPointerUp={(e) => { if (e.pointerType !== "mouse") release(); }}
      onPointerCancel={release}
    />
  );
}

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

  /* O reset zera o peso do b: o negrito do texto corrido do site volta aqui. */
  b {
    font-weight: bold;
    ${({ $strong }) => $strong && `color: ${colors.feedbackDanger};`}
  }
`;

const Pills = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
`;

// O X dos botões só de ícone do site: 36 px, vazando 10 px para cima e 10 px para a direita.
const CloseX = styled.button`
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
