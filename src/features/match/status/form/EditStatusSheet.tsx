import { useEffect, useState } from "react";
import styled from "styled-components";
import { MASTER_COLUMN_WIDTH } from "../../../../components/templates/MatchStageTemplate.styles";
import { colors } from "../../../../styles/tokens";
import type { WsError } from "../../combat/combatErrorMessages";
import type { EditStatusEffectPayload, StatusEffect, StatusEffectKind } from "../../combat/combatMessages";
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
import StatusLayer, { ScrollBody, WindowBody, WindowClose, WindowFoot, WindowHead } from "./StatusLayer";
import StatusSheetHeader, { StatusTitle } from "./StatusSheetHeader";
import { useStatusCommand } from "./useStatusCommand";

const EDIT_SENT_TYPE = "edit_status_effect";

// Kinds sem parâmetros: `params` é omitido (ausente = intocado). Nos demais vai inteiro, mesmo `{}` (limpa).
const NO_PARAMS: ReadonlySet<StatusEffectKind> = new Set([
  "unconscious", "restrained", "prone", "airborne", "openGuard", "asphyxiating", "hidden", "dead",
]);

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
  sendEdit: (payload: EditStatusEffectPayload) => void;
  lastError: WsError | null;
  onClose: () => void;
};

/**
 * Editar status (mestre): o formulário do kind sem a escolha do status e sem "Aplicar em"; "Quem vê → Escolher"
 * mostra só a coluna Vê (R5). "Tirar status" abre o diálogo quando há o que perguntar, senão remove direto.
 * Se o efeito some da lista enquanto a edição está aberta (tirado em outro lugar), a tela se fecha.
 */
export default function EditStatusSheet(props: EditStatusSheetProps) {
  const { effect, characterId, characterName, rows, statusEffects, ownerOf, sendEdit, send, lastError, onClose } = props;
  const layout = useMatchLayout({ columnWidth: MASTER_COLUMN_WIDTH, queue: true });
  const asSheet = layout.stacked || layout.landscape;

  const [initialValues] = useState<StatusFormValues>(() => {
    const v = fromEffect(effect);
    const seers = rows.filter((r) => !r.isNpc && v.seerPlayerIds.includes(ownerOf(r.characterId).ownerUserId ?? "")).map((r) => r.characterId);
    return { ...v, seers };
  });
  const [values, setValues] = useState<StatusFormValues>(initialValues);
  const [removing, setRemoving] = useState(false);
  const patch = (p: Partial<StatusFormValues>) => setValues((v) => ({ ...v, ...p }));

  const live = (statusEffects[characterId] ?? []).some((e) => e.id === effect.id);
  useEffect(() => { if (!live) onClose(); }, [live, onClose]);

  const edit = useStatusCommand({ statusEffects, lastError, sentType: EDIT_SENT_TYPE, onSuccess: onClose });
  const direct = useStatusCommand({
    statusEffects, lastError: withoutRestoreRefused(lastError), sentType: REMOVE_SENT_TYPE, onSuccess: onClose,
  });
  const busy = edit.pending || direct.pending;

  const found = PICKER_ITEMS.find((i) => i.kind === effect.kind && i.sense === effect.sense && i.aptitude === effect.aptitude);
  const item = { key: found?.key ?? effect.kind, kind: effect.kind };
  const isDead = effect.kind === "dead";
  const verdict = validate(values, { mode: "edit", recipientIds: [], ownerOf });
  const blockedReason = verdict.ok ? undefined : verdict.reason;

  const buildPayload = (v: StatusFormValues): EditStatusEffectPayload => {
    const payload = toEditPayload(effect.id, v, ownerOf);
    if (NO_PARAMS.has(effect.kind)) delete payload.params;
    return payload;
  };
  const save = () => {
    if (!verdict.ok) return;
    const payload = buildPayload(values);
    // Nada mudou: o servidor não responde a uma edição idêntica, e a tela ficaria presa em "Salvando…".
    if (sameEdit(payload, buildPayload(initialValues))) { onClose(); return; }
    edit.run([characterId], () => sendEdit(payload));
  };
  const removeClick = () => {
    if (needsRemoveDialog(effect)) setRemoving(true);
    else direct.run([characterId], () => send({ statusEffectId: effect.id }));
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
      <SameWidth>
        <Ghost type="button" onClick={onClose}>{isDead ? "Fechar" : "Cancelar"}</Ghost>
        {!isDead && (
          <Primary blockedReason={blockedReason} stretch disabled={busy} onClick={save}>
            {edit.pending ? "Salvando…" : "Salvar"}
          </Primary>
        )}
      </SameWidth>
    </Foot>
  );
  const fields = !isDead && (
    <>
      <StatusFormFields item={item} values={values} onChange={patch} rows={rows} layout={asSheet ? "stack" : "grid"} />
      {choose}
    </>
  );

  if (asSheet) {
    return (
      <StatusLayer asSheet label="Editar status" onDismiss={onClose}>
        <StatusSheetHeader
          icon={statusIcon(effect)} color={statusColor(effect)} title={name} description={describeItem(effect)} onClose={onClose}
        />
        <Sub>Editar status · em {characterName}</Sub>
        <ScrollBody>{fields}</ScrollBody>
        {errorBox}
        {foot}
      </StatusLayer>
    );
  }
  return (
    <StatusLayer asSheet={false} width={500} label="Editar status" onDismiss={onClose}>
      <WindowHead>
        <WindowTitle>Editar status<small>em {characterName}</small></WindowTitle>
        <WindowClose onClose={onClose} />
      </WindowHead>
      <WindowBody>
        <StatusTitle icon={statusIcon(effect)} color={statusColor(effect)} title={name} description={describeItem(effect)} />
        {fields}
      </WindowBody>
      {errorBox && <ErrorWrap>{errorBox}</ErrorWrap>}
      <WindowFoot>{foot}</WindowFoot>
    </StatusLayer>
  );
}

/** Compara dois payloads de edição; a ordem de `playerIds` não importa. */
function sameEdit(a: EditStatusEffectPayload, b: EditStatusEffectPayload): boolean {
  const norm = (p: EditStatusEffectPayload) => {
    const v = p.visibility;
    return JSON.stringify({ ...p, visibility: v?.mode === "players" ? { ...v, playerIds: [...v.playerIds].sort() } : v });
  };
  return norm(a) === norm(b);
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

const ErrorWrap = styled.div`
  padding: 0 14px 10px;
`;

const Foot = styled.div`
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
`;

const Spacer = styled.span`
  flex: 1;
`;

// Cancelar e Salvar do mesmo tamanho: colunas `1fr` numa grade que encolhe ao conteúdo tomam a largura do maior.
const SameWidth = styled.div`
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 8px;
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
