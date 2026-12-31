import styled, { css } from "styled-components";
import { alpha, colors } from "../../../styles/tokens";
import { touchArea } from "../../../styles/touchArea";
import StatusTickCard from "./StatusTickCard";
import { kindIcon } from "../status/statusCatalog";
import type { HistoryCardKind, HistoryLine, RevealAction } from "./historyLines";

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
  // Mudança de status fora de turno: o visual do card do mestre (R16).
  status: { background: colors.surfaceHistoryMaster, frame: colors.borderHistoryFrameMaster, stripe: colors.borderHistoryMaster },
  damage: { background: colors.surfaceHistoryHp, frame: alpha(colors.borderHistoryDamage, 0.35), stripe: colors.borderHistoryDamage },
  heal: { background: colors.surfaceHistoryHp, frame: alpha(colors.borderHistoryHeal, 0.35), stripe: colors.borderHistoryHeal },
  hp: { background: colors.surfaceHistoryHp, frame: colors.borderHistoryFrameHp },
  cancelled: { background: "transparent", frame: colors.borderHistoryFrameCancelled, dashed: true, quiet: true },
  system: { background: "transparent", frame: colors.borderHistoryFrameSystem, quiet: true, marker: true },
};

const neutralTick = { ...LOOK.hp, stripe: colors.borderHistoryMaster };

const HiddenIcon = kindIcon("hidden");

/** O "Revelar" de cada efeito (só com `onReveal`, isto é, só no mestre) ou o "revelado" miúdo. */
function RevealControls({ reveal, revealed, onReveal }: {
  reveal?: RevealAction[];
  revealed?: boolean;
  onReveal?: (effectId: string) => void;
}) {
  return (
    <>
      {revealed && <Revealed>revelado</Revealed>}
      {onReveal && reveal?.map((r) => (
        <RevealButton key={r.effectId} type="button" onClick={() => onReveal(r.effectId)}>
          {r.label}
        </RevealButton>
      ))}
    </>
  );
}

const hasReveal = (l: { reveal?: RevealAction[]; revealed?: boolean }, onReveal?: unknown) =>
  l.revealed === true || (!!onReveal && !!l.reveal?.length);

/**
 * Um acontecimento do Histórico. Só desenha: o texto vem pronto de `rowLine`. As master actions
 * e os status feitos dentro de um turno (`details`) ficam dentro do card do turno, abaixo de um fio.
 * Não é clicável — herda a linguagem do card do site (raio, moldura, sombra), não o hover. A única
 * ação do mestre é "Revelar". Nas cobranças, todos podem abrir os testes que receberam.
 */
export default function HistoryCard({ line, onReveal }: { line: HistoryLine; onReveal?: (effectId: string) => void }) {
  if (line.kind === "statusTick") {
    const hurt = line.people.some((p) => p.hpLost || p.died);
    const look = line.refunded ? LOOK.cancelled : hurt ? LOOK.damage : neutralTick;
    return (
      <Card data-testid="event-row" data-kind={line.kind} $look={look}>
        <StatusTickCard line={line} renderReveal={(change) => hasReveal(change, onReveal) && (
          <Extras><RevealControls {...change} onReveal={onReveal} /></Extras>
        )} />
      </Card>
    );
  }
  const look = LOOK[line.kind];
  return (
    <Card data-testid="event-row" data-kind={line.kind} $look={look}>
      {line.text}
      {(line.concealed || hasReveal(line, onReveal)) && (
        <Extras>
          {line.concealed && (
            <Mark>
              <HiddenIcon aria-hidden />
              Escondido
            </Mark>
          )}
          <RevealControls reveal={line.reveal} revealed={line.revealed} onReveal={onReveal} />
        </Extras>
      )}
      {line.details && line.details.length > 0 && (
        <Details>
          {line.details.map((d, i) => (
            <Detail key={i}>
              <DetailText>{d.text}</DetailText>
              {hasReveal(d, onReveal) && <RevealControls reveal={d.reveal} revealed={d.revealed} onReveal={onReveal} />}
            </Detail>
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
  &[data-kind="statusTick"] { padding-bottom: 7px; }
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
      /* Sombra única; a faixa (quando há) vai por dentro da moldura, acompanhando o raio. */
      box-shadow: ${$look.stripe ? `inset 3px 0 0 ${$look.stripe}, ` : ""}0 1px 3px ${colors.shadowSoft};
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
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;

  & + & {
    margin-top: 2px;
  }
`;

const DetailText = styled.span`
  flex: 1 1 auto;
  min-width: 0;
`;

/** Marca, "revelado" e botões, abaixo do texto do card. */
const Extras = styled.span`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-top: 5px;
  font-size: 11px;
  font-weight: 400;
`;

const Mark = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: ${colors.textMuted};

  svg {
    width: 15px;
    height: 15px;
    color: ${colors.statusEffectPresence};
  }
`;

const Revealed = styled.span`
  font-size: 11px;
  font-weight: 400;
  font-style: italic;
  color: ${colors.textMuted};
`;

const RevealButton = styled.button`
  flex: none;
  padding: 3px 10px;
  ${touchArea}
  [data-kind="statusTick"] & { margin: 10px 0 16px; }
  border: 1px solid ${colors.textMuted};
  border-radius: 6px;
  background: transparent;
  color: ${colors.textPrimary};
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    filter: brightness(1.15);
  }
`;
