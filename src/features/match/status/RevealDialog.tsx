import styled from "styled-components";
import { errorBox } from "../../../styles/errorBox";
import { useRevealStatusEffect } from "../../../hooks/useRevealStatusEffect";
import { getApiErrorDetail } from "../../../utils/apiError";
import {
  AccentConfirmButton, Buttons, CancelButton, Dialog, DialogHint, DialogTitle, Overlay,
} from "../combat/dialogStyles";

/** O que o diálogo vai revelar e como se apresenta (o histórico e o "tirou o Escondido" mudam o título e o "Cancelar"). */
export type RevealTarget = {
  /** `statusEffect.id` (ou o id de um Escondido do `concealedBy`). */
  effectId: string;
  title: string;
  /** Padrão "Cancelar"; ao tirar o Escondido é "Agora não". */
  cancelLabel?: string;
};

export const REVEAL_FOR_ALL_TITLE = "Revelar para todos?";
const REVEAL_HINT = "Todos passam a ver isso no histórico, inclusive quem não estava vendo. Não se desfaz.";
const REVEAL_ERROR_FALLBACK = "Não foi possível revelar agora.";

/**
 * Revelar é para todos e não se desfaz (R19): pede confirmação, manda o `POST …/reveal` e, no
 * sucesso, fecha — o hook relê o histórico. Enquanto envia, os botões travam; a recusa do servidor
 * (`detail`) aparece dentro do diálogo, que continua aberto.
 */
export default function RevealDialog({ target, token, matchId, onClose }: {
  target: RevealTarget | null;
  token: string | null;
  matchId: string | undefined;
  onClose: () => void;
}) {
  // Uma instância por abertura: reabrir começa sem o erro nem o "Revelando…" da vez anterior.
  return target ? <OpenDialog key={target.effectId} target={target} token={token} matchId={matchId} onClose={onClose} /> : null;
}

function OpenDialog({ target, token, matchId, onClose }: {
  target: RevealTarget;
  token: string | null;
  matchId: string | undefined;
  onClose: () => void;
}) {
  const reveal = useRevealStatusEffect(token, matchId);
  const pending = reveal.isPending;
  const cancel = () => {
    if (!pending) onClose();
  };
  return (
    <Overlay onClick={cancel}>
      <Dialog role="dialog" aria-modal="true" aria-labelledby="reveal-title" onClick={(e) => e.stopPropagation()}>
        <DialogTitle id="reveal-title">{target.title}</DialogTitle>
        <DialogHint>{REVEAL_HINT}</DialogHint>
        {reveal.isError && <ErrorMessage role="alert">{getApiErrorDetail(reveal.error) ?? REVEAL_ERROR_FALLBACK}</ErrorMessage>}
        <Buttons>
          <CancelButton type="button" onClick={cancel} disabled={pending}>
            {target.cancelLabel ?? "Cancelar"}
          </CancelButton>
          <AccentConfirmButton
            type="button"
            disabled={pending}
            onClick={() => reveal.mutate(target.effectId, { onSuccess: onClose })}
          >
            {pending ? "Revelando…" : "Revelar"}
          </AccentConfirmButton>
        </Buttons>
      </Dialog>
    </Overlay>
  );
}

const ErrorMessage = styled.p`
  ${errorBox}
  margin: 0;
  font-size: 13px;
`;
