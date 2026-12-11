import { useEffect } from "react";
import styled from "styled-components";
import OverhangClose from "../../../components/molecules/OverhangClose";
import { colors } from "../../../styles/tokens";
import { CLOSE_OVERHANG } from "../../../styles/overhangClose";
import { combatErrorText } from "./combatErrorMessages";
import type { WsError } from "./combatErrorMessages";

export default function MatchErrorBanner({
  error,
  onDismiss,
}: {
  error: WsError | null;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(onDismiss, 6000);
    return () => clearTimeout(t);
  }, [error, onDismiss]);

  if (!error) return null;
  return (
    <Banner role="alert">
      <span>{combatErrorText(error.code, error.message, error.sentType)}</span>
      <OverhangClose label="Fechar aviso" onClose={onDismiss} up={BANNER_CLOSE} out={BANNER_CLOSE} />
    </Banner>
  );
}

// O X vaza do canto do aviso, 10 px para cima e para a direita; a borda de 1 px conta.
const BANNER_CLOSE = CLOSE_OVERHANG + 1;

// Só o X fecha: o aviso era clicável inteiro e sumia ao tocar para ler.
// Sem posição própria (relativo só para ancorar o X): a página empilha os avisos do palco num `StageNotices`.
const Banner = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  max-width: 100%;
  /* À direita sobra lugar para o X, que ocupa 26 px dentro do aviso. */
  padding: 10px 36px 10px 14px;
  border-radius: 6px;
  border: 1px solid ${colors.feedbackDanger};
  background: ${colors.surfaceSidebar};
  color: ${colors.textPrimary};
  font-size: 13px;
`;
