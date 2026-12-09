import { css } from "styled-components";
import { RAIL_BAR_HEIGHT, SHEET_Z_INDEX, TOP_BAR_HEIGHT } from "../../../../components/templates/MatchStageTemplate.styles";
import { media, RAIL_WIDTH } from "../../../../styles/breakpoints";
import { scopedScrollbar, scrollbarPalettes } from "../../../../styles/scrollbar";
import { colors } from "../../../../styles/tokens";
import { SHEET_TOP_ROOM } from "./closePlacement";

/** Respiro vertical entre os blocos da folha e entre os campos do formulário nela (era 16/18). */
export const SHEET_GAP = 14;

/**
 * O quadro das folhas de status (a do formulário e a lista em bottom sheet): presa acima da navegação, na altura do
 * conteúdo, e cresce até logo abaixo da barra do topo (`SHEET_TOP_ROOM` deixa o X vazar sem tocá-la); só então rola.
 */
export const sheetFrame = css`
  position: fixed;
  left: 0;
  right: 0;
  bottom: ${RAIL_BAR_HEIGHT}px;
  z-index: ${SHEET_Z_INDEX};
  box-sizing: border-box;
  max-height: calc(100% - ${RAIL_BAR_HEIGHT + TOP_BAR_HEIGHT + SHEET_TOP_ROOM}px);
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
    bottom: 0;
    max-height: calc(100% - ${TOP_BAR_HEIGHT + SHEET_TOP_ROOM}px);
  }
`;

