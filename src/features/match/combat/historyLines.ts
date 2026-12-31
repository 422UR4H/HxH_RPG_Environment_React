import { UNKNOWN_NAME } from "../status/visibleRoster";
import type { GridKind } from "../../../types/tacticalMap";
import type { TableEvent } from "./combatReducer";
import type { ResolutionTarget, SceneCategory, WallTurnResult } from "./combatMessages";
import { automaticTestText, tickLine } from "./historyTicks";
import type { TickLine } from "./historyTicks";
import type { HistoryAutomaticTest, HistoryCharacters, HistoryMasterAction, HistoryMove, HistoryStatusEvent, HistoryTurn } from "../../../types/matchHistory";
import { joinPt } from "../../../utils/joinPt";
import { statusState } from "../status/playerStatus";
import { blockedByNoun, statusLabel, statusNumber } from "../status/statusCatalog";
import { noticeText } from "../clock/clockNotice";
import type { ConcealedRef, HistoryRow } from "./historyRows";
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
  | "status" // mudança de efeito de status fora de turno
  | "system"; // round_closed, round_mode_changed, scene(_changed), clock

/** Um "Revelar" que a linha oferece: o efeito a revelar e o texto do botão. */
export type RevealAction = { effectId: string; label: string };

/** O que a linha diz sobre revelar: botão(ões) ou o "revelado" miúdo. A página só decide se mostra o botão. */
export type Revealable = { reveal?: RevealAction[]; revealed?: boolean };

/** Uma linha de detalhe dentro do card do turno: master action ou mudança de status. */
export type HistoryDetail = { text: string } & Revealable;

/**
 * `details`: o que vai junto da linha — as master actions e os status feitos dentro de um turno.
 * `concealed`: o turno traz a marca "Escondido" (só o mestre recebe `concealedBy`).
 */
export type HistoryLine = ({ kind: HistoryCardKind; text: string } | TickLine) &
  { details?: HistoryDetail[]; concealed?: boolean } & Revealable;

/** O nome de um personagem no histórico: primeiro o `characters` que o servidor mandou, depois o da página. */
export function historyNameOf(
  characters: HistoryCharacters | undefined,
  nameOf: (id: string) => string,
): (id: string) => string {
  if (!characters) return nameOf;
  return (id) => characters[id]?.nickName ?? nameOf(id);
}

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
      // A parede pode pertencer a um mapa anterior e já não estar na visão atual.
      const walls = ma.content.wallIds.map(nameOf).filter(name => name !== UNKNOWN_NAME).join(", ");
      return `Mestre: ${interactLabel(ma.content.interact)} ${walls || "a passagem"}`;
    }
    default:
      // `turnNote` e qualquer tipo que o servidor venha a acrescentar.
      return "Ação do mestre";
  }
}

/** O Morto não é "ficou morto": é "morreu"/"voltou à vida" (R17). */
function statusEventText(ev: HistoryStatusEvent, nameOf: (id: string) => string): string {
  const e = ev.statusEffect;
  const who = nameOf(ev.characterId);
  if (e.kind === "dead") {
    if (ev.change === "applied") return `${who} morreu.`;
    if (ev.change === "removed") return `${who} voltou à vida.`;
  }
  const number = statusNumber(e);
  const label = number === undefined ? statusLabel(e) : `${statusLabel(e)} ${number}`;
  const extras = e.kind === "dead" || (number === undefined && !e.alias) ? "" : ` (${[label, e.alias].filter(Boolean).join(" · ")})`;
  if (ev.change === "applied") return `${who} ficou ${statusState(e)}${extras}.`;
  if (ev.change === "removed") return `${who} não está mais ${statusState(e)}${extras}.`;
  return `${statusLabel(e)} de ${who} mudou${extras}.`;
}

/** R18: "Revelar" só no evento que a mesa não viu; "revelado" no que já foi; o Morto é público e nunca. */
function statusReveal(ev: HistoryStatusEvent): Revealable {
  const e = ev.statusEffect;
  if (e.kind === "dead") return {};
  if (ev.revealed === true) return { revealed: true };
  if (ev.revealed === false && e.public === false) return { reveal: [{ effectId: e.id, label: "Revelar" }] };
  return {};
}

function statusDetail(ev: HistoryStatusEvent, nameOf: (id: string) => string): HistoryDetail {
  return { text: statusEventText(ev, nameOf), ...statusReveal(ev) };
}

/** Com mais de um Escondido a cobrir o turno, o botão diz de quem é (R18); sem achar o dono, só "Revelar". */
function concealedReveals(concealed: ConcealedRef[], nameOf: (id: string) => string): RevealAction[] {
  return concealed.map(({ effectId, characterId }) => ({
    effectId,
    label: concealed.length > 1 && characterId ? `Revelar ${nameOf(characterId)}` : "Revelar",
  }));
}

