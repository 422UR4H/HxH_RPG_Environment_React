import styled from "styled-components";
import OverhangClose from "../../../components/molecules/OverhangClose";
import { colors } from "../../../styles/tokens";
import { CLOSE_OVERHANG } from "../../../styles/overhangClose";

/**
 * Declaradas que o servidor perdeu (B12/F10). Persistente — ao contrário do
 * `MatchErrorBanner`, não some sozinho: o jogador precisa saber que a ação não está mais na
 * fila, ou fica esperando um turno que não vem.
 */
export default function LostDeclaredNotice({
  count,
  restoredCount,
  onDismiss,
}: {
  count: number;
  /** Quantos rascunhos voltaram de fato — um rascunho que o jogador já tinha começado fica. */
  restoredCount: number;
  onDismiss: () => void;
}) {
  if (count === 0) return null;
  const what = count === 1 ? "1 ação" : `${count} ações`;
  const draft =
    restoredCount === 0
      ? "Confira e declare de novo se ainda quiser."
      : restoredCount >= count
        ? "O rascunho voltou para o compositor — confira e declare de novo."
        : `O rascunho de ${restoredCount} delas voltou para o compositor — confira e declare de novo.`;
  return (
    <Notice role="status">
      <span>
        O servidor perdeu {what} que você tinha declarado. {draft}
      </span>
      <OverhangClose label="Fechar aviso" onClose={onDismiss} up={NOTICE_CLOSE} out={NOTICE_CLOSE} />
    </Notice>
  );
}

// O X vaza do canto do aviso, 10 px para cima e para a direita; a borda de 1 px conta.
const NOTICE_CLOSE = CLOSE_OVERHANG + 1;

const Notice = styled.div`
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  max-width: 100%;
  /* À direita sobra lugar para o X, que ocupa 26 px dentro do aviso. */
  padding: 10px 36px 10px 14px;
  border-radius: 6px;
  border: 1px solid ${colors.feedbackWarningBorder};
  background: ${colors.surfaceSidebar};
  color: ${colors.textPrimary};
  font-size: 13px;
`;
