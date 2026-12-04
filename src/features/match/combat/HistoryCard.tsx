import styled, { css } from "styled-components";
import { alpha, colors } from "../../../styles/tokens";
import type { HistoryCardKind, HistoryLine } from "./historyLines";

/**
 * Como cada tipo de card se apresenta. O tipo se lê pelo marrom do fundo e pela faixa na beira
 * esquerda — nunca por um glifo. Do mais presente ao mais discreto: turno aberto, turno (ouro), HP
 * (a faixa vermelha/verde fala), mestre (rebaixado, faixa marrom), cancelada (tracejada) e sistema
 * (sem fundo).
 */
type Look = {
  background: string;
  frame: string;
  /** A faixa de 3 px na beira esquerda; sem ela, o card é só fundo e moldura. */
  stripe?: string;
  dashed?: boolean;
  /** Texto secundário (cinza claro) em vez do branco. */
  quiet?: boolean;
  /** O evento principal: o texto pesa um pouco mais. */
  strong?: boolean;
  /** Menor e centrado: marca de contexto (rodada, regime, cena, relógio), não acontecimento. */
  marker?: boolean;
};

const LOOK: Record<HistoryCardKind, Look> = {
  // O turno aberto e o HP tingem a moldura com a cor da faixa: dá para separar dano de cura pela
  // moldura também, não só pela faixa (e o sinal − / + do texto continua lá).
  turnOpened: { background: colors.surfaceHistoryTurnOpened, frame: alpha(colors.borderHistoryTurnOpened, 0.35), stripe: colors.borderHistoryTurnOpened, strong: true },
  turn: { background: colors.surfaceHistoryTurn, frame: colors.borderHistoryFrame, stripe: colors.borderHistoryTurn, strong: true },
  master: { background: colors.surfaceHistoryMaster, frame: colors.borderHistoryFrameMaster, stripe: colors.borderHistoryMaster },
  damage: { background: colors.surfaceHistoryHp, frame: alpha(colors.borderHistoryDamage, 0.35), stripe: colors.borderHistoryDamage },
  heal: { background: colors.surfaceHistoryHp, frame: alpha(colors.borderHistoryHeal, 0.35), stripe: colors.borderHistoryHeal },
  hp: { background: colors.surfaceHistoryHp, frame: colors.borderHistoryFrameHp },
  cancelled: { background: "transparent", frame: colors.borderHistoryFrameCancelled, dashed: true, quiet: true },
  system: { background: "transparent", frame: colors.borderHistoryFrameSystem, quiet: true, marker: true },
};

/**
 * Um acontecimento do Histórico. Só desenha: o texto vem pronto de `rowLine`. As master actions
 * feitas dentro de um turno (`details`) ficam dentro do card do turno, abaixo de um fio.
 * Não é clicável — herda a linguagem do card do site (raio, moldura, sombra), não o hover.
 */
export default function HistoryCard({ line }: { line: HistoryLine }) {
  const look = LOOK[line.kind];
  return (
    <Card data-testid="event-row" data-kind={line.kind} $look={look}>
      {line.text}
      {line.details && line.details.length > 0 && (
        <Details>
          {line.details.map((d, i) => (
            <Detail key={i}>{d}</Detail>
          ))}
        </Details>
      )}
    </Card>
  );
}

const Card = styled.li<{ $look: Look }>`
  position: relative;
  /* À esquerda, o espaço da faixa — mesmo nos cards sem ela, para os textos alinharem. */
  padding: 6px 8px 6px 11px;
  border-radius: 6px;
  line-height: 1.4;
  overflow-wrap: anywhere;
  ${({ $look }) => css`
    background: ${$look.background};
    border: 1px ${$look.dashed ? "dashed" : "solid"} ${$look.frame};
    color: ${$look.quiet ? colors.textPlaceholderStrong : colors.textPrimary};
    font-weight: ${$look.strong ? 500 : 400};
  `}
  ${({ $look }) =>
    $look.background !== "transparent" &&
    css`
      box-shadow: 0 1px 3px ${colors.shadowSoft};
    `}
  ${({ $look }) =>
    $look.stripe &&
    css`
      /* A faixa por dentro da moldura, acompanhando o raio. */
      box-shadow: inset 3px 0 0 ${$look.stripe}, 0 1px 3px ${colors.shadowSoft};
    `}
  ${({ $look }) =>
    $look.marker &&
    css`
      padding: 3px 8px;
      font-size: 11px;
      text-align: center;
      letter-spacing: 0.01em;
    `}
`;

const Details = styled.div`
  margin-top: 5px;
  padding-top: 5px;
  border-top: 1px solid ${colors.overlayHighlight};
  font-size: 11px;
  font-weight: 400;
  color: ${colors.textMuted};
`;

const Detail = styled.div`
  & + & {
    margin-top: 2px;
  }
`;
