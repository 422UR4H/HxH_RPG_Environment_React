import { useState } from "react";
import styled from "styled-components";
import { MASTER_COLUMN_WIDTH } from "../../../../components/templates/MatchStageTemplate.styles";
import BlockableButton from "../../../../components/molecules/BlockableButton";
import { colors } from "../../../../styles/tokens";
import type { GridKind } from "../../../../types/tacticalMap";
import type { WsError } from "../../combat/combatErrorMessages";
import type { PendingReaction, QueuedAction, RemoveStatusEffectPayload, StatusEffect } from "../../combat/combatMessages";
import { describeHistoryAction, REACTION_KIND_LABELS } from "../../combat/combatText";
import { useMatchLayout } from "../../combat/useMatchLayout";
import { statusLabel } from "../statusCatalog";
import { ErrorBox, Ghost } from "./ConfirmApplyStep";
import NumberStepper from "./NumberStepper";
import StatusLayer, { ScrollBody } from "./StatusLayer";
import { hasColdEffects, REMOVE_SENT_TYPE, withoutRestoreRefused } from "./removeStatus";
import { removed, type SendStatus, useStatusCommand } from "./useStatusCommand";

export type RemoveStatusDialogProps = {
  effect: StatusEffect;
  characterId: string;
  characterName: string;
  statusEffects: Readonly<Record<string, readonly StatusEffect[]>>;
  lastError: WsError | null;
  send: SendStatus<RemoveStatusEffectPayload>;
  nameOf: (characterId: string) => string;
  gridKind: GridKind;
  /** Reducer do mestre: a ação como a fila a mostrava ao ser cancelada. */
  cancelledActions: Readonly<Record<string, QueuedAction>>;
  /** Reducer do mestre: a última descrição conhecida de cada reação pendente. */
  knownReactions: Readonly<Record<string, PendingReaction>>;
  /** Morto: a faixa da barra de vida da ficha. Sem ela, qualquer inteiro (o servidor recusa o resto). */
  hpRange?: { min: number; max: number };
  /** Remoção concluída: fecha tudo. */
  onClose: () => void;
  /** Cancelar: volta à edição. */
  onCancel: () => void;
};

/**
 * Tirar status (mestre). Com ações derrubadas: pergunta se devolve à fila. Morto: pergunta a vida ao voltar.
 * R8: pendente até o efeito sair da lista; recusa em `errorBox`.
 */
