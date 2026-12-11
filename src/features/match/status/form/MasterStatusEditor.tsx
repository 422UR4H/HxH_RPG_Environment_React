import { useEffect, useMemo } from "react";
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

/** Qual tela de status do mestre está aberta (a página guarda; as portas de entrada a trocam). */
export type StatusScreen =
  | { mode: "apply"; characterId: string }
  | { mode: "edit"; characterId: string; effectId: string };

type Props = {
  screen: StatusScreen | null;
  /** A ficha abriu depois da tela de status: as folhas descem para trás dela (quem abriu por último fica na frente). */
  behind: boolean;
  onClose: () => void;
  participants: Participant[];
  statusEffects: Record<string, StatusEffect[]>;
  lastError: WsError | null;
  cancelledActions: Readonly<Record<string, QueuedAction>>;
  knownReactions: Readonly<Record<string, PendingReaction>>;
  ownerOf: (characterId: string) => StatusOwner;
  nameOf: (characterId: string) => string;
  gridKind: GridKind;
  applyStatusEffect: (payload: ApplyStatusEffectPayload) => void;
  editStatusEffect: (payload: EditStatusEffectPayload) => void;
  removeStatusEffect: (payload: RemoveStatusEffectPayload) => void;
};

/**
 * As telas da F4 do mestre (aplicar, editar e tirar), montadas na página. Monta as linhas de personagem a partir
 * dos participantes e procura o efeito em edição na lista ao vivo a cada render: se ele sumiu, fecha.
 */
export default function MasterStatusEditor({
  screen, behind, onClose, participants, statusEffects, lastError, cancelledActions, knownReactions, ownerOf, nameOf, gridKind,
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
    screen?.mode === "edit" ? statusEffects[screen.characterId]?.find((e) => e.id === screen.effectId) : undefined;
  const gone = screen?.mode === "edit" && !effect;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);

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
  return (
    <StatusBehindProvider value={behind}>
      <EditStatusSheet
        key={`edit-${effect.id}`}
        effect={effect}
        characterId={screen.characterId}
        characterName={nameOf(screen.characterId)}
        rows={rows}
        statusEffects={statusEffects}
        ownerOf={ownerOf}
        sendEdit={editStatusEffect}
        send={removeStatusEffect}
        lastError={lastError}
        nameOf={nameOf}
        gridKind={gridKind}
        cancelledActions={cancelledActions}
        knownReactions={knownReactions}
        hpRange={health ? { min: health.min, max: health.max } : undefined}
        onClose={onClose}
      />
    </StatusBehindProvider>
  );
}
