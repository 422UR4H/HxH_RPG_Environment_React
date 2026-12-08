import type { ReactNode } from "react";
import { formatDamage } from "../../../utils/dice";
import BlockableButton from "../../../components/molecules/BlockableButton";
import usePointerVerb from "../../../hooks/usePointerVerb";
import type { CombatCatalogue } from "../../../services/characterSheetsService";
import {
  removeTarget, sendBlocked, setActKind, setMoveCategory, setWeapon, toggleAct, toggleMove,
} from "./actionDraft";
import type { ActionDraft, DraftVerdict, ResolvedDraft } from "./actionDraft";
import type { MoveCategory } from "./combatMessages";
import { weaponLabel } from "./combatText";
import { ACT_ICONS, ACT_LABELS, ACT_NOUNS } from "./wallVerbs";
import type { ActKind } from "./wallVerbs";
import * as S from "./ActionComposer.styles";

const MOVE_CATEGORIES: Array<{ value: MoveCategory; label: string; hint: string }> = [
  { value: "Dash", label: "Dash", hint: "corrida — rola a velocidade" },
  { value: "Shift", label: "Shift", hint: "passo firme — não rola" },
];

/** "Declarar movimento", "Declarar ataque", "Declarar movimento + abertura". */
function declareLabel(verdict: DraftVerdict, kind: ActKind): string {
  if (!verdict.ready) return "Declarar";
  if (verdict.kind === "move") return "Declarar movimento";
  if (verdict.kind === "act") return `Declarar ${ACT_NOUNS[kind]}`;
  return `Declarar movimento + ${ACT_NOUNS[kind]}`;
}

const NOT_READY_HINTS: Record<Exclude<DraftVerdict, { ready: true }>["reason"], (verb: string) => string> = {
  empty: (verb) => `${verb} num espaço vazio do mapa para se mover, ou em alguém (ou numa parede) para agir.`,
  needs_destination: (verb) => `${verb} num espaço do mapa para escolher o destino — ou desligue Mover.`,
  needs_target: (verb) => `${verb} em alguém ou numa parede para marcar o alvo — ou desligue Atacar.`,
  out_of_reach: () => "Para abrir, fechar ou arrombar é preciso estar encostado na parede — ligue Mover ou escolha um destino ao lado dela.",
};

/**
 * A dica do rascunho vazio. Com uma metade impedida por status, não manda tocar no que não vale
 * (casa vazia = mover; alguém = agir); sem nenhuma das duas, não há o que dizer.
 */
function emptyHint(verb: string, collapsible: boolean, moveBlocked: boolean, attackBlocked: boolean): string | null {
  if (moveBlocked && attackBlocked) return null;
  if (moveBlocked) return `${verb} em alguém (ou numa parede) para agir.`;
  if (attackBlocked) return collapsible ? `${verb} em Mover para escolher para onde ir.` : `${verb} num espaço vazio do mapa para se mover.`;
  return collapsible
    ? `${verb} em alguém (ou numa parede) para agir, ou em Mover para escolher para onde ir.`
    : NOT_READY_HINTS.empty(verb);
}

/**
 * O painel de compor uma ação. Mover e Atacar são interruptores independentes — nenhum vem
 * ligado: a ação declarada é o que estiver ligado (só movimento, só ataque, ou os dois numa
 * ação combinada). O mapa liga cada um sozinho: tocar num espaço vazio escolhe o destino,
 * tocar em alguém (ou numa parede) escolhe o alvo. Com parede como alvo, "Atacar" vira o
 * verbo escolhido no seletor "O que fazer" (Abrir, Fechar, Arrombar…), e as armas só aparecem
 * no ataque. Sem campo de perícia — o servidor deriva o acerto.
 *
 * Nenhum `isMaster` aqui: a página decide quem pode compor e para qual ator.
 */