function moveText(move: HistoryMove, gridKind: GridKind): string {
  return move.position ? `moveu para ${formatSlot(move.position, gridKind)} (${move.category})` : `moveu (${move.category})`;
}

function hitDetail(test: HistoryAutomaticTest, nameOf: (id: string) => string, event?: HistoryStatusEvent): HistoryDetail {
  const who = nameOf(test.characterId);
  const result = automaticTestText(test);
  const points = event?.statusEffect.params.points;
  const stun = points === undefined ? "" : ` (Atordoado ${points})`;
  const text = test.passed ? `${who} aguentou: ${result}.` : `${who} ficou atordoado: ${result}${stun}.`;
  return event ? { text, ...statusReveal(event) } : { text };
}

function turnStatusDetails(turn: HistoryTurn, nameOf: (id: string) => string): HistoryDetail[] {
  const hits = turn.automaticTests.filter((test) => test.cause === "hit");
  const events = [...turn.statusEffects].sort((x, y) => Date.parse(x.happenedAt) - Date.parse(y.happenedAt));
  // O fechamento pode somar vários golpes ao mesmo Atordoado. Consuma os últimos
  // eventos na ordem inversa dos testes, sem dar preferência à ação sobre as reações.
  const linked = new Set(events.filter((e) => e.actionId && e.change !== "removed").map((e) => e.statusEffect.id));
  const byEffect = new Map<string, HistoryStatusEvent[]>();
  for (const event of events) {
    const id = event.statusEffect.id;
    if (event.change === "removed" || (!event.actionId && linked.has(id))) continue;
    const changes = byEffect.get(id) ?? [];
    changes.push(event);
    byEffect.set(id, changes);
  }
  const paired = new Map<HistoryStatusEvent, HistoryAutomaticTest>();
  for (let i = hits.length - 1; i >= 0; i--) {
    const test = hits[i];
    if (!test.against) continue;
    const event = byEffect.get(test.against)?.pop();
    if (!event) continue;
    paired.set(event, test);
    hits.splice(i, 1);
  }
  const details = events.map((event) => {
    const hit = paired.get(event);
    return hit ? hitDetail(hit, nameOf, event) : statusDetail(event, nameOf);
  });
  return [...details, ...hits.map((test) => hitDetail(test, nameOf))];
}

/** Um turno fechado como o REST o guarda (já projetado para quem pede). */
function turnLine(turn: HistoryTurn, nameOf: (id: string) => string, gridKind: GridKind, concealed?: ConcealedRef[]): HistoryLine {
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
    details: [
      ...turn.masterActions.map((ma) => ({ text: masterActionText(ma, nameOf, gridKind) })),
      ...turnStatusDetails(turn, nameOf),
    ],
    ...(concealed?.length ? { concealed: true, reveal: concealedReveals(concealed, nameOf) } : {}),
  };
}

export function rowLine(row: HistoryRow, nameOf: (id: string) => string, gridKind: GridKind): HistoryLine {
  if (row.source === "live") return eventLine(row.event, nameOf, gridKind);
  switch (row.kind) {
    case "statusTick":
      return tickLine(row, nameOf, statusReveal);
    case "turn":
      return turnLine(row.turn, nameOf, gridKind, row.concealed);
    case "status":
      return { kind: "status", text: statusEventText(row.event, nameOf), ...statusReveal(row.event) };
    case "scene":
      return { kind: "system", text: `Cena: ${sceneLabel(row.scene.briefDesc, row.scene.category)}` };
    case "round_closed":
      return { kind: "system", text: "Fim da rodada" };
    case "round_mode_changed":
      return { kind: "system", text: `Regime: ${ROUND_MODE_LABELS[row.mode]}` };
    case "map":
      return { kind: "system", text: row.storyAt ? `${row.storyAt.slice(11)} · ${row.name}` : row.name };
    case "clock":
      // Mudança silenciosa (null) não vira linha com texto vazio.
      return { kind: "system", text: noticeText(row.change, "history") ?? "Relógio da história alterado" };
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
        return { kind: "cancelled", text: what ? `Perdida por ${cause}: ${lowerFirst(what)}` : `Perdida por ${cause}` };
      }
      // Sem causa de status: o histórico não sabe quem cancelou (o back grava, mas não manda; e as linhas antigas
      // não distinguem o jogador de uma derrubada por status), então a linha não nomeia quem foi.
      return { kind: "cancelled", text: what ? `Cancelada: ${lowerFirst(what)}` : `Ação de ${nameOf(row.actorId)} cancelada` };
    }
  }
}
