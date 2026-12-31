import type { Account } from "./useClockAccount";
import type { TextPart } from "../status/playerStatus";
import { diffSeconds, formatDelta } from "./storyTime";

export function accountCopy({ command, message }: Account) {
  const { from, to } = message.payload;
  const duration = formatDelta(Math.abs(diffSeconds(to, from))).replace(/^\+/, "");
  if (message.type === "clock_rewind_question") {
    return {
      title: `Voltar ${duration}?`,
      confirm: `Voltar ${duration}`,
      lead: "A Vida perdida nesse tempo volta. Só você vê esta conta.",
      note: "Os status que já saíram e as ações canceladas não voltam.",
    };
  }
  if (command.type === "change_scene" || command.type === "change_map") {
    const scene = command.type === "change_scene";
    const confirm = scene ? "Trocar de cena" : "Trocar de mapa";
    return {
      title: `${confirm} e avançar ${duration}?`,
      confirm,
      lead: `${scene ? "A cena" : "O mapa"} ainda não trocou. Só você vê esta conta.`,
    };
  }
  return {
    title: `Avançar ${duration}?`,
    confirm: `Avançar ${duration}`,
    lead: "O relógio ainda não andou. Só você vê esta conta.",
  };
}

export function accountRows({ message }: Account) {
  if (message.type === "clock_rewind_question") {
    return [...message.payload.characters].sort((a, b) => Number(b.revives) - Number(a.revives) || b.hpRefund - a.hpRefund);
  }
  return [...message.payload.characters].sort((a, b) => Number(b.dies) - Number(a.dies) || b.hpLost - a.hpLost);
}

export function dyingParts(ids: readonly string[], nameOf: (id: string) => string): TextPart[] {
  const parts: TextPart[] = [{ text: "O tempo real parou 1 segundo antes de " }];
  ids.forEach((id, i) => {
    if (i) parts.push({ text: i === ids.length - 1 ? " e " : ", " });
    parts.push({ text: nameOf(id), bold: true });
  });
  parts.push({ text: ids.length === 1 ? " morrer." : " morrerem." });
  return parts;
}