export default function ActionComposer({
  draft,
  resolved,
  verdict,
  catalogue,
  defaultCategory,
  nameOf,
  onDraftChange,
  onDeclare,
  canDeclare,
  blockedReason,
  unavailableReason,
  moveBlockedReason,
  attackBlockedReason,
  balances,
  showDeclare = true,
  collapsible = false,
}: {
  draft: ActionDraft;
  resolved: ResolvedDraft;
  verdict: DraftVerdict;
  catalogue?: CombatCatalogue;
  defaultCategory: MoveCategory;
  nameOf: (characterId: string) => string;
  onDraftChange: (next: ActionDraft) => void;
  onDeclare: () => void;
  /** Conexão viva e nenhum envio deste ator esperando resposta. */
  canDeclare: boolean;
  /** Por que não dá para declarar agora, quando o motivo não é o rascunho. */
  blockedReason?: string;
  /** A sala ainda não está pronta (sem conexão ou sem tabuleiro): Mover, Atacar e Declarar ficam indisponíveis, com este motivo. */
  unavailableReason?: string;
  /** Um status do ator impede só o movimento (Preso, Paralisado): Mover apagado, com este motivo (texto simples). */
  moveBlockedReason?: string;
  /** Um status do ator impede só o ataque (Paralisado): Atacar apagado, com este motivo (texto simples). */
  attackBlockedReason?: string;
  /** A linha de saldo, logo acima de Mover/Atacar. */
  balances?: ReactNode;
  /** O envio mora dentro do painel (mestre). Padrão true; o jogador passa false. */
  showDeclare?: boolean;
  /** Textos do painel que recolhe (jogador empilhado): tocar no mapa fecha o cartão. */
  collapsible?: boolean;
}) {
  const verb = usePointerVerb();
  // Com a sala fechada o motivo é só o dela (a linha de dica e o Tooltip dizem uma coisa só).
  const moveReason = unavailableReason ?? moveBlockedReason;
  const attackReason = unavailableReason ?? attackBlockedReason;
  const statusBlock = { move: !!moveBlockedReason, attack: !!attackBlockedReason };
  const statusReasons = unavailableReason ? "" : [moveBlockedReason, attackBlockedReason].filter(Boolean).join(" ");
  const move = resolved.move;
  const act = resolved.act;
  const moveOn = move !== undefined;
  const actOn = act !== undefined;
  const actKind: ActKind = act?.kind ?? "attack";
  const category = move?.category ?? draft.category ?? defaultCategory;
  const selectedWeapon = act?.weapon ?? "Fist";
  const primaryTarget = act?.targets[0];
  // Um verbo de parede só pede "ligue Mover" quando a parede está mesmo fora de alcance (medido da
  // peça, como o servidor faz); o ataque mostra a distância sempre ("ataque à distância").
  const farTarget =
    actOn && primaryTarget && resolved.targetSteps !== undefined && resolved.targetSteps > 1 &&
    (actKind === "attack" || resolved.approachBlocked || !!resolved.outOfReach);

  return (
    <S.Sheet aria-label="Compor ação">
      {balances}

      <S.Toggles role="group" aria-label="O que fazer">
        <S.Toggle
          type="button"
          as={BlockableButton}
          blockedReason={moveReason}
          stretch
          $tone="move"
          aria-pressed={moveOn}
          onClick={() => onDraftChange(toggleMove(draft, resolved))}
        >
          <S.ToggleIcon aria-hidden>➜</S.ToggleIcon>
          Mover
        </S.Toggle>
        {/* A metade que mira: com parede como alvo, mostra o verbo escolhido (Abrir, Fechar…). */}
        <S.Toggle
          type="button"
          as={BlockableButton}
          blockedReason={attackReason}
          stretch
          $tone="attack"
          aria-pressed={actOn}
          onClick={() => onDraftChange(toggleAct(draft))}
        >
          <S.ToggleIcon aria-hidden>{ACT_ICONS[actKind]}</S.ToggleIcon>
          {ACT_LABELS[actKind]}
        </S.Toggle>
      </S.Toggles>

      {moveOn && (
        <S.Section $tone="move" aria-label="Movimento">
          {!move.to && (
            <S.SectionRow>
              <S.Hint>{verb} num espaço do mapa para escolher o destino.</S.Hint>
            </S.SectionRow>
          )}
          <S.Segmented role="radiogroup" aria-label="Tipo de movimento">
            {MOVE_CATEGORIES.map((c) => (
              <S.Segment
                key={c.value}
                type="button"
                role="radio"
                aria-checked={category === c.value}
                title={c.hint}
                onClick={() => onDraftChange(setMoveCategory(draft, c.value))}
              >
                {c.label}
              </S.Segment>
            ))}
          </S.Segmented>
          {/* Só o ataque tem "à distância": abrir ou arrombar pede estar encostado. */}
          {move.auto && actKind === "attack" && (
            <S.Muted>Ataque à distância? Desligue Mover e ataque de onde está.</S.Muted>
          )}
        </S.Section>
      )}

      {actOn && (
        <S.Section $tone="attack" aria-label={actKind === "attack" ? "Ataque" : ACT_LABELS[actKind]}>
          {act.targets.length > 0 ? (
            <S.Chips aria-label="Alvos">
              {act.targets.map((id) => {
                const label = nameOf(id);
                return (
                  <S.Chip key={id}>
                    {label}
                    <S.IconButton
                      type="button"
                      aria-label={`Remover ${label}`}
                      onClick={() => onDraftChange(removeTarget(draft, id))}
                    >
                      ×
                    </S.IconButton>
                  </S.Chip>
                );
              })}
            </S.Chips>
          ) : (
            <S.Hint>{verb} em alguém ou numa parede para marcar o alvo · segure para marcar vários.</S.Hint>
          )}
          {act.verbs && (
            <S.Segmented role="radiogroup" aria-label="O que fazer">
              {act.verbs.map((v) => (
                <S.Segment
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={actKind === v}
                  onClick={() => onDraftChange(setActKind(draft, v))}
                >
                  {ACT_LABELS[v]}
                </S.Segment>
              ))}
            </S.Segmented>
          )}
          {/* Com o Mover impedido por status, "ligue Mover" e "escolha um destino" não adiantam: a dica de alcance
              já diz que está fora; só o "ataque à distância" (que não precisa de Mover) continua valendo. */}
          {farTarget && !moveOn && !(moveBlockedReason && (resolved.approachBlocked || actKind !== "attack")) && (
            <S.Muted>
              {resolved.approachBlocked
                ? `Não há espaço livre ao lado de ${nameOf(primaryTarget)} — escolha um destino no mapa, ou ataque à distância.`
                : actKind === "attack"
                  ? `${nameOf(primaryTarget)} está a ${resolved.targetSteps} espaços — ataque à distância.`
                  : `${nameOf(primaryTarget)} está a ${resolved.targetSteps} espaços — ligue Mover para chegar até lá.`}
            </S.Muted>
          )}
          {catalogue && actKind === "attack" && (
            <S.WeaponList role="radiogroup" aria-label="Arma">
              {catalogue.weapons.map((w) => (
                <S.Weapon
                  key={w.name}
                  type="button"
                  role="radio"
                  aria-checked={selectedWeapon === w.name}
                  onClick={() => onDraftChange(setWeapon(draft, w.name))}
                >
                  <S.WeaponName>{weaponLabel(w.name)}</S.WeaponName>
                  <S.WeaponStats>
                    {formatDamage(w.dice, w.flatDamage)} · prof. {w.proficiencyLevel}
                  </S.WeaponStats>
                </S.Weapon>
              ))}
            </S.WeaponList>
          )}
        </S.Section>
      )}

      {(showDeclare || moveOn || actOn) && (
        <S.Footer>
          {showDeclare && (
            <S.DeclareButton
              as={BlockableButton}
              blockedReason={unavailableReason}
              stretch
              type="button"
              // Indisponível usa aria-disabled (o Tooltip explica); `disabled` não recebe foco nem toque.
              disabled={!unavailableReason && sendBlocked({ verdict, canDeclare, statusBlock })}
              onClick={onDeclare}
            >
              {declareLabel(verdict, actKind)}
            </S.DeclareButton>
          )}
          {(moveOn || actOn) && (
            <S.ClearButton type="button" onClick={() => onDraftChange({ moveMode: "none" })}>
              Limpar
            </S.ClearButton>
          )}
        </S.Footer>
      )}
      {statusReasons && <S.Hint data-testid="composer-status-hint">{statusReasons}</S.Hint>}
      {unavailableReason ? (
        <S.Hint data-testid="composer-hint">{unavailableReason}</S.Hint>
      ) : !verdict.ready ? (
        <NotReadyHint
          verb={verb}
          reason={verdict.reason}
          collapsible={collapsible}
          moveBlocked={statusBlock.move}
          attackBlocked={statusBlock.attack}
          targetName={primaryTarget ? nameOf(primaryTarget) : undefined}
        />
      ) : (
        blockedReason && <S.Hint data-testid="composer-hint">{blockedReason}</S.Hint>
      )}
    </S.Sheet>
  );
}

function NotReadyHint({
  verb, reason, collapsible, moveBlocked, attackBlocked, targetName,
}: {
  verb: string;
  reason: Exclude<DraftVerdict, { ready: true }>["reason"];
  collapsible: boolean;
  moveBlocked: boolean;
  attackBlocked: boolean;
  /** O alvo do rascunho (a parede fora de alcance), quando há. */
  targetName?: string;
}) {
  // Com o Mover impedido por status, "ligue Mover" ou "escolha um destino" não adiantam: só diz que está longe.
  const text =
    reason === "empty" ? emptyHint(verb, collapsible, moveBlocked, attackBlocked)
    : reason === "out_of_reach" && moveBlocked ? `${targetName ?? "O alvo"} está fora do alcance.`
    : NOT_READY_HINTS[reason](verb);
  return text ? <S.Hint data-testid="composer-hint">{text}</S.Hint> : null;
}
