import { useRef, useState } from "react";
import styled, { css, keyframes } from "styled-components";
import { MASTER_COLUMN_WIDTH } from "../../../../components/templates/MatchStageTemplate.styles";
import { MOTION_OPEN_EASING, MOTION_OPEN_MS } from "../../../../styles/motion";
import { colors } from "../../../../styles/tokens";
import type { WsError } from "../../combat/combatErrorMessages";
import type { ApplyStatusEffectPayload, StatusEffect } from "../../combat/combatMessages";
import { useMatchLayout } from "../../combat/useMatchLayout";
import {
  alreadyHas, applyButtonLabel, describeItem, PICKER_ITEMS, sameIds, validate,
  type StatusFormValues, type StatusPickerItem,
} from "../statusForm";
import type { StatusOwner } from "../statusVisibility";
import { application } from "./application";
import { useRecoveryPicker } from "./useRecoveryPicker";
import ApplyToBox from "./ApplyToBox";
import type { CharacterRow } from "./characterRow";
import { WINDOW_BORDER } from "./closePlacement";
import ConfirmApplyStep, { ErrorBox, Ghost, Primary } from "./ConfirmApplyStep";
import StatusFormFields from "./StatusFormFields";
import StatusLayer, { FormScrollBody, WindowBody, WindowClose, WindowHead } from "./StatusLayer";
import StatusPicker from "./StatusPicker";
import StatusBottomSheet from "./StatusBottomSheet";
import { SheetHeaderBar, StatusTitle } from "./StatusSheetHeader";
import { applied, type SendStatus, useStatusCommand } from "./useStatusCommand";

export type ApplyStatusSheetProps = {
  /** Os personagens da partida (peça de gungi, nome, classe). */
  rows: readonly CharacterRow[];
  statusEffects: Readonly<Record<string, readonly StatusEffect[]>>;
  ownerOf: (characterId: string) => StatusOwner;
  /** Já abre marcado em "Aplicar em". */
  initialRecipientId: string;
  send: SendStatus<ApplyStatusEffectPayload>;
  lastError: WsError | null;
  onClose: () => void;
};

type Step = "pick" | "form" | "confirm";
const SENT_TYPE = "apply_status_effect";
const EMPTY: readonly string[] = [];
/** A coluna da lista de status, na janela; sem status escolhido a janela é só ela. */
const PICKER_WIDTH = 540;
const NARROW_WINDOW_WIDTH = PICKER_WIDTH + 2 * WINDOW_BORDER;
const WIDE_WINDOW_WIDTH = 1060;

/**
 * Aplicar status (mestre). R1: folha quando a mesa está empilhada ou no celular deitado; janela nos demais.
 * Folha: a lista de status em bottom sheet → formulário (Voltar volta à lista). Janela: só a lista até escolher um status; aí a
 * janela alarga e o formulário entra à direita.
 * Mais de um em "Aplicar em" passa pelo Confira. R8: o envio fica pendente até o servidor responder.
 */
