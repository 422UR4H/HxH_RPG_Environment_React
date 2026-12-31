import type { WsError } from "../../combat/combatErrorMessages";
import type { StatusEffect } from "../../combat/combatMessages";

export const REMOVE_SENT_TYPE = "remove_status_effect";

/** `restore_refused` chega depois de a remoção dar certo: quem o mostra é o aviso de erro da página, não esta tela. */
export const withoutRestoreRefused = (e: WsError | null): WsError | null => (e?.code === "restore_refused" ? null : e);

export const hasColdEffects = (e: StatusEffect): boolean => e.kind === "freezing" && (e.params.cold?.step ?? 0) > 0;

export const needsRemoveDialog = (e: StatusEffect): boolean =>
  hasColdEffects(e) || e.kind === "dead" || (e.cancelledActionIds?.length ?? 0) > 0 || (e.swappedReactionIds?.length ?? 0) > 0;
