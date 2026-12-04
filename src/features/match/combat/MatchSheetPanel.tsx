import styled from "styled-components";
import { memo, useMemo } from "react";
import CharacterSheetTemplate from "../../sheet/CharacterSheetTemplate";
import { MATCH_SHEET_MODE } from "../../sheet/types/sheetMode";
import { useCharacterSheet } from "../../../hooks/useCharacterSheet";
import usePointerVerb from "../../../hooks/usePointerVerb";
import { PanelHint } from "./panelStyles";

/**
 * A ficha dentro da partida (F3), na zona `panel`. Só leitura. O HP é o ao vivo
 * (`character_hp_changed`) sobre o REST; o REST é rebuscado a cada reconexão
 * (`match_full_state` invalida a query `["characterSheet", token]`).
 *
 * `memo`: a ficha é cara (container queries, diagramas animados) e fica montada escondida; abrir,
 * fechar ou qualquer outra mudança da página não a re-renderiza. As props são estáveis: `liveHp` é
 * `state.hp[id]`, que o reducer só troca quando o HP daquele personagem muda. A rebusca do REST
 * chega pela query, por dentro do memo.
 */
export default memo(MatchSheetPanel);

function MatchSheetPanel({
  token,
  sheetUuid,
  liveHp,
  emptyHint,
}: {
  token: string;
  sheetUuid: string | undefined;
  liveHp?: { hp: number; maxHp: number };
  /** Texto sem ficha escolhida; o padrão é o do jogador (com o verbo do ponteiro). */
  emptyHint?: string;
}) {
  const verb = usePointerVerb();
  const { data, isLoading, error } = useCharacterSheet(token, sheetUuid);
  const charSheet = useMemo(() => {
    if (!data || !liveHp) return data;
    return {
      ...data,
      status: { ...data.status, health: { ...data.status.health, current: liveHp.hp, max: liveHp.maxHp } },
    };
  }, [data, liveHp]);

  if (!sheetUuid) {
    return (
      <Empty data-testid="match-sheet-empty">
        <PanelHint>{emptyHint ?? `${verb} num personagem para ver a ficha.`}</PanelHint>
      </Empty>
    );
  }

  return (
    <Wrapper data-testid="match-sheet">
      <CharacterSheetTemplate
        sheetMode={MATCH_SHEET_MODE}
        data={{ charSheet, isLoading, error: error ? "Não foi possível carregar a ficha." : null }}
      />
    </Wrapper>
  );
}

// BF1: container de bloco, não flex — como item de um flex column (o Wrapper da página),
// margin auto cancelava o stretch e o container-type: inline-size do template ficava sem
// largura de conteúdo (media 0px). Bloco dá ao template a largura do painel.
const Wrapper = styled.div`
  min-height: 0;
`;

// Estado vazio no meio do painel, não uma linha perdida no canto.
const Empty = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 160px;
  padding: 16px;
  text-align: center;
`;
