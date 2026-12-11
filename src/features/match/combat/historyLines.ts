import type { GridKind } from "../../../types/tacticalMap";
import type { TableEvent } from "./combatReducer";
import type { ResolutionTarget, SceneCategory, WallTurnResult } from "./combatMessages";
import type { HistoryMasterAction, HistoryMove, HistoryTurn } from "../../../types/matchHistory";
import { joinPt } from "../../../utils/joinPt";
import { blockedByNoun } from "../status/statusCatalog";
import { noticeText } from "../clock/clockNotice";
import type { HistoryRow } from "./historyRows";
import { SCENE_LABEL } from "./sceneLabels";
import { avoidedVerb, describeDeclared, describeHistoryAction, formatSlot, interactLabel, withWeapon, ROUND_MODE_LABELS } from "./combatText";

/** U+2212 MINUS SIGN — não é hífen. */
const MINUS = "−";

const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

const sceneLabel = (brief: string, category: SceneCategory) => brief || SCENE_LABEL[category];

/** Que card a linha vira. */
export type HistoryCardKind =
  | "turnOpened" // turn_opened ao vivo
  | "turn" // turn_closed ao vivo e turno do REST
  | "damage" // hp_changed com hpChange < 0
  | "heal" // hp_changed com hpChange > 0
  | "hp" // hp_changed com hpChange === 0
  | "master" // master_action
  | "cancelled" // action_cancelled
  | "system"; // round_closed, round_mode_changed, scene(_changed), clock

/** `details`: o que vai junto da linha — as master actions feitas dentro de um turno. */
export type HistoryLine = { kind: HistoryCardKind; text: string; details?: string[] };

/** O desfecho de um alvo — o mesmo texto no ao vivo e no REST (W1: verbo por `reaction.kind`,
 * igual a ResolutionDetails via `avoidedVerb`). Uma fuga que falhou diz onde caiu (F14) só
 * quando `landing` veio: a projeção o corta para quem não viu a peça pousar. */
function outcomeText(
  t: Pick<ResolutionTarget, "targetId" | "avoided" | "attackStopped" | "projectedDamage" | "reaction" | "escape">,
  nameOf: (id: string) => string,
): string {
  if (t.avoided) return `${nameOf(t.targetId)} ${avoidedVerb(t)}`;
  const hit = t.projectedDamage > 0 ? `${nameOf(t.targetId)} ${MINUS}${t.projectedDamage}` : `${nameOf(t.targetId)} sem dano`;
  // Onde caiu já está no mapa; a casa em coluna/linha só polui a linha.
  const landed = t.escape && !t.escape.escaped && t.escape.landing;
  return landed ? `${hit} (a fuga falhou — caiu onde o mestre escolheu)` : hit;
}

/** O que o turno fez a uma parede, curto, para a linha do turno. */
function wallText(w: WallTurnResult, nameOf: (id: string) => string): string {
  const name = nameOf(w.wallId);
  if (w.kind === "interact") {
    if (w.failure === "locked") return `${name} trancada`;
    if (w.failure === "noRoll") return `${name}: tentativa sem teste (o mestre decide)`;
    return w.failure ? `${name} sem mudança` : `${name} ${w.open ? "aberta" : "fechada"}`;
  }
  if (w.destroyed) return `${name} ${MINUS}${w.effectiveDamage}, destruída`;
  return w.effectiveDamage > 0 ? `${name} ${MINUS}${w.effectiveDamage}` : `${name} sem dano`;
}

/** Os desfechos de um turno: personagens, depois paredes. */
function outcomesOf(
  resolution: { targets?: ResolutionTarget[]; walls?: WallTurnResult[] } | undefined,
  nameOf: (id: string) => string,
): string[] {
  return [
    ...(resolution?.targets ?? []).map((t) => outcomeText(t, nameOf)),
    ...(resolution?.walls ?? []).map((w) => wallText(w, nameOf)),
  ];
}

function eventLine(event: TableEvent, nameOf: (id: string) => string, gridKind: GridKind): HistoryLine {
  switch (event.kind) {
    case "turn_opened":
      return {
        kind: "turnOpened",
        text: event.mine
          ? `Turno de ${nameOf(event.actorId)} — ${lowerFirst(describeDeclared(event.mine, nameOf, gridKind))}`
          : `Turno de ${nameOf(event.actorId)}`,
      };
    case "turn_closed": {
      const who = event.actorId ? ` de ${nameOf(event.actorId)}` : "";
      const outcomes = outcomesOf(event.resolution, nameOf);
      return { kind: "turn", text: `Fim do turno${who}${outcomes.length ? ` — ${outcomes.join(", ")}` : ""}` };
    }
    case "hp_changed": {
      const change = event.hpChange < 0 ? ` (${MINUS}${-event.hpChange})` : event.hpChange > 0 ? ` (+${event.hpChange})` : "";
      return {
        kind: event.hpChange < 0 ? "damage" : event.hpChange > 0 ? "heal" : "hp",
        text: `${nameOf(event.characterId)}: ${event.hp}/${event.maxHp}${change}`,
      };
    }
    case "round_closed":
      return { kind: "system", text: "Fim da rodada" };
    case "round_mode_changed":
      return { kind: "system", text: `Regime: ${ROUND_MODE_LABELS[event.mode]}` };
    case "scene_changed":
      return { kind: "system", text: `Cena: ${sceneLabel(event.scene.briefInitialDescription, event.scene.category)}` };
  }
}

