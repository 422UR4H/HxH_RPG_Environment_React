import { css } from "styled-components";
import { RAIL_BAR_HEIGHT, SHEET_BEHIND_Z_INDEX, SHEET_Z_INDEX, TOP_BAR_HEIGHT } from "../../../../components/templates/MatchStageTemplate.styles";
import { media, RAIL_WIDTH } from "../../../../styles/breakpoints";
import { scopedScrollbar, scrollbarPalettes } from "../../../../styles/scrollbar";
import { colors } from "../../../../styles/tokens";
import { SHEET_TOP_ROOM } from "./closePlacement";

/** Respiro vertical entre os blocos da folha e entre os campos do formulário nela (era 16/18). */
export const SHEET_GAP = 14;

/**
 * O quadro das folhas de status (a do formulário e a lista em bottom sheet): presa acima da navegação, na altura do
 * conteúdo, e cresce até logo abaixo da barra do topo (`SHEET_TOP_ROOM` deixa o X vazar sem tocá-la); só então rola.
 *
 * Por cima de outra folha da mesa (painel, ficha), tem no mínimo a altura dela: `--status-back-top` (o topo visível
 * dela, medido por `useBackSurfaceTop`) vira `min-height`, sem passar do teto. Assim o Voltar e o X vazam sobre o
 * mapa, e a altura não pula entre lista, formulário e confira. Sem a variável, a conta dá negativa e vale 0.
 */
export const sheetFrame = css`
  position: fixed;
  left: 0;
  right: 0;
  --status-sheet-bottom: ${RAIL_BAR_HEIGHT}px;
  --status-sheet-max: calc(100% - ${RAIL_BAR_HEIGHT + TOP_BAR_HEIGHT + SHEET_TOP_ROOM}px);
  bottom: var(--status-sheet-bottom);
  z-index: ${SHEET_Z_INDEX};
  box-sizing: border-box;
  max-height: var(--status-sheet-max);
  min-height: min(calc(100% - var(--status-sheet-bottom) - var(--status-back-top, 100%)), var(--status-sheet-max));
  display: flex;
  flex-direction: column;
  background: ${colors.surfaceSidebar};
  color: ${colors.textPrimary};
  /* Os campos do formulário apertam os respiros na folha (18 → 14 px): cabe mais sem barra. */
  --status-form-gap: ${SHEET_GAP}px;
  ${scopedScrollbar(scrollbarPalettes.earth)}

  /* Celular deitado: a navegação é uma coluna à esquerda, não uma barra embaixo. */
  ${media.landscapePhone} {
    left: ${RAIL_WIDTH}px;
    --status-sheet-bottom: 0px;
    --status-sheet-max: calc(100% - ${TOP_BAR_HEIGHT + SHEET_TOP_ROOM}px);
  }
`;


/**
 * A folha de status atrás da ficha que abriu depois dela (`useStatusBehind`): desce para baixo do véu da ficha, que
 * passa a receber o toque fora. Vale para a folha e para o véu dela; a folha continua aberta e volta à frente quando
 * a ficha fecha.
 */
export const sheetBehind = css<{ $behind: boolean }>`
  ${({ $behind }) =>
    $behind &&
    css`
      z-index: ${SHEET_BEHIND_Z_INDEX};
    `}
`;