export default function RemoveStatusDialog({
  effect, characterId, characterName, statusEffects, lastError, send, nameOf, gridKind,
  cancelledActions, knownReactions, hpRange, onClose, onCancel,
}: RemoveStatusDialogProps) {
  const layout = useMatchLayout({ columnWidth: MASTER_COLUMN_WIDTH, queue: true });
  const asSheet = layout.stacked || layout.landscape;
  const command = useStatusCommand({
    statusEffects, lastError: withoutRestoreRefused(lastError), sentType: REMOVE_SENT_TYPE, onSuccess: onClose,
  });
  const [hp, setHp] = useState<number | undefined>(undefined);

  const status = statusLabel(effect);
  const state = status.toLowerCase();
  const remove = (extra: Partial<RemoveStatusEffectPayload> = {}) =>
    command.run(removed(characterId, effect.id), () => send({ statusEffectId: effect.id, ...extra }));

  const lost = [
    ...(effect.cancelledActionIds ?? []).map((id) => {
      const q = cancelledActions[id];
      return (q?.action && describeHistoryAction(q.action, nameOf, gridKind)) || "Uma ação da fila";
    }),
    ...(effect.swappedReactionIds ?? []).map((id) => {
      const r = knownReactions[id];
      return r ? `Reação: ${REACTION_KIND_LABELS[r.kind] ?? r.kind} (${nameOf(r.actorId)})` : "Uma reação";
    }),
  ];

  const cold = hasColdEffects(effect) && <ColdLead>O que veio do frio sai junto. Se ele estiver Caído, continua no chão.</ColdLead>;
  const many = lost.length > 1;
  const pending = command.pending;
  const error = command.error && <ErrorBox role="alert">{command.error.message}</ErrorBox>;
  let body;

  if (effect.kind === "dead") {
    body = (
      <>
        <Question>Tirar {status} de {characterName}?</Question>
        <div>
          <Label>Vida ao voltar</Label>
          <NumberStepper ariaLabel="Vida ao voltar" value={hp} onChange={setHp} min={hpRange?.min} max={hpRange?.max} allowUndefined />
        </div>
        <Help>
          {`Vazio: a vida fica onde está, nunca abaixo ${hpRange ? `de ${hpRange.min}` : "do mínimo"}.`}
          {hpRange && ` Vai de ${hpRange.min} a ${hpRange.max}.`}
        </Help>
        {error}
        <Foot>
          <Ghost type="button" onClick={onCancel}>Cancelar</Ghost>
          <Danger disabled={pending} onClick={() => remove(hp === undefined ? {} : { hp })}>
            {pending ? "Tirando…" : "Tirar"}
          </Danger>
        </Foot>
      </>
    );
  } else if (!lost.length) {
    body = (
      <>
        <Question>Tirar {status} de {characterName}?</Question>
        {cold}
        {error}
        <Foot>
          <Ghost type="button" onClick={onCancel}>Cancelar</Ghost>
          <Danger disabled={pending} onClick={() => remove()}>{pending ? "Tirando…" : "Tirar"}</Danger>
        </Foot>
      </>
    );
  } else {
    body = (
      <>
        <Question>Tirar {status} de {characterName}?</Question>
        {cold}
        <Lead>Quando ficou {state} neste turno, {characterName} perdeu {many ? "estas ações" : "esta ação"}:</Lead>
        <Lost role="list">{lost.map((l, i) => <li key={i}>{l}</li>)}</Lost>
        {error}
        <Choice type="button" disabled={pending} onClick={() => remove({ restoreCancelledActions: true })}>
          <b>{pending ? "Tirando…" : many ? "Tirar e devolver as ações" : "Tirar e devolver a ação"}</b>
          <small>{many ? "Elas voltam" : "Ela volta"} para a fila, no mesmo lugar.</small>
        </Choice>
        <Choice type="button" disabled={pending} onClick={() => remove({ restoreCancelledActions: false })}>
          <b>{many ? "Tirar sem devolver as ações" : "Tirar sem devolver a ação"}</b>
          <small>{characterName} terá que declarar de novo.</small>
        </Choice>
        <StretchFoot>
          <Ghost type="button" onClick={onCancel}>Cancelar</Ghost>
        </StretchFoot>
      </>
    );
  }

  // Folha: o corpo rola por dentro (celular deitado, ou muitas ações perdidas), e o Cancelar fica ao alcance. Esta
  // tela não tem cabeçalho que vaze acima da folha, então nada é cortado.
  return (
    <StatusLayer asSheet={asSheet} width={440} label="Tirar status">
      {asSheet ? <ScrollBody><Root>{body}</Root></ScrollBody> : <Root>{body}</Root>}
    </StatusLayer>
  );
}

// Na folha (que tem no mínimo a altura da de trás) ocupa a altura toda e o rodapé desce ao pé; na janela, sem efeito.
const Root = styled.div`
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
`;

const Question = styled.h2`
  margin: 0;
  font-size: 16px;
  font-weight: 700;
`;

const Lead = styled.p`
  margin: 0;
  font-size: 13px;
  color: ${colors.textMuted};
`;

const ColdLead = styled(Lead)`
  line-height: 1.4;
`;

// Texto de lista, não botão: sem borda nem fundo, alinhado com a frase de cima.
const Lost = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
  color: ${colors.textPrimary};

  li {
    display: flex;
    gap: 8px;
  }
  li + li { margin-top: 4px; }
  li::before {
    content: "•";
    flex: none;
    color: ${colors.textMuted};
  }
`;

const Label = styled.div`
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 700;
`;

const Help = styled.p`
  margin: 0;
  font-size: 12px;
  color: ${colors.textMuted};
`;

const Foot = styled.div`
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: auto;
`;

// O Cancelar sozinho no rodapé (sem Morto): desce ao pé da folha e segue na largura toda, como antes.
const StretchFoot = styled(Foot)`
  > button { flex: 1; }
`;

const Danger = styled(BlockableButton)`
  min-height: 44px;
  padding: 10px 18px;
  border: none;
  border-radius: 8px;
  background: ${colors.actionDestructive};
  color: ${colors.textPrimary};
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;

  &:disabled, &[aria-disabled="true"] { opacity: 0.6; cursor: not-allowed; }
`;

const Choice = styled.button`
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
  min-height: 44px;
  padding: 10px 14px;
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  background: ${colors.surfaceInput};
  color: ${colors.textPrimary};
  text-align: left;
  cursor: pointer;

  small { font-size: 12px; color: ${colors.textMuted}; }
  &:disabled { opacity: 0.6; cursor: not-allowed; }
`;
