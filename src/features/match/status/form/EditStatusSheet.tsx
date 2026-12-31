import { useEffect, useState } from "react";
import styled from "styled-components";
import { MASTER_COLUMN_WIDTH } from "../../../../components/templates/MatchStageTemplate.styles";
import { colors } from "../../../../styles/tokens";
import type { WsError } from "../../combat/combatErrorMessages";
import type { EditStatusEffectPayload, StatusEffect } from "../../combat/combatMessages";
import { useMatchLayout } from "../../combat/useMatchLayout";
import { statusColor, statusIcon, statusLabel } from "../statusCatalog";
import { describeItem, fromEffect, PICKER_ITEMS, toEditPayload, validate, type StatusFormValues } from "../statusForm";
import type { StatusOwner } from "../statusVisibility";
import ApplyToBox from "./ApplyToBox";
import type { CharacterRow } from "./characterRow";
import { ErrorBox, Ghost, Primary } from "./ConfirmApplyStep";
import { needsRemoveDialog, REMOVE_SENT_TYPE, withoutRestoreRefused } from "./removeStatus";
import RemoveStatusDialog, { type RemoveStatusDialogProps } from "./RemoveStatusDialog";
import StatusFormFields from "./StatusFormFields";
import StatusLayer, { FormScrollBody, WindowBody, WindowClose, WindowHead } from "./StatusLayer";
import { SheetHeaderBar, StatusTitle } from "./StatusSheetHeader";
import { useRecoveryPicker } from "./useRecoveryPicker";
import { edited, removed, type SendStatus, useStatusCommand } from "./useStatusCommand";

const EDIT_SENT_TYPE = "edit_status_effect";

export type EditStatusSheetProps = Pick<
  RemoveStatusDialogProps,
  "send" | "nameOf" | "gridKind" | "cancelledActions" | "knownReactions" | "hpRange"
> & {
  /** O efeito aberto (o que o mestre tocou na lista). */
  effect: StatusEffect;
  characterId: string;
  characterName: string;
  /** Os personagens da partida (a lista de "Quem vê" e o Controlado). */
  rows: readonly CharacterRow[];
  statusEffects: Readonly<Record<string, readonly StatusEffect[]>>;
  ownerOf: (characterId: string) => StatusOwner;
  /** `edit_status_effect`. (`send` vem do Tirar: `remove_status_effect`.) */
  sendEdit: SendStatus<EditStatusEffectPayload>;
  lastError: WsError | null;
  onClose: () => void;
};

/**
 * Editar status (mestre): o formulário do kind sem a escolha do status e sem "Aplicar em"; "Quem vê → Escolher"
 * mostra só a coluna Vê (R5). "Tirar status" abre o diálogo quando há o que perguntar, senão remove direto.
 * Se o efeito some da lista enquanto a edição está aberta (tirado em outro lugar), a tela se fecha.
 */
