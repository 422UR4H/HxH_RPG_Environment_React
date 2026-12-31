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
 * A conta não identifica o comando. Só um envio pode aguardar resposta por vez, para
 * reutilizar inclusive a revisão e a confirmação dos dias de treino. A referência
 * acompanha o socket mesmo quando duas mensagens chegam antes do próximo render.
 */
export function useClockAccount(send: (command: ClockCommand, answer?: ClockAnswer) => boolean, connected: boolean) {
  const pending = useRef<Pending | null>(null);
  const steps = useRef<Extract<ClockCommand, { type: "adjust_clock" }>[]>([]);
  const [active, setActive] = useState<ClockCommand["type"] | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [cancelSeq, setCancelSeq] = useState(0);

  const request = useCallback((command: ClockCommand) => {
    const current = pending.current;
    if (current) {
      // Só os atalhos relativos são cumulativos. Um envio absoluto não pode
      // substituir o horário ou a revisão que o servidor está validando.
      if (command.type !== "adjust_clock" || current.command.type !== "adjust_clock" || current.phase === "asking") return false;
      steps.current.push(command);
      return true;
    }
    if (!send(command)) return false;
    pending.current = { command, phase: "sent" };
    setActive(command.type);
    return true;
  }, [send]);

  const cancel = useCallback(() => {
    if (!pending.current) return;
    pending.current = null;
    steps.current = [];
    setActive(null);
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
      // Uma pergunta interrompe a sequência. Cancelar ou confirmar a conta
      // nunca aplica, por surpresa, um segundo toque feito antes da pergunta.
      steps.current = [];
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
      const next = steps.current.shift();
      pending.current = null;
      if (!next || !request(next)) {
        steps.current = [];
        setActive(null);
      }
    }
  };

  const changedMap = () => {
    if (pending.current?.command.type === "change_map") cancel();
  };

  const retryStale = ({ code, sentType }: Pick<WsError, "code" | "sentType">) => {
    const current = pending.current;
    if (!current) return false;
    // O servidor não identifica o comando na prévia vencida. O último envio pode ser de outra tela.
    const stale = current.phase === "confirming" && code === "clock_preview_stale";
    if (!stale && current.command.type !== sentType) return false;
    if (stale || (current.phase === "confirming" && code === "invalid_payload")) {
      if (send(current.command)) pending.current = { ...current, phase: "retrying" };
      else cancel();
      return true;
    }
    cancel();
    return false;
  };

  return { account, active, cancelSeq, request, confirm, cancel, receive, changedMap, retryStale };
}

/** Ao cancelar a conta, só o bloqueio do envio anterior vence. Os campos da janela ficam montados. */
export function useClockPending(cancelSeq: number) {
  const [sentAt, setSentAt] = useState<number | null>(null);
  return [sentAt === cancelSeq, (pending: boolean) => setSentAt(pending ? cancelSeq : null)] as const;
}
