import styled, { css } from "styled-components";
import { colors } from "../../../styles/tokens";
import { CLOCK_PILL_BOTTOM_CSS } from "../clock/clockLayout";

/**
 * O canvas preenche o palco inteiro; barras e avisos flutuam por cima dele. Com o Histórico entrando em coluna,
 * `--aside-cover` (escrita no palco) o estende por baixo da célula dele: a largura medida não muda no clique.
 */
export const CanvasWrapper = styled.div`
  position: absolute;
  inset: 0 calc(-1 * var(--aside-cover, 0px)) 0 0;
`;

export const MapLoadingMessage = styled.p`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 24px;
  text-align: center;
  color: ${colors.textMuted};
  font-size: 16px;
`;

/** A falha do tabuleiro: mesma posição do aviso de carga, em cor de erro. */
export const MapErrorMessage = styled(MapLoadingMessage)`
  color: ${colors.feedbackDanger};
`;

export const NoMapMessage = styled(MapLoadingMessage)`
  color: ${colors.textDisabled};
`;

/**
 * A pilha de avisos sobre o mapa (erro do WS, relógio, declaradas perdidas, status do jogador): uma coluna
 * abaixo da barra geral, para um aviso que quebra em duas linhas empurrar o outro em vez de cobri-lo.
 * Não captura toque no vazio — o mapa embaixo continua tocável. Desce junto com a barra geral para baixo
 * da pílula do relógio; o X dos avisos de status vaza 10 px para cima, e os 14 px de folga o deixam 4 px
 * abaixo da pílula (não disputa o toque com o "Histórico"). 20 px de cada lado no celular, 440 px no computador.
 */
export const StageNotices = styled.div`
  position: absolute;
  top: calc(${CLOCK_PILL_BOTTOM_CSS} + 14px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  width: min(calc(100% - 40px), 440px);
  display: flex;
  flex-direction: column;
  align-items: center;
  /* 14 px: o X de cada aviso sobe 11 px acima dele e não pode cobrir o de cima. */
  gap: 14px;
  pointer-events: none;

  & > * {
    pointer-events: auto;
  }
`;

const hintBox = css`
  position: absolute;
  left: 50%;
  /* O pé do mapa pode estar coberto pelo cartão do painel (MatchStageTemplate). */
  bottom: calc(10px + var(--stage-bottom-inset, 0px));
  transform: translateX(-50%);
  z-index: 29;
  max-width: calc(100% - 140px);
  margin: 0;
  padding: 6px 10px;
  border-radius: 8px;
  background: ${colors.overlayMedium};
  color: ${colors.textMuted};
  font-size: 12px;
  text-align: center;
`;

/** Dica curta sobre o mapa: o que um toque vai fazer agora. Não engole o toque no mapa. */
export const MapHint = styled.p`
  ${hintBox}
  pointer-events: none;
`;

/**
 * Dica que leva a algum lugar (a seção de reação, no painel que está fechado ou noutra aba):
 * o mesmo lugar e a mesma cara da `MapHint`, mas tocável.
 */
export const MapHintButton = styled.button`
  ${hintBox}
  border: 1px solid ${colors.brandAccent};
  color: ${colors.textPrimary};
  cursor: pointer;
`;