export default function EditStatusSheet(props: EditStatusSheetProps) {
  const { characterId, characterName, rows, statusEffects, ownerOf, sendEdit, send, lastError, onClose } = props;
  const layout = useMatchLayout({ columnWidth: MASTER_COLUMN_WIDTH, queue: true });
  const asSheet = layout.stacked || layout.landscape;

  const [draft, setDraft] = useState<Partial<StatusFormValues>>({});
  const [removing, setRemoving] = useState(false);
  const patch = (p: Partial<StatusFormValues>) => setDraft((v) => ({ ...v, ...p }));
  const live = statusEffects[characterId]?.find((e) => e.id === props.effect.id);
  const effect = live ?? props.effect;
  const saved = fromEffect(effect);
  const seers = rows.filter((r) => !r.isNpc && saved.seerPlayerIds.includes(ownerOf(r.characterId).ownerUserId ?? "")).map((r) => r.characterId);
  const values = { ...saved, seers, ...draft };
  const { picker, openTest } = useRecoveryPicker(asSheet, values, patch, onClose);

  const edit = useStatusCommand({ statusEffects, lastError, sentType: EDIT_SENT_TYPE, onSuccess: onClose });
  const direct = useStatusCommand({
    statusEffects, lastError: withoutRestoreRefused(lastError), sentType: REMOVE_SENT_TYPE, onSuccess: onClose,
  });
  const busy = edit.pending || direct.pending;
  useEffect(() => {
    if (!live && !busy && !removing) onClose();
  }, [live, busy, removing, onClose]);

  const found = PICKER_ITEMS.find((i) => i.kind === effect.kind && i.sense === effect.sense && i.aptitude === effect.aptitude);
  const item = { key: found?.key ?? effect.kind, kind: effect.kind };
  const isDead = effect.kind === "dead";
  const verdict = validate(values, { mode: "edit", recipientIds: [characterId], ownerOf });
  const blockedReason = verdict.ok ? undefined : verdict.reason;

  const save = () => {
    if (!verdict.ok) return;
    const payload = toEditPayload(effect, values, ownerOf);
    // Sem alteração o servidor não emite uma lista nova.
    if (!payload.params && payload.alias === undefined && !payload.visibility) { onClose(); return; }
    edit.run(edited(characterId, payload), () => sendEdit(payload));
  };
  const removeClick = () => {
    if (needsRemoveDialog(effect)) setRemoving(true);
    else direct.run(removed(characterId, effect.id), () => send({ statusEffectId: effect.id }));
  };

  if (removing) {
    return (
      <RemoveStatusDialog
        effect={effect} characterId={characterId} characterName={characterName} statusEffects={statusEffects}
        lastError={lastError} send={send} nameOf={props.nameOf} gridKind={props.gridKind}
        cancelledActions={props.cancelledActions} knownReactions={props.knownReactions} hpRange={props.hpRange}
        onClose={onClose} onCancel={() => setRemoving(false)}
      />
    );
  }

  const name = statusLabel(effect);
  const error = edit.error ?? direct.error;
  const errorBox = error && <ErrorBox role="alert">{error.message}</ErrorBox>;
  const choose = values.whoSees === "choose" && (
    <ApplyToBox
      mode="seersOnly" title="Quem vê" defaultOpen rows={rows} recipientIds={[]} seers={values.seers} showSeers
      alreadyHasIds={[]} onChange={(next) => patch({ seers: next.seers })}
    />
  );
  const foot = (
    <Foot>
      <Remove type="button" disabled={busy} onClick={removeClick}>{direct.pending ? "Tirando…" : "Tirar status"}</Remove>
      <Spacer />
      <Ghost type="button" onClick={onClose}>{isDead ? "Fechar" : "Cancelar"}</Ghost>
      {!isDead && (
        <Primary blockedReason={blockedReason} disabled={busy} onClick={save}>
          {edit.pending ? "Salvando…" : "Salvar"}
        </Primary>
      )}
    </Foot>
  );
  const fields = !isDead && (
    <>
      <StatusFormFields item={item} values={values} onChange={patch} rows={rows} effect={effect}
        recipients={[characterId]} openTest={openTest} layout={layout.sheetReplacesColumn || asSheet ? "stack" : "grid"} />
      {choose}
    </>
  );

  const title = <StatusTitle icon={statusIcon(effect)} color={statusColor(effect)} title={name} description={describeItem(effect)} />;
  const body = <>{fields}{errorBox}{foot}</>;
  return (
    <StatusLayer asSheet={asSheet} width={500} label="Editar status" onDismiss={onClose} picker={picker}>
      {asSheet ? (
        <>
          <SheetHeaderBar onClose={onClose} />
          <FormScrollBody besideClose>
            {title}
            <Sub>Editar status · em {characterName}</Sub>
            {body}
          </FormScrollBody>
        </>
      ) : (
        <>
          <WindowHead>
            <WindowTitle>Editar status<small>em {characterName}</small></WindowTitle>
            <WindowClose onClose={onClose} />
          </WindowHead>
          <WindowBody>{title}{body}</WindowBody>
        </>
      )}
    </StatusLayer>
  );
}

const WindowTitle = styled.span`
  font-size: 16px;
  font-weight: 700;

  small { margin-left: 6px; font-size: 12.5px; font-weight: 400; color: ${colors.textMuted}; }
`;

const Sub = styled.div`
  font-size: 12.5px;
  color: ${colors.textMuted};
`;

const Foot = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const Spacer = styled.span`
  flex: 1;
`;

// Ação destrutiva do site: texto `actionDestructiveText` sobre o painel, caixa vazada, à esquerda.
const Remove = styled.button`
  min-height: 44px;
  padding: 10px 16px;
  border: 1px solid ${colors.actionDestructive};
  border-radius: 8px;
  background: transparent;
  color: ${colors.actionDestructiveText};
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;

  &:disabled { opacity: 0.6; cursor: not-allowed; }
`;