export default function ApplyStatusSheet({
  rows, statusEffects, ownerOf, initialRecipientId, send, lastError, onClose,
}: ApplyStatusSheetProps) {
  const layout = useMatchLayout({ columnWidth: MASTER_COLUMN_WIDTH, queue: true });
  const asSheet = layout.stacked || layout.landscape;

  const [item, setItem] = useState<StatusPickerItem | null>(null);
  const [draft, setDraft] = useState<Partial<StatusFormValues>>({});
  const [step, setStep] = useState<Step>("pick");
  // A janela só cresce (e o formulário só entra) na 1ª escolha de status: voltar do Confira ou de uma recusa
  // reaproveita a janela já larga e não reanima.
  const grew = useRef(false);
  // A lista em bottom sheet sobe de baixo só na abertura; de volta do formulário (Voltar), aparece no lugar.
  const [backFromForm, setBackFromForm] = useState(false);
  const [recipientIds, setRecipientIds] = useState<readonly string[]>([initialRecipientId]);
  // Quem o servidor disse que já tem o efeito (status_effect_exists): vale só para o status escolhido.
  const [knownHave, setKnownHave] = useState<readonly string[]>(EMPTY);
  const [seers, setSeers] = useState<string[]>(() => (rows.find((r) => r.characterId === initialRecipientId)?.isNpc === false ? [initialRecipientId] : []));

  const command = useStatusCommand({ statusEffects, lastError, sentType: SENT_TYPE, onSuccess: onClose });

  // Recusa por status já aplicado (status_effect_exists): marca esses personagens, tira-os de Recebe e volta ao formulário (nada foi aplicado).
  const [seenError, setSeenError] = useState<WsError | null>(null);
  if (command.error !== seenError) {
    setSeenError(command.error);
    const ids = command.error?.code === "status_effect_exists" ? command.error.characterIds ?? EMPTY : EMPTY;
    if (ids.length > 0) {
      setKnownHave((prev) => [...new Set([...prev, ...ids])]);
      setRecipientIds((prev) => prev.filter((id) => !ids.includes(id)));
      setStep("form");
    }
  }

  const hasIt = (id: string) => knownHave.includes(id) || (item !== null && alreadyHas(statusEffects, id, item));
  const recipients = recipientIds.filter((id) => !hasIt(id));
  const recipientRows = rows.filter((r) => recipients.includes(r.characterId));
  const alreadyHasIds = rows.filter((r) => hasIt(r.characterId)).map((r) => r.characterId);
  const hasKeys = new Set(
    recipientIds.length === 0 ? [] : PICKER_ITEMS.filter((it) => recipientIds.every((id) => alreadyHas(statusEffects, id, it))).map((it) => it.key),
  );

  const pick = (next: StatusPickerItem) => {
    command.reset();
    setItem(next);
    setDraft({});
    setKnownHave(EMPTY);
    setStep("form");
  };
  const patch = (p: Partial<StatusFormValues>) => setDraft((v) => ({ ...v, ...p }));
  const form = item && application({ item, draft, recipients, statusEffects, rows, ownerOf, seers });
  const values = form?.values ?? null;
  const { picker, openTest } = useRecoveryPicker(asSheet, values, patch, onClose);
  const names = recipientRows.map((r) => r.name);
  const verdict = !values
    ? { ok: false as const, reason: "Escolha um status." }
    : validate(values, { mode: "apply", recipientIds: recipients, ownerOf });
  const blockedReason = verdict.ok ? undefined : verdict.reason;

  const submit = () => {
    if (!form || !verdict.ok) return;
    const { payload, unchanged } = form;
    // Sem pontos e sem outra alteração, não há evento para aguardar.
    if (unchanged) {
      onClose();
      return;
    }
    command.run(applied(payload), () => send(payload));
  };
  const primary = () => (recipients.length > 1 ? setStep("confirm") : submit());

  const applyTo = values && (
    <ApplyToBox
      rows={rows}
      recipientIds={recipients}
      seers={values.seers}
      showSeers={values.whoSees === "choose"}
      alreadyHasIds={alreadyHasIds}
      defaultOpen={knownHave.length > 0}
      onChange={(next) => {
        // Marcar um alvo adiciona o olho por padrão, mas não constitui uma edição da lista na soma.
        if (sameIds(next.recipientIds, recipients) || draft.seers || draft.whoSees === "choose") {
          patch({ seers: next.seers });
        }
        setRecipientIds(next.recipientIds);
        setSeers(next.seers);
      }}
    />
  );

  const footer = (
    <Foot>
      {!asSheet && <Ghost type="button" onClick={onClose}>Cancelar</Ghost>}
      <Primary
        blockedReason={blockedReason}
        disabled={command.pending}
        onClick={primary}
      >
        {command.pending ? "Aplicando…" : applyButtonLabel(item ? names : [], form?.verb)}
      </Primary>
    </Foot>
  );
  const errorBox = command.error && step !== "confirm" && <ErrorBox role="alert">{command.error.message}</ErrorBox>;

  const confirm = item && form && (
    <ConfirmApplyStep item={item} values={form.values} recipients={recipientRows} rows={rows}
      pending={command.pending} error={command.error} onBack={() => setStep("form")} onConfirm={submit}
      onClose={onClose} inWindow={!asSheet} verb={form.verb} mixedAlias={form.mixedAlias}
      mixedVisibility={form.mixedVisibility} newIds={form.newIds} blockedReason={blockedReason} />
  );
  const body = item && form && (
    <>
      <StatusTitle icon={item.icon} color={item.color} title={item.name} description={describeItem(item)} />
      <StatusFormFields key={item.key} item={item} values={form.values} onChange={patch} rows={rows}
        recipients={recipients} openTest={openTest} mixedAlias={form.mixedAlias} mixedVisibility={form.mixedVisibility}
        sums={form.sums.map(({ id, before, after }) => (
          <Sum key={id}>
            <span>{rows.find((r) => r.characterId === id)?.name} tem <b>{before}</b></span>
            <span>fica com <b>{after}</b></span>
          </Sum>
        ))} />
      {applyTo}
      {errorBox}
      {footer}
    </>
  );

  if (step === "confirm" && confirm) {
    return <StatusLayer asSheet={asSheet} width={440} label="Confira" onDismiss={onClose}>{confirm}</StatusLayer>;
  }
  if (asSheet) {
    if (step === "pick" || !item || !values) {
      return (
        <StatusBottomSheet
          label="Aplicar status"
          animateIn={!backFromForm}
          titleScrolls={layout.landscape}
          onDismiss={onClose}
          title={<Title><b>Aplicar status</b><small>· em {names.join(", ")}</small></Title>}
        >
          <StatusPicker layout="list" selectedKey={item?.key} hasKeys={hasKeys} onPick={pick} />
        </StatusBottomSheet>
      );
    }
    const back = () => { setStep("pick"); setBackFromForm(true); };
    return (
      <StatusLayer asSheet label="Aplicar status" onDismiss={onClose} picker={picker}>
        <SheetHeaderBar onBack={back} onClose={onClose} />
        <FormScrollBody>{body}</FormScrollBody>
      </StatusLayer>
    );
  }

  const chosen = item !== null && values !== null;
  return (
    <StatusLayer
      asSheet={false}
      width={chosen ? WIDE_WINDOW_WIDTH : NARROW_WINDOW_WIDTH}
      picker={picker}
      growFrom={chosen && !grew.current ? NARROW_WINDOW_WIDTH : undefined}
      onGrown={() => { grew.current = true; }}
      label="Aplicar status"
      onDismiss={onClose}
    >
      <WindowHead>
        <WindowTitle>Aplicar status<small>em {names.join(", ")}</small></WindowTitle>
        <WindowClose onClose={onClose} />
      </WindowHead>
      <Columns $split={chosen}>
        <PickerPane $split={chosen}>
          <StatusPicker layout="grid" selectedKey={item?.key} hasKeys={hasKeys} onPick={pick} />
          {!chosen && footer}
        </PickerPane>
        {chosen && <FormPane key={item.key} $enter={!grew.current}>{body}</FormPane>}
      </Columns>
    </StatusLayer>
  );
}

