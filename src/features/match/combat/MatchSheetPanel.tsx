import styled from "styled-components";
import { memo, useMemo } from "react";
import CharacterSheetTemplate from "../../sheet/CharacterSheetTemplate";
import { MATCH_SHEET_MODE } from "../../sheet/types/sheetMode";
import { useCharacterSheet } from "../../../hooks/useCharacterSheet";
import usePointerVerb from "../../../hooks/usePointerVerb";
import type { CharacterVitals } from "./combatMessages";
import { PanelHint } from "./panelStyles";

/** A ficha acompanha as barras da sessão. A referência por personagem preserva o memo. */
export default memo(MatchSheetPanel);

function MatchSheetPanel({
  token,
  sheetUuid,
  liveVitals,
  emptyHint,
}: {
  token: string;
  sheetUuid: string | undefined;
  liveVitals?: CharacterVitals;
  /** Texto sem ficha escolhida; o padrão é o do jogador (com o verbo do ponteiro). */
  emptyHint?: string;
}) {
  const verb = usePointerVerb();
  const { data, isLoading, error } = useCharacterSheet(token, sheetUuid);
  const charSheet = useMemo(() => {
    if (!data || !liveVitals) return data;
    return {
      ...data,
      status: {
        ...data.status,
        health: { ...data.status.health, ...liveVitals.hp },
        stamina: { ...data.status.stamina, ...liveVitals.sp },
      },
    };
  }, [data, liveVitals]);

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
