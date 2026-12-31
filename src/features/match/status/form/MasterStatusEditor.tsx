import { useEffect, useMemo, useRef } from "react";
import { useLatestCallback } from "../../../../hooks/useLatestCallback";
import type { Participant } from "../../../../types/match";
import type { GridKind } from "../../../../types/tacticalMap";
import type { WsError } from "../../combat/combatErrorMessages";
import type {
  ApplyStatusEffectPayload,
  EditStatusEffectPayload,
  PendingReaction,
  QueuedAction,
  RemoveStatusEffectPayload,
  StatusEffect,
} from "../../combat/combatMessages";
import type { StatusOwner } from "../statusVisibility";
import ApplyStatusSheet from "./ApplyStatusSheet";
import type { CharacterRow } from "./characterRow";
import EditStatusSheet from "./EditStatusSheet";
import { StatusBehindProvider } from "./statusStack";
import RemoveStatusDialog from "./RemoveStatusDialog";
import { REMOVE_SENT_TYPE } from "./removeStatus";
import type { SendStatus } from "./useStatusCommand";

/** Qual tela de status do mestre está aberta (a página guarda; as portas de entrada a trocam). */
export type StatusScreen =
  | { mode: "apply"; characterId: string }
  | { mode: "edit" | "remove"; characterId: string; effectId: string };

type Props = {
  screen: StatusScreen | null;
  /** A ficha abriu depois da tela de status: as folhas descem para trás dela (quem abriu por último fica na frente). */
  behind: boolean;
  onClose: () => void;
  /**
   * O efeito que ESTA tela mandou tirar saiu da lista (sucesso do Tirar, direto ou pelo diálogo). Chamada uma
   * vez, antes do `onClose`. Não dispara para recusa, nem para efeito que sumiu sem remoção enviada daqui.
   */
  onRemoved: (effect: StatusEffect, characterId: string) => void;
  participants: Participant[];
  statusEffects: Record<string, StatusEffect[]>;
  lastError: WsError | null;
  cancelledActions: Readonly<Record<string, QueuedAction>>;
  knownReactions: Readonly<Record<string, PendingReaction>>;
  ownerOf: (characterId: string) => StatusOwner;
  nameOf: (characterId: string) => string;
  gridKind: GridKind;
  applyStatusEffect: SendStatus<ApplyStatusEffectPayload>;
  editStatusEffect: SendStatus<EditStatusEffectPayload>;
  removeStatusEffect: SendStatus<RemoveStatusEffectPayload>;
};

/**
 * As telas da F4 do mestre (aplicar, editar e tirar), montadas na página. Monta as linhas de personagem a partir
 * dos participantes e procura o efeito em edição na lista ao vivo a cada render: se ele sumiu, fecha.
 */
export default function MasterStatusEditor({
  screen, behind, onClose, onRemoved, participants, statusEffects, lastError, cancelledActions, knownReactions, ownerOf, nameOf, gridKind,
  applyStatusEffect, editStatusEffect, removeStatusEffect,
}: Props) {
  const rows = useMemo<CharacterRow[]>(
    () =>
      participants.map(({ characterSheet: s }) => ({
        characterId: s.uuid,
        name: s.nickName,
        className: s.private?.characterClass ?? "",
        avatarUrl: s.avatarUrl,
        coverUrl: s.coverUrl,
        isNpc: !s.playerUuid,
      })),
    [participants],
  );

  const effect =
    screen && screen.mode !== "apply" ? statusEffects[screen.characterId]?.find((e) => e.id === screen.effectId) : undefined;

  // O Tirar que esta tela mandou: guarda o efeito inteiro (some da lista no sucesso) até saber como terminou.
  // Quem fecha a tela (o sucesso do Tirar, o fechamento automático de "o efeito sumiu", o Cancelar) passa por
  // `close`, que avisa a página uma única vez e só se o efeito mesmo saiu da lista; a corrida entre os dois
  // fechamentos não perde nem duplica o aviso.
  const asked = useRef<{ effect: StatusEffect; characterId: string } | null>(null);
  const close = useLatestCallback(() => {
    const a = asked.current;
    asked.current = null;
    if (a && !(statusEffects[a.characterId] ?? []).some((e) => e.id === a.effect.id)) onRemoved(a.effect, a.characterId);
    onClose();
  });
  const sendRemove = useLatestCallback((payload: RemoveStatusEffectPayload) => {
    if (removeStatusEffect(payload) === false) return false;
    if (screen && screen.mode !== "apply" && effect && payload.statusEffectId === effect.id) {
      asked.current = { effect, characterId: screen.characterId };
    }
    return true;
  });
  // Outra tela (outro modo, personagem ou efeito): o Tirar pendente era da tela anterior e não vale mais, senão o
  // fechamento da nova tela avisaria a página de uma remoção que ela nunca pediu.
  const screenMode = screen?.mode;
  const screenCharacterId = screen?.characterId;
  const screenEffectId = screen && screen.mode !== "apply" ? screen.effectId : undefined;
  useEffect(() => {
    asked.current = null;
  }, [screenMode, screenCharacterId, screenEffectId]);
  // Recusa do Tirar: nada saiu. (`restore_refused` vem depois de a remoção dar certo.)
  useEffect(() => {
    if (lastError?.sentType === REMOVE_SENT_TYPE && lastError.code !== "restore_refused") asked.current = null;
  }, [lastError]);

  const gone = screen && screen.mode !== "apply" && !effect;
  useEffect(() => {
    if (gone) close();
  }, [gone, close]);

  if (!screen) return null;
  if (screen.mode === "apply") {
    return (
      <StatusBehindProvider value={behind}>
        <ApplyStatusSheet
          key={`apply-${screen.characterId}`}
          rows={rows}
          statusEffects={statusEffects}
          ownerOf={ownerOf}
          initialRecipientId={screen.characterId}
          send={applyStatusEffect}
          lastError={lastError}
          onClose={onClose}
        />
      </StatusBehindProvider>
    );
  }
  if (!effect) return null;
  // Morto: a faixa da barra de vida da ficha que a mesa já tem (sem ela, o diálogo aceita qualquer inteiro).
  const health = participants.find((p) => p.characterSheet.uuid === screen.characterId)?.characterSheet.private?.health;
  const shared = {
    effect, characterId: screen.characterId, characterName: nameOf(screen.characterId),
    statusEffects, send: sendRemove, lastError, nameOf, gridKind, cancelledActions, knownReactions,
    hpRange: health ? { min: health.min, max: health.max } : undefined, onClose: close,
  };
  return (
    <StatusBehindProvider value={behind}>
      {screen.mode === "remove" ? (
        <RemoveStatusDialog key={effect.id} {...shared} onCancel={close} />
      ) : (
        <EditStatusSheet key={effect.id} {...shared} rows={rows} ownerOf={ownerOf} sendEdit={editStatusEffect} />
      )}
    </StatusBehindProvider>
  );
}
