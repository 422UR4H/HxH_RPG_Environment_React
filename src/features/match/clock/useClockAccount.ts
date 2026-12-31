import { useCallback, useEffect, useRef, useState } from "react";
import type { WsError } from "../combat/combatErrorMessages";
import type { CombatServerMessage } from "../combat/combatMessages";
import type { ClockAccountMessage, ClockAnswer, ClockCommand } from "./clockMessages";

export type Account = { command: ClockCommand; message: ClockAccountMessage; stale: boolean };

type Pending = {
  command: ClockCommand;
  phase: "sent" | "asking" | "confirming" | "retrying" | "refunding";
};

/**
 * A conta não identifica o comando. Guarde o último envio real, sem a resposta, para
 * reutilizar inclusive a revisão e a confirmação dos dias de treino. A referência
 * acompanha o socket mesmo quando duas mensagens chegam antes do próximo render.
 */
export function useClockAccount(send: (command: ClockCommand, answer?: ClockAnswer) => boolean, connected: boolean) {
  const pending = useRef<Pending | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [cancelSeq, setCancelSeq] = useState(0);

  const request = useCallback((command: ClockCommand) => {
    if (!send(command)) return false;
    pending.current = { command, phase: "sent" };
    return true;
  }, [send]);

  const cancel = useCallback(() => {
    if (!pending.current) return;
    pending.current = null;
    setAccount(null);
    setCancelSeq((seq) => seq + 1);
  }, []);

  useEffect(() => {
    if (!connected) cancel();
  }, [connected, cancel]);

  const confirm = useCallback(() => {
    if (!account || pending.current?.phase !== "asking") return;
    const { message, command } = account;
    const advance = message.type === "clock_jump_preview";
    if (!send(command, advance ? { confirmPreview: message.payload.previewId } : { refundHp: true })) {
      cancel();
      return;
    }
    pending.current = { command, phase: advance ? "confirming" : "refunding" };
    setAccount(null);
  }, [account, send, cancel]);

  const receive = (msg: CombatServerMessage) => {
    const current = pending.current;
    if (!current) return;
    const { command, phase } = current;
    if (msg.type === "clock_jump_preview" || msg.type === "clock_rewind_question") {
      pending.current = { command, phase: "asking" };
      setAccount({ command, message: msg, stale: phase === "retrying" });
    } else if (msg.type === "match_full_state") {
      cancel();
    } else if (phase !== "asking" && (
      (msg.type === "scene_changed" && command.type === "change_scene") ||
      (msg.type === "clock_changed" && (
        (msg.payload.change.kind === "adjust" && command.type === "adjust_clock") ||
        (msg.payload.change.kind === "set" && command.type === "set_clock")
      ))
    )) {
      pending.current = null;
    }
  };

  const changedMap = () => {
    if (pending.current?.command.type === "change_map") cancel();
  };

  const retryStale = ({ code, sentType }: Pick<WsError, "code" | "sentType">) => {
    const current = pending.current;
    if (!current || current.command.type !== sentType) return false;
    if (current.phase === "confirming" && (code === "clock_preview_stale" || code === "invalid_payload")) {
      if (send(current.command)) pending.current = { ...current, phase: "retrying" };
      else cancel();
      return true;
    }
    pending.current = null;
    return false;
  };

  return { account, cancelSeq, request, confirm, cancel, receive, changedMap, retryStale };
}

/** Ao cancelar a conta, só o bloqueio do envio anterior vence. Os campos da janela ficam montados. */
export function useClockPending(cancelSeq: number) {
  const [sentAt, setSentAt] = useState<number | null>(null);
  return [sentAt === cancelSeq, (pending: boolean) => setSentAt(pending ? cancelSeq : null)] as const;
}
