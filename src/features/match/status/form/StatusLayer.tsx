import { useState, type ReactNode } from "react";
import styled, { css, keyframes } from "styled-components";
import { SHEET_SCRIM_Z_INDEX } from "../../../../components/templates/MatchStageTemplate.styles";
import OverhangClose from "../../../../components/molecules/OverhangClose";
import { media, RAIL_WIDTH } from "../../../../styles/breakpoints";
import { MOTION_OPEN_EASING, MOTION_OPEN_MS } from "../../../../styles/motion";
import { SCROLLBAR_SIZE, scopedScrollbar, scrollbarPalettes } from "../../../../styles/scrollbar";
import { colors } from "../../../../styles/tokens";
import { BESIDE_CLOSE_ROOM, SHEET_BAR_HEIGHT, SHEET_BORDER, SHEET_PADDING, WINDOW_BORDER, WINDOW_CLOSE } from "./closePlacement";
import { SHEET_GAP, sheetBehind, sheetFrame } from "./sheetFrame";
import { useStatusBehind } from "./statusStack";
import { useBackSurfaceTop } from "./useBackSurfaceTop";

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
  /** A janela terminou de crescer (fim da animação do `growFrom`): quem chama não pede de novo. */
  onGrown?: () => void;
  label: string;
  /** Toque fora da janela/folha. */
  onDismiss?: () => void;
  children: ReactNode;
  picker?: ReactNode;
};

/**
 * A casca das telas de status do mestre. Folha: ancorada acima da navegação (`bottom` = altura dela), na altura
 * do conteúdo (no mínimo a da folha da mesa atrás, `useBackSurfaceTop`) até logo abaixo da barra do topo, rolando
 * por dentro; fica na camada da ficha (54), com o véu transparente em 53, e desce para trás dela quando a ficha abriu
 * depois (`useStatusBehind`). Janela: diálogo central com véu, na camada dos diálogos da partida (100); modal, não
 * muda com a ficha.
 */
export default function StatusLayer({ asSheet, width = 440, growFrom, onGrown, label, onDismiss, children, picker }: Props) {
  const backTop = useBackSurfaceTop(asSheet);
  const behind = useStatusBehind();
  if (asSheet) {
    return (
      <>
        {!picker && <SheetScrim $behind={behind} onClick={onDismiss} />}
        {/* Atrás da ficha: fora do Tab, do leitor de tela e do toque nas bordas que aparecem além dela. */}
        <Sheet role="dialog" aria-label={label} style={backTop} $behind={behind} inert={behind || !!picker} aria-hidden={picker ? true : undefined}>
          {children}
        </Sheet>
        {picker}
      </>
    );
  }
  return (
    <>
      <Overlay onClick={onDismiss} inert={!!picker} aria-hidden={picker ? true : undefined}>
        <Window role="dialog" aria-label={label} $width={width} $growFrom={growFrom} onAnimationEnd={onGrown} onClick={(e) => e.stopPropagation()}>
          {children}
        </Window>
      </Overlay>
      {picker}
    </>
  );
}

/**
 * O véu atrás da folha (`data-testid` para os testes acharem pelo papel, não pela ordem do DOM). Com a folha atrás da
 * ficha, não recebe toque: tocar fora segue o véu da ficha e não fecha a folha de status.
 */
export const SheetScrim = styled.div.attrs<{ "data-testid"?: string }>({ "data-testid": "status-sheet-scrim" })<{
  $behind: boolean;
}>`
  position: fixed;
  inset: 0;
  z-index: ${SHEET_SCRIM_Z_INDEX};
  ${sheetBehind}
  ${({ $behind }) => $behind && css`pointer-events: none;`}

  /* Celular deitado: a navegação é a coluna da esquerda e fica livre (como a ficha da mesa). */
  ${media.landscapePhone} {
    left: ${RAIL_WIDTH}px;
  }
`;

const Sheet = styled.div<{ $behind: boolean }>`
  ${sheetFrame}
  ${sheetBehind}
  &[aria-hidden="true"] { visibility: hidden; }
  gap: ${SHEET_GAP}px;
  padding: ${SHEET_PADDING}px;
  /* Visível: o X e o Voltar vazam acima da folha. Quem rola é o corpo (ScrollBody). */
  border-top: ${SHEET_BORDER}px solid ${colors.borderInput};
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

/**
 * A área de rolagem vai até as bordas da
 * folha (a barra encosta na borda direita) e devolve o respiro por dentro. A calha da barra fica sempre reservada
 * (`scrollbar-gutter`), e o respiro da direita é o que sobra dela: o conteúdo termina na mesma linha do X e dos
 * botões, com ou sem barra.
 */
export const ScrollBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${SHEET_GAP}px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  scrollbar-gutter: stable;
  margin: 0 -${SHEET_PADDING}px;
  padding: 0 ${SHEET_PADDING - SCROLLBAR_SIZE}px 0 ${SHEET_PADDING}px;
`;

/** No formulário o título e as ações rolam. A linha separa o conteúdo da faixa do X. */
export function FormScrollBody({ children, besideClose = false }: { children: ReactNode; besideClose?: boolean }) {
  const [line, setLine] = useState(false);
  return <Body $besideClose={besideClose} $line={line} onScroll={(e) => setLine(e.currentTarget.scrollTop > 0)}>{children}</Body>;
}

const Body = styled(ScrollBody)<{ $line: boolean; $besideClose: boolean }>`
  margin-bottom: -${SHEET_PADDING}px;
  padding-bottom: ${SHEET_PADDING}px;
  margin-top: -1px;
  border-top: 1px solid ${({ $line }) => $line ? colors.borderInput : "transparent"};

  /* Sem Voltar, o título cabe ao lado do X. Ao rolar, a faixa do X cobre o texto que passa por baixo. */
  ${({ $besideClose, $line }) => $besideClose && css`
    margin-top: -${SHEET_BAR_HEIGHT + SHEET_GAP + 1}px;
    border-top-color: transparent;

    > :first-child { padding-right: ${BESIDE_CLOSE_ROOM}px; }
    ${$line && css`
      &::after {
        content: "";
        position: absolute;
        inset: 0 0 auto;
        height: ${SHEET_PADDING + SHEET_BAR_HEIGHT + SHEET_GAP}px;
        background: ${colors.surfaceSidebar};
        border-bottom: 1px solid ${colors.borderInput};
        z-index: 1;
      }
    `}
  `}
`;

/** As faixas da janela. As ações ficam no corpo. */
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

/**
 * O X da janela: vaza do canto, 10 px para cima e para a direita. Precisa estar dentro de `WindowHead` (posicionado)
 * ou direto na janela. (Na folha, o X é o do `StatusSheetHeader`.)
 */
export function WindowClose({ onClose }: { onClose: () => void }) {
  return <OverhangClose onClose={onClose} {...WINDOW_CLOSE} />;
}
