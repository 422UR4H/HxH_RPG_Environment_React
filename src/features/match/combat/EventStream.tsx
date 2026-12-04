import { useEffect, useRef, type ReactNode } from "react";
import styled from "styled-components";
import { colors } from "../../../styles/tokens";
import type { GridKind } from "../../../types/tacticalMap";
import type { HistoryRow } from "./historyRows";
import { rowLine, type HistoryCardKind } from "./historyLines";

/** Provisório até o card visual (o glifo e o tom saíram do conteúdo da linha). */
const GLYPH: Record<HistoryCardKind, string> = {
  turnOpened: "▶", turn: "■", damage: "♥", heal: "♥", hp: "♥", master: "⚑", cancelled: "✕", system: "✦",
};
const TONE: Partial<Record<HistoryCardKind, "turn" | "hp" | "muted">> = {
  turnOpened: "turn", damage: "hp", heal: "hp", hp: "hp", system: "muted",
};

/**
 * A aba Histórico: o que o servidor guardou (REST: turnos, cenas, regime, rounds, master
 * actions), com os eventos ao vivo por cima
 * — `historyRows` já decidiu o que o REST cobre. O mais recente embaixo (a rolagem fica presa
 * ao fim). O que ESTE navegador declarou aparece com detalhe; o dos outros, não — a
 * declaração de um jogador nunca é projetada para a mesa.
 */
export default function EventStream({
  rows,
  nameOf,
  gridKind,
  loadFailed = false,
  footer,
  pinKey,
}: {
  rows: HistoryRow[];
  nameOf: (characterId: string) => string;
  gridKind: GridKind;
  /** O GET /history falhou (já depois da nova tentativa): as linhas são só as ao vivo. */
  loadFailed?: boolean;
  /** Vai depois da última linha, dentro do que rola — o histórico e o rodapé sobem juntos. */
  footer?: ReactNode;
  /** O que muda quando só o rodapé muda (ex.: as ações declaradas) — refaz o pin-ao-fim. */
  pinKey?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // jsdom não tem layout (scrollTo pode nem existir) — o pin-ao-fim só se verifica no browser.
    containerRef.current?.scrollTo?.({ top: containerRef.current?.scrollHeight ?? 0 });
  }, [rows, pinKey]);

  const loadError = loadFailed && <LoadError role="alert">Não foi possível carregar o histórico.</LoadError>;

  if (rows.length === 0) {
    return (
      <Wrapper>
        {loadError}
        <Container ref={containerRef}>
          {!loadError && <Empty>Nada aconteceu ainda. Turnos, dano e trocas de regime aparecem aqui.</Empty>}
          {footer}
        </Container>
      </Wrapper>
    );
  }

  return (
    <Wrapper>
      {loadError}
      <Container ref={containerRef}>
        <Lines>
          {rows.map((row) => {
            const line = rowLine(row, nameOf, gridKind);
            return (
              <Row key={row.key} data-testid="event-row" $tone={TONE[line.kind]}>
                <Icon aria-hidden>{GLYPH[line.kind]}</Icon>
                <span>
                  {line.text}
                  {line.details?.map((d, i) => <Detail key={i}>{d}</Detail>)}
                </span>
              </Row>
            );
          })}
        </Lines>
        {footer}
      </Container>
    </Wrapper>
  );
}

/** O aviso de falha fica fora do que rola — continua à vista com o histórico no fim. */
const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
`;

const Container = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  /* O vão do fim: no tablet em pé a cabeça do painel passa sobre o pé da coluna (ver AsideSurface). */
  padding: 8px 8px calc(8px + var(--aside-end-room, 0px));
  color: ${colors.textPrimary};
  font-size: 12px;
`;

const Lines = styled.ol`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const Row = styled.li<{ $tone?: "turn" | "hp" | "muted" }>`
  display: flex;
  gap: 8px;
  padding: 5px 6px;
  border-radius: 4px;
  line-height: 1.35;
  color: ${({ $tone }) => ($tone === "muted" ? colors.textPlaceholderStrong : colors.textPrimary)};
  background: ${({ $tone }) => ($tone === "turn" ? colors.surfaceInputHover : "transparent")};
`;

const Icon = styled.span`
  width: 12px;
  flex-shrink: 0;
  text-align: center;
  color: ${colors.textPlaceholderStrong};
`;

const Detail = styled.span`
  display: block;
  color: ${colors.textPlaceholderStrong};
`;

const LoadError = styled.p`
  margin: 0;
  padding: 8px 12px;
  color: ${colors.feedbackDanger};
  font-size: 12px;
`;

const Empty = styled.p`
  margin: 0;
  padding: 16px 12px;
  color: ${colors.textPlaceholderStrong};
  font-size: 12px;
  font-style: italic;
`;
