import { memo, useEffect, useRef, type ReactNode } from "react";
import styled from "styled-components";
import { colors } from "../../../styles/tokens";
import type { GridKind } from "../../../types/tacticalMap";
import type { HistoryRow } from "./historyRows";
import { rowLine } from "./historyLines";
import HistoryCard from "./HistoryCard";

/**
 * A aba Histórico: o que o servidor guardou (REST: turnos, cenas, regime, rounds, master
 * actions), com os eventos ao vivo por cima
 * — `historyRows` já decidiu o que o REST cobre. O mais recente embaixo (a rolagem fica presa
 * ao fim). O que ESTE navegador declarou aparece com detalhe; o dos outros, não — a
 * declaração de um jogador nunca é projetada para a mesa.
 */
export default memo(EventStream);

/** `memo`: abrir e fechar o Histórico ou a ficha não refaz as linhas — só linhas, nomes ou rodapé novos. */
function EventStream({
  rows,
  nameOf,
  gridKind,
  loadFailed = false,
  footer,
  pinKey,
  onReveal,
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
  /** Só o mestre: o "Revelar" dos eventos de status. Tem de ser estável (memo); no jogador não existe. */
  onReveal?: (effectId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // jsdom não tem layout (scrollTo pode nem existir) — o pin-ao-fim só se verifica no browser.
    containerRef.current?.scrollTo?.({ top: containerRef.current?.scrollHeight ?? 0 });
  }, [rows, pinKey]);

  useEffect(() => {
    const list = containerRef.current;
    if (!list) return;
    // Se a Ação encurta a janela, mantenha o fim à vista só para quem já estava nele.
    let height = list.clientHeight;
    const observer = new ResizeObserver(() => {
      const next = list.clientHeight;
      if (!next) return;
      if (!height || (next < height && list.scrollHeight - list.scrollTop <= height + 1)) {
        list.scrollTo?.({ top: list.scrollHeight });
      }
      height = next;
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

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
          {rows.map((row) => (
            <HistoryCard key={row.key} line={rowLine(row, nameOf, gridKind)} onReveal={onReveal} />
          ))}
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
  gap: 4px;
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