/** Já projetada para quem lê: sem `to`, este leitor só viu a peça sair (ou não viu o destino). */
function masterActionText(ma: HistoryMasterAction, nameOf: (id: string) => string, gridKind: GridKind): string {
  switch (ma.kind) {
    case "movePiece": {
      const { characterId, to } = ma.content;
      return to ? `Mestre moveu ${nameOf(characterId)} para ${formatSlot(to, gridKind)}` : `Mestre moveu ${nameOf(characterId)}`;
    }
    case "placePiece": {
      const { characterId, to } = ma.content;
      return to ? `Mestre pôs ${nameOf(characterId)} em ${formatSlot(to, gridKind)}` : `Mestre pôs ${nameOf(characterId)} no mapa`;
    }
    case "removePiece":
      return `Mestre tirou ${nameOf(ma.content.characterId)} do mapa`;
    case "wallInteract":
    case "revealWall": {
      const walls = ma.content.wallIds.map(nameOf).join(", ");
      return `Mestre: ${interactLabel(ma.content.interact)} ${walls || "a passagem"}`;
    }
    default:
      // `turnNote` e qualquer tipo que o servidor venha a acrescentar.
      return "Ação do mestre";
  }
}

function moveText(move: HistoryMove, gridKind: GridKind): string {
  return move.position ? `moveu para ${formatSlot(move.position, gridKind)} (${move.category})` : `moveu (${move.category})`;
}

/** Um turno fechado como o REST o guarda (já projetado para quem pede). */
function turnLine(turn: HistoryTurn, nameOf: (id: string) => string, gridKind: GridKind): HistoryLine {
  const a = turn.action;
  const parts: string[] = [];
  if (a.move) parts.push(moveText(a.move, gridKind));
  if (a.attack) {
    const who = (a.targetId ?? []).map(nameOf).join(", ");
    parts.push(`atacou ${who}${a.attack.weapon ? withWeapon(a.attack.weapon) : ""}`);
  }
  if (a.interact) {
    const what = (a.targetId ?? []).map(nameOf).join(", ");
    parts.push(`interagiu${what ? ` com ${what}` : ""} (${interactLabel(a.interact.kind)})`);
  }
  const outcomes = outcomesOf(turn.resolution, nameOf);
  const what = parts.length ? ` — ${parts.join(" e ")}` : "";
  return {
    kind: "turn",
    text: `Turno de ${nameOf(a.actorId)}${what}${outcomes.length ? ` · ${outcomes.join(", ")}` : ""}`,
    details: turn.masterActions.map((ma) => masterActionText(ma, nameOf, gridKind)),
  };
}

export function rowLine(row: HistoryRow, nameOf: (id: string) => string, gridKind: GridKind): HistoryLine {
  if (row.source === "live") return eventLine(row.event, nameOf, gridKind);
  switch (row.kind) {
    case "turn":
      return turnLine(row.turn, nameOf, gridKind);
    case "scene":
      return { kind: "system", text: `Cena: ${sceneLabel(row.scene.briefDesc, row.scene.category)}` };
    case "round_closed":
      return { kind: "system", text: "Fim da rodada" };
    case "round_mode_changed":
      return { kind: "system", text: `Regime: ${ROUND_MODE_LABELS[row.mode]}` };
    case "clock":
      // Mudança silenciosa (null) não vira linha com texto vazio.
      return { kind: "system", text: noticeText(row.change) ?? "Relógio da história alterado" };
    case "master_action":
      return { kind: "master", text: masterActionText(row.masterAction, nameOf, gridKind) };
    case "action_cancelled": {
      // Sem `action` (quem não é mestre nem dono) o contrato só entrega o personagem da ação; uma
      // ação sem nada descritível (ex.: só uma perícia) cai no mesmo texto genérico.
      const what = row.action ? describeHistoryAction(row.action, nameOf, gridKind) : "";
      // Derrubada por status (ou pela morte): a causa vai na linha. Sem tipos visíveis (o dono não vê o
      // status), só "um status".
      if (row.byStatus || (row.blockedBy && row.blockedBy.length > 0)) {
        const cause = row.blockedBy && row.blockedBy.length > 0 ? joinPt(row.blockedBy.map(blockedByNoun)) : "um status";
        return { kind: "cancelled", text: what ? `Cancelada por ${cause}: ${lowerFirst(what)}` : `Cancelada por ${cause}` };
      }
      // Sem causa de status: o histórico não sabe quem cancelou (o back grava, mas não manda; e as linhas antigas
      // não distinguem o jogador de uma derrubada por status), então a linha não nomeia quem foi.
      return { kind: "cancelled", text: what ? `Cancelada: ${lowerFirst(what)}` : `Ação de ${nameOf(row.actorId)} cancelada` };
    }
  }
}
