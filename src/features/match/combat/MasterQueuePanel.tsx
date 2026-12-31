import { memo } from "react";
import type { GridKind } from "../../../types/tacticalMap";
import type { StatusEffect } from "./combatMessages";
import type { CombatState } from "./combatReducer";
import { QueueHeader, RoundModeSwitch, TurnControls } from "./MasterControls";
import { PanelTitle } from "./panelStyles";
import QueuePanel from "./QueuePanel";
import ReactionPanel from "./ReactionPanel";
import type { useMatchCombat } from "./useMatchCombat";
import type { useReactionControls } from "./useReactionControls";

type Send = ReturnType<typeof useMatchCombat>["send"];

/**
 * A Fila do mestre: reagir pelos NPCs alvo, o Round (só no celular em pé), os botões do turno e a fila.
 * Aba do painel, ou a zona própria quando há espaço — nunca nos dois. `memo`: só re-renderiza com os
 * dados dela (`controls` e `send` vêm estáveis dos ganchos); abrir e fechar o Histórico ou a ficha não a toca.
 */
export default memo(MasterQueuePanel);

function MasterQueuePanel({
  controls,
  nameOf,
  gridKind,
  roundMode,
  modeBlockedReason,
  queue,
  openTurn,
  openQueued,
  openResolution,
  bars,
  passiveValue,
  statusEffects,
  send,
  onChooseFallSlot,
}: {
  controls: ReturnType<typeof useReactionControls>;
  nameOf: (id: string) => string;
  gridKind: GridKind;
  roundMode: CombatState["roundMode"];
  modeBlockedReason?: string;
  queue: CombatState["queue"];
  openTurn: CombatState["openTurn"];
  openQueued: CombatState["openQueued"];
  openResolution: CombatState["openResolution"];
  bars: CombatState["bars"];
  passiveValue: CombatState["passiveValue"];
  /** Só os atores da fila (`useQueueStatuses`): muda só quando os status DELES mudam. */
  statusEffects: Record<string, StatusEffect[]>;
  send: Send;
  onChooseFallSlot: (targetId: string) => void;
}) {
  return (
    <>
      <ReactionPanel
        title="Reagir pelo NPC"
        targets={controls.targets}
        nameOf={nameOf}
        onQuick={controls.quick}
        onConfigure={controls.configure}
        pick={controls.pick}
        onCancelPick={controls.cancelPick}
      />
      <QueueHeader
        round={
          <>
            <PanelTitle>Round</PanelTitle>
            <RoundModeSwitch mode={roundMode} onChange={send.changeRoundMode} placement="panel" blockedReason={modeBlockedReason} />
          </>
        }
        turn={
          <TurnControls
            mode={roundMode}
            onOpenNext={send.openNextAction}
            onCloseTurn={() => send.closeTurn()}
            canCloseTurn={openTurn != null}
            queueLength={queue.length}
            orderLength={bars?.order.length ?? 0}
            roundTurns={bars?.roundTurns}
          />
        }
      />
      <QueuePanel
        queue={queue}
        open={
          openTurn
            ? {
                actorId: openTurn.actorId,
                bars: openQueued?.bars,
                action: openTurn.action ?? openQueued?.action,
                resolution: openResolution,
              }
            : undefined
        }
        order={bars?.order}
        mode={roundMode}
        gridKind={gridKind}
        nameOf={nameOf}
        onPull={send.pullAction}
        onChooseFallSlot={onChooseFallSlot}
        onOpenReaction={send.openReaction}
        onEditAction={send.editAction}
        passiveValue={passiveValue}
        statusEffects={statusEffects}
      />
    </>
  );
}
