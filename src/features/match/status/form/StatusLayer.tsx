import type { ReactNode } from "react";
import styled from "styled-components";
import { RAIL_BAR_HEIGHT, SHEET_SCRIM_Z_INDEX, SHEET_Z_INDEX, TOP_BAR_HEIGHT } from "../../../../components/templates/MatchStageTemplate.styles";
import CloseButton from "../../../../components/ions/CloseButton";
import { iconButtonFx } from "../../../../styles/iconButtonFx";
import { media, RAIL_WIDTH } from "../../../../styles/breakpoints";
import { colors } from "../../../../styles/tokens";

type Props = {
  /** R1: folha (celular em pé, tablet em pé, celular deitado) ou janela (colunas laterais). */
  asSheet: boolean;
  /** Largura da janela (a folha ocupa a tela). */
  width?: number;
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
export default function StatusLayer({ asSheet, width = 440, label, onDismiss, children }: Props) {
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
      <Window role="dialog" aria-label={label} $width={width} onClick={(e) => e.stopPropagation()}>{children}</Window>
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
  padding: 14px;
  /* Visível: o X e o Voltar vazam 10 px acima da folha. Quem rola é o corpo (ScrollBody). */
  background: ${colors.surfaceSidebar};
  border-top: 1px solid ${colors.borderInput};
  color: ${colors.textPrimary};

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

const Window = styled.div<{ $width: number }>`
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: min(${({ $width }) => $width}px, calc(100% - 32px));
  max-height: calc(100% - 48px);
  border-radius: 14px;
  background: ${colors.surfaceSidebar};
  border: 1px solid ${colors.borderInput};
  color: ${colors.textPrimary};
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

/** O X da janela: 36 px, 10 px para fora no topo, 8 px para dentro na lateral (a medida do EdgeDrawer). */
export function WindowClose({ onClose }: { onClose: () => void }) {
  return (
    <CloseBtn type="button" aria-label="Fechar" onClick={onClose}>
      <CloseButton />
    </CloseBtn>
  );
}

const CloseBtn = styled.button`
  position: absolute;
  top: -10px;
  right: 8px;
  z-index: 2;
  padding: 0;
  border: none;
  background: none;
  line-height: 0;
  cursor: pointer;
  ${iconButtonFx(1.15)}

  img { width: 36px; height: 36px; opacity: 1; }
`;
