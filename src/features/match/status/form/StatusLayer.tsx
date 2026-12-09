import type { ReactNode } from "react";
import styled, { css, keyframes } from "styled-components";
import { RAIL_BAR_HEIGHT, SHEET_SCRIM_Z_INDEX, SHEET_Z_INDEX, TOP_BAR_HEIGHT } from "../../../../components/templates/MatchStageTemplate.styles";
import OverhangClose from "../../../../components/molecules/OverhangClose";
import { media, RAIL_WIDTH } from "../../../../styles/breakpoints";
import { MOTION_OPEN_EASING, MOTION_OPEN_MS } from "../../../../styles/motion";
import { scopedScrollbar, scrollbarPalettes } from "../../../../styles/scrollbar";
import { colors } from "../../../../styles/tokens";
import { SHEET_BORDER, SHEET_CLOSE, SHEET_PADDING, WINDOW_BORDER, WINDOW_CLOSE } from "./closePlacement";

type Props = {
  /** R1: folha (celular em pé, tablet em pé, celular deitado) ou janela (colunas laterais). */
  asSheet: boolean;
  /** Largura da janela (a folha ocupa a tela). */
  width?: number;
  /**
   * Largura estreita de onde a janela cresce até `width` (a lista de status vira lista + formulário). A janela
   * troca de largura de uma vez; para o que já estava na tela não saltar para o lado, ela entra deslizando
   * (só `transform`) da posição que o conteúdo antigo ocupava.
   */
  growFrom?: number;
  label: string;
  /** Toque fora da janela/folha. */
  onDismiss?: () => void;
  children: ReactNode;
};

/**
 * A casca das telas de status do mestre. Folha: ancorada acima da navegação (`bottom` = altura dela), na altura
 * do conteúdo, rolando por dentro; fica na camada da ficha (54), com o véu transparente em 53. Janela: diálogo
 * central com véu, na camada dos diálogos da partida (100).
 */
export default function StatusLayer({ asSheet, width = 440, growFrom, label, onDismiss, children }: Props) {
  if (asSheet) {
    return (
      <>
        <SheetScrim onClick={onDismiss} />
        <Sheet role="dialog" aria-label={label}>{children}</Sheet>
      </>
    );
  }
  return (
    <Overlay onClick={onDismiss}>
      <Window role="dialog" aria-label={label} $width={width} $growFrom={growFrom} onClick={(e) => e.stopPropagation()}>
        {children}
      </Window>
    </Overlay>
  );
}

const SheetScrim = styled.div`
  position: fixed;
  inset: 0;
  z-index: ${SHEET_SCRIM_Z_INDEX};

  /* Celular deitado: a navegação é a coluna da esquerda e fica livre (como a ficha da mesa). */
  ${media.landscapePhone} {
    left: ${RAIL_WIDTH}px;
  }
`;

const Sheet = styled.div`
  position: fixed;
  left: 0;
  right: 0;
  bottom: ${RAIL_BAR_HEIGHT}px;
  z-index: ${SHEET_Z_INDEX};
  box-sizing: border-box;
  max-height: calc(100% - 96px);
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: ${SHEET_PADDING}px;
  /* Visível: o X e o Voltar vazam acima da folha. Quem rola é o corpo (ScrollBody). */
  background: ${colors.surfaceSidebar};
  border-top: ${SHEET_BORDER}px solid ${colors.borderInput};
  color: ${colors.textPrimary};
  ${scopedScrollbar(scrollbarPalettes.earth)}

  /* Celular deitado: a navegação é uma coluna à esquerda, não uma barra embaixo. */
  ${media.landscapePhone} {
    left: ${RAIL_WIDTH}px;
    bottom: 0;
    /* Para sob a barra do topo; os 12 px extras dão lugar ao X, que vaza 10 px acima da folha. */
    max-height: calc(100% - ${TOP_BAR_HEIGHT + 12}px);
  }
`;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${colors.overlay};
  touch-action: pan-x pan-y;
`;

/** A largura real da janela (limitada pela tela, como no `Window`). */
const windowWidth = (px: number) => `min(${px}px, 100vw - 32px)`;

const growIn = keyframes`
  from { transform: translateX(var(--grow-shift)); }
  to   { transform: translateX(0); }
`;

const Window = styled.div<{ $width: number; $growFrom?: number }>`
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: min(${({ $width }) => $width}px, calc(100% - 32px));
  max-height: calc(100% - 48px);
  border-radius: 14px;
  background: ${colors.surfaceSidebar};
  border: ${WINDOW_BORDER}px solid ${colors.borderInput};
  color: ${colors.textPrimary};
  ${scopedScrollbar(scrollbarPalettes.earth)}

  ${({ $width, $growFrom }) =>
    $growFrom !== undefined &&
    css`
      /* A janela é centrada: ao alargar, o conteúdo antigo andaria metade da diferença para a esquerda. */
      --grow-shift: calc((${windowWidth($width)} - ${windowWidth($growFrom)}) / 2);
      animation: ${growIn} ${MOTION_OPEN_MS}ms ${MOTION_OPEN_EASING} none;
      @media (prefers-reduced-motion: reduce) {
        animation: none;
      }
    `}
`;

/** O corpo que rola por dentro (folha e janela), entre o cabeçalho e o rodapé fixos. */
export const ScrollBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 18px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
`;

/** As faixas da janela (cabeçalho, corpo, rodapé). */
export const WindowHead = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid ${colors.borderInput};
`;

export const WindowBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  padding: 12px 16px;
  overflow-y: auto;
`;

export const WindowFoot = styled.div`
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  padding: 10px 14px;
  border-top: 1px solid ${colors.borderInput};
`;

/**
 * O X do diálogo. Na janela (padrão) vaza do canto, 10 px para cima e para a direita; na folha (`inSheet`) só
 * sobe e alinha com a margem direita. Precisa estar dentro de `WindowHead`/do 1º bloco da folha (`position: relative`).
 */
export function WindowClose({ onClose, inSheet = false }: { onClose: () => void; inSheet?: boolean }) {
  return <OverhangClose onClose={onClose} {...(inSheet ? SHEET_CLOSE : WINDOW_CLOSE)} />;
}
