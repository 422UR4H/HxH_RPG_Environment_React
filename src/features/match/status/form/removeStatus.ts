import type { WsError } from "../../combat/combatErrorMessages";
import type { StatusEffect } from "../../combat/combatMessages";

export const REMOVE_SENT_TYPE = "remove_status_effect";

/** `restore_refused` chega depois de a remoção dar certo: quem o mostra é o aviso de erro da página, não esta tela. */
export const withoutRestoreRefused = (e: WsError | null): WsError | null => (e?.code === "restore_refused" ? null : e);

/** O Tirar só abre diálogo quando há o que perguntar: ações/reações derrubadas ou o Morto (vida ao voltar). */
export const needsRemoveDialog = (e: StatusEffect): boolean =>
  e.kind === "dead" || (e.cancelledActionIds?.length ?? 0) > 0 || (e.swappedReactionIds?.length ?? 0) > 0;