const Title = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0 6px;
  font-size: 16px;

  small { font-size: 12.5px; color: ${colors.textMuted}; }
`;

const WindowTitle = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  font-weight: 700;

  small { margin-left: 6px; font-size: 12.5px; font-weight: 400; color: ${colors.textMuted}; }
`;

const Columns = styled.div<{ $split: boolean }>`
  display: grid;
  grid-template-columns: ${({ $split }) => ($split ? `minmax(0, ${PICKER_WIDTH}px) minmax(0, 1fr)` : "minmax(0, 1fr)")};
  min-height: 0;
  overflow: hidden;
  border-radius: 0 0 13px 13px;
`;

const PickerPane = styled(WindowBody)<{ $split: boolean }>`
  ${({ $split }) => $split && css`border-right: 1px solid ${colors.borderInput};`}
`;

/* O formulário entra ao escolher o 1º status: sai da esquerda (da lista) e aparece. Só transform/opacity. */
const formEnter = keyframes`
  from { opacity: 0; transform: translateX(-24px); }
  to   { opacity: 1; transform: translateX(0); }
`;

const FormPane = styled(WindowBody)<{ $enter: boolean }>`
  ${({ $enter }) =>
    $enter &&
    css`
      animation: ${formEnter} ${MOTION_OPEN_MS}ms ${MOTION_OPEN_EASING} none;
      @media (prefers-reduced-motion: reduce) {
        animation: none;
      }
    `}
`;

const Sum = styled.div`
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 13.5px;
  color: ${colors.textMuted};
  b { color: ${colors.textPrimary}; font-size: 15px; }
  span:last-child b { color: ${colors.actionCurrent}; }
`;

const Foot = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`;

