// Os controles que só a tela do mestre monta: regência (Round, abrir, fechar), a escolha
// do NPC por quem agir, a ação direta numa porta/janela e o painel de arrumar o tabuleiro. Nenhum pergunta "sou mestre?" — a página é que decide montá-los.
import { memo, useState } from "react";
import type { ReactNode } from "react";
import usePointerVerb from "../../../hooks/usePointerVerb";
import styled, { css } from "styled-components";
import CharacterSidebarItem from "../../../components/molecules/CharacterSidebarItem";
import DraggableCard from "../DraggableCard";
import { touchArea } from "../../../styles/touchArea";
import { toSidebarCharacter } from "../sidebarCharacter";
import type { CardDragPoint } from "../cardDragGesture";
import type { CharacterPrivateSummary } from "../../../types/characterSheet";
import Collapse from "../../../components/atoms/Collapse";
import ExpandButton from "../../../components/ions/ExpandButton";
import Tooltip from "../../../components/ions/Tooltip";
import { colors } from "../../../styles/tokens";
import { media } from "../../../styles/breakpoints";
import type { Participant } from "../../../types/match";
import type { WallSegment } from "../../../types/tacticalMap";
import type { RoundMode } from "./combatMessages";
import { ROUND_MODE_LABELS } from "./combatText";
import { SmallButton } from "./MatchTopBar";
import {
  Buttons, CancelButton, ConfirmButton, Dialog, DialogHint, DialogTitle, Overlay,
} from "./dialogStyles";
import ActorPills from "./ActorPills";
import { PanelHint, PanelTitle } from "./panelStyles";
import { usePresence } from "../../../hooks/usePresence";
import { Picker, PickerList, Pill } from "./pickerStyles";
import { MASTER_WALL_LABELS, masterWallVerbs, wallLifeText, wallName } from "./wallVerbs";
import type { MasterWallKind } from "./wallVerbs";

/**
 * Livre × Disputado (o "Round"). Clicar no modo atual não manda nada: o servidor responderia com
 * `round_mode_changed` sem gravar a troca (não é troca), e a linha ao vivo do Histórico
 * piscaria e sumiria no refetch. `placement` decide onde ele aparece: no header a partir do tablet, e
 * no topo da fila no celular — a topbar não tem largura para ele lá.
 */
export function RoundModeSwitch({
  mode,
  onChange,
  placement,
  blockedReason,
}: {
  mode: RoundMode | "";
  onChange: (mode: RoundMode) => void;
  placement: "topbar" | "panel";
  blockedReason?: string;
}) {
  return (
    <ModeGroup role="radiogroup" aria-label="Round" $placement={placement}>
      {(["Free", "Race"] as RoundMode[]).map((m) => (
        <Tooltip key={m} label={blockedReason ?? ""} enabled={!!blockedReason && m !== mode}>
          <ModeButton type="button" role="radio" aria-checked={mode === m} aria-disabled={(!!blockedReason && m !== mode) || undefined} onClick={() => { if (m !== mode && !blockedReason) onChange(m); }}>
            {ROUND_MODE_LABELS[m]}
          </ModeButton>
        </Tooltip>
      ))}
    </ModeGroup>
  );
}

/**
 * O Round no header: rótulo + seletor Livre/Disputado. Some só no celular em pé (lá vive no topo da fila); no celular deitado fica sempre aqui.
 * `memo`: o header re-renderiza a cada abrir/fechar do Histórico; o Round, só quando o regime muda.
 */
export const HeaderRound = memo(function HeaderRound({
  mode,
  onModeChange,
  blockedReason,
}: {
  mode: RoundMode | "";
  onModeChange: (mode: RoundMode) => void;
  blockedReason?: string;
}) {
  return (
    <RoundBox>
      <RoundLabel>Round</RoundLabel>
      <RoundModeSwitch mode={mode} onChange={onModeChange} placement="topbar" blockedReason={blockedReason} />
    </RoundBox>
  );
});

/** Abrir a próxima ação da ordem e fechar o turno aberto — o bastão do mestre. */
export function TurnControls({
  mode,
  onOpenNext,
  onCloseTurn,
  canCloseTurn,
  queueLength,
  orderLength,
  roundTurns,
}: {
  mode: RoundMode | "";
  onOpenNext: () => void;
  onCloseTurn: () => void;
  canCloseTurn: boolean;
  queueLength: number;
  /** Tamanho da ordem da Corrida (`bars.order`). */
  orderLength: number;
  /** Turnos abertos na rodada (`bars.roundTurns`). 0 = nada aconteceu: não se encerra. Ausente = não sei. */
  roundTurns?: number;
}) {
  // Na Corrida o servidor encerra a rodada quando abrir a próxima não acha quem pague
  // (`bars_updated.order` vazio): este botão é como o mestre a encerra, nunca desabilita.
  const endsRound = mode === "Race" && orderLength === 0;
  const empty = !endsRound && queueLength === 0;
  // Encerrar uma rodada em que nada aconteceu só abriria outra igual — o servidor recusa.
  const idleRound = endsRound && roundTurns === 0;
  const blocked = empty || idleRound;
  return (
    <Turn>
      {/* aria-disabled (e não disabled): o botão segue focável e o hover/foco mostram o porquê. */}
      <Tooltip
        label={idleRound ? "Nenhum turno aconteceu nesta rodada ainda" : "A fila de ações está vazia"}
        enabled={blocked}
      >
        <PrimaryButton type="button" aria-disabled={blocked || undefined} onClick={blocked ? undefined : onOpenNext}>
          {endsRound ? "Encerrar rodada" : "Abrir próxima"}
        </PrimaryButton>
      </Tooltip>
      <SmallButton type="button" onClick={onCloseTurn} disabled={!canCloseTurn}>
        Fechar turno
      </SmallButton>
    </Turn>
  );
}

/**
 * O topo da Fila, em todo tamanho: `turn` (os botões do turno) sempre; `round` (título + seletor
 * do Round) só no celular em pé, onde o header não tem largura para ele; no celular deitado o Round fica no header.
 */
export function QueueHeader({ round, turn }: { round: ReactNode; turn: ReactNode }) {
  return (
    <QueueTop>
      <PhoneOnly>{round}</PhoneOnly>
      {turn}
    </QueueTop>
  );
}

/**
 * "Encerrar partida" (spec 2026-11-08 §5): destrutivo, abre a confirmação. Travado, segue
 * focável com `aria-disabled` e o Tooltip diz o porquê — no toque também (Review Focus 4).
 */
export function EndMatchButton({
  blockedReason,
  onClick,
}: {
  blockedReason: string | null;
  onClick: () => void;
}) {
  const blocked = blockedReason !== null;
  return (
    <Tooltip label={blockedReason ?? ""} enabled={blocked}>
      <DestructiveButton type="button" aria-disabled={blocked || undefined} onClick={blocked ? undefined : onClick}>
        Encerrar partida
      </DestructiveButton>
    </Tooltip>
  );
}

/** Por qual NPC da partida o mestre age. Tocar no escolhido o solta. */
export function NpcPicker({
  npcs,
  actorId,
  onChoose,
}: {
  npcs: Participant[];
  actorId: string | undefined;
  onChoose: (id: string | undefined) => void;
}) {
  return (
    <ActorPills
      actors={npcs.map((p) => ({ id: p.characterSheet.uuid, name: p.characterSheet.nickName }))}
      actorId={actorId}
      onChoose={(id) => onChoose(actorId === id ? undefined : id)}
      emptyHint="Nenhum NPC nesta partida. Ponha um NPC no mapa ou em Histórico → Personagens → Adicionar à partida."
    />
  );
}

/**
 * "Adicionar à partida": um botão que abre os NPCs da campanha que ainda não estão nela, como
 * os mesmos cards da lista de Personagens. Tocar no card não abre ficha (não é participante):
 * só arrasta — para o mapa (põe a peça; o servidor inscreve) ou para a lista (`add_npc`).
 */
export function AddNpcPicker({
  candidates,
  onDragStart,
  compact = false,
  mapOnScreen = true,
}: {
  candidates: Array<{ id: string; sheet: CharacterPrivateSummary }>;
  onDragStart: (id: string, point: CardDragPoint) => void;
  /** Sem mapa na tela, a dica não manda arrastar para ele. */
  mapOnScreen?: boolean;
  /** O Histórico encaixado a 200: o texto do botão fica curto. */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // A moldura fica até o Collapse terminar de fechar: sem ela a lista encolheria sem borda nem fundo.
  const frame = usePresence(open);
  if (candidates.length === 0) return null;
  return (
    <AddBlock
      data-add-npc
      data-open={frame.mounted}
      onTransitionEnd={(e) => {
        if (e.propertyName === "grid-template-rows" && frame.closing) frame.settle();
      }}
    >
      <AddToggle
        type="button"
        aria-expanded={open}
        aria-label="Adicionar à partida"
        onClick={() => setOpen((o) => !o)}
      >
        <span>{compact ? "Adicionar" : "Adicionar à partida"}</span>
        <ExpandButton isExpanded={open} />
      </AddToggle>
      <Collapse open={open}>
        <AddList>
          <PanelHint>
            {mapOnScreen
              ? "Arraste um NPC para o mapa ou para a lista de Personagens."
              : "Arraste um NPC para a lista de Personagens."}
          </PanelHint>
          {/* Os cards só existem aberta ou fechando: numa campanha grande, fechada não paga por eles. */}
          {frame.mounted &&
            candidates.map((c) => (
              <DraggableCard key={c.id} draggable onDragStart={(point) => onDragStart(c.id, point)}>
                {/* isMaster=false: o card não clica (sem mão nem realce); só arrasta. */}
                <CharacterSidebarItem character={toSidebarCharacter(c.sheet)} isMaster={false} onClick={noop} />
              </DraggableCard>
            ))}
        </AddList>
      </Collapse>
    </AddBlock>
  );
}

const noop = () => {};

/**
 * O painel do modo Arrumar (F12): quem pode ir ao mapa (participante sem peça, NPC da
 * campanha fora da partida — o servidor o inscreve ao pôr) e, com uma peça selecionada,
 * tirá-la. Os gestos enviam a alteração pela página. `memo`: abrir e fechar gavetas não o refaz.
 */
export const ArrangePanel = memo(function ArrangePanel({
  placeable,
  placingId,
  onChoosePlace,
  selectedName,
  onRemove,
}: {
  placeable: Array<{ id: string; name: string }>;
  placingId: string | undefined;
  onChoosePlace: (id: string | undefined) => void;
  /** Nome de quem tem a peça selecionada no mapa, se há uma. */
  selectedName: string | undefined;
  onRemove: () => void;
}) {
  const verb = usePointerVerb().toLowerCase();
  return (
    <Picker aria-label="Arrumar o tabuleiro">
      <PanelTitle>Arrumar o tabuleiro</PanelTitle>
      <PanelHint>
        Arraste uma peça para movê-la, ou {verb} nela para tirá-la do mapa. As mudanças são imediatas.
      </PanelHint>
      {selectedName && (
        <SmallButton type="button" onClick={onRemove} title={`Tirar ${selectedName} do mapa`}>
          Tirar do mapa
        </SmallButton>
      )}
      <PanelTitle id="arrange-place-title">Pôr no mapa</PanelTitle>
      {placeable.length === 0 ? (
        <PanelHint>Todos os participantes já estão no mapa.</PanelHint>
      ) : (
        <PickerList role="group" aria-labelledby="arrange-place-title">
          {placeable.map((c) => (
            <Pill
              key={c.id}
              type="button"
              aria-pressed={placingId === c.id}
              onClick={() => onChoosePlace(placingId === c.id ? undefined : c.id)}
            >
              {c.name}
            </Pill>
          ))}
        </PickerList>
      )}
    </Picker>
  );
});

/**
 * O mestre tocou numa porta ou janela sem NPC escolhido: a ação é DELE, na hora, sem turno
 * (`enqueue_master_action`), trancada ou não. Mora no painel Agir, abaixo de "Agir por" — com
 * um NPC escolhido, a parede vira alvo do compositor e este card não aparece.
 */
/**
 * A mão do mestre nas paredes que ele tocou (sem NPC): o estado e a vida de cada uma, e os verbos
 * dele, na hora (`enqueue_master_action`). Uma parede: os verbos dela. Várias (segurar junta mais
 * uma): o que vale para todas — destruir as que ainda estão de pé (um terremoto).
 */
export function WallMasterPanel({
  walls,
  onInteract,
  onDismiss,
}: {
  walls: WallSegment[];
  onInteract: (kind: MasterWallKind, wallIds: string[]) => void;
  onDismiss: () => void;
}) {
  // Destruir não tem volta: pede um segundo toque explícito (um clique errado derrubaria a parede).
  const [confirmDestroy, setConfirmDestroy] = useState(false);
  if (walls.length === 0) return null;
  const single = walls.length === 1 ? walls[0] : undefined;
  const standing = walls.filter((w) => !w.destroyed);
  const verbs: MasterWallKind[] = single ? masterWallVerbs(single) : standing.length ? ["destroy"] : [];
  const targetIds = single ? [single.id] : standing.map((w) => w.id);
  return (
    <Picker aria-label="Ação do Mestre">
      <WallHeader>
        <PanelTitle>
          Ação do Mestre · {single ? wallName(single) : `${walls.length} paredes`}
        </PanelTitle>
        <DismissButton type="button" aria-label="Soltar as paredes" title="Soltar as paredes" onClick={onDismiss}>
          ×
        </DismissButton>
      </WallHeader>
      {single ? (
        <WallFacts wall={single} />
      ) : (
        <WallList>
          {walls.map((w) => (
            <li key={w.id}>
              <strong>{wallName(w)}</strong> — {wallLifeText(w)}
            </li>
          ))}
        </WallList>
      )}
      <PanelHint>
        Acontece na hora, sem turno. {single ? "Segure em outra parede para juntar mais." : "Destruir derruba todas as que estão de pé."}
      </PanelHint>
      {verbs.length > 0 && (
        <PickerList>
          {verbs.map((v) => (
            <SmallButton
              key={v}
              type="button"
              onClick={() => (v === "destroy" ? setConfirmDestroy(true) : onInteract(v, targetIds))}
            >
              {v === "destroy" && !single ? `Destruir ${standing.length}` : MASTER_WALL_LABELS[v]}
            </SmallButton>
          ))}
        </PickerList>
      )}
      {confirmDestroy && (
        <Overlay onClick={() => setConfirmDestroy(false)}>
          <Dialog role="dialog" aria-modal aria-label="Destruir" onClick={(e) => e.stopPropagation()}>
            <DialogTitle>
              {single ? `Destruir ${wallName(single)}?` : `Destruir ${standing.length} paredes?`}
            </DialogTitle>
            <DialogHint>
              {single ? "Ela vai ao chão" : "Elas vão ao chão"} na hora, e não dá para desfazer: nenhuma ação da
              mesa levanta uma parede de novo.
            </DialogHint>
            <Buttons>
              <CancelButton type="button" onClick={() => setConfirmDestroy(false)}>Cancelar</CancelButton>
              <ConfirmButton
                type="button"
                onClick={() => {
                  setConfirmDestroy(false);
                  onInteract("destroy", targetIds);
                }}
              >
                Destruir
              </ConfirmButton>
            </Buttons>
          </Dialog>
        </Overlay>
      )}
    </Picker>
  );
}

function WallFacts({ wall }: { wall: WallSegment }) {
  const state: string[] = [];
  if (!wall.destroyed && (wall.wallType === "door" || wall.wallType === "window" || wall.wallType === "secret_door")) {
    state.push(wall.open ? "Aberta" : "Fechada");
    if (wall.locked) state.push("trancada");
  }
  if (wall.wallType === "secret_door") state.push(wall.revealed ? "revelada" : "escondida dos jogadores");
  return (
    <WallLife data-destroyed={wall.destroyed || undefined}>
      <strong>{wallLifeText(wall)}</strong>
      {wall.maxHp > 0 && (
        <LifeBar aria-hidden>
          <LifeFill style={{ width: `${Math.max(0, Math.min(100, (wall.hp / wall.maxHp) * 100))}%` }} />
        </LifeBar>
      )}
      {state.length > 0 && <span>{state.join(", ")}.</span>}
      {wall.resistance > 0 && !wall.destroyed && <span>Resistência {wall.resistance}.</span>}
    </WallLife>
  );
}

const WallLife = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: ${colors.textPrimary};

  &[data-destroyed] strong {
    color: ${colors.textMuted};
  }
`;

const LifeBar = styled.div`
  height: 6px;
  border-radius: 3px;
  background: ${colors.surfaceInput};
  overflow: hidden;
`;

const LifeFill = styled.div`
  height: 100%;
  background: ${colors.brandAccent};
`;

const WallList = styled.ul`
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  color: ${colors.textPrimary};
`;

const WallHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const DismissButton = styled.button`
  background: none;
  border: none;
  color: ${colors.textMuted};
  font-size: 16px;
  line-height: 1;
  padding: 0 4px;
  cursor: pointer;
`;

/* Mora dentro da lista de cards (que já tem as margens): sem recuo lateral próprio. */
// Fechado é só o botão; aberto, botão + dica + cards ganham a moldura das colunas marrons.
const AddBlock = styled.section<{ "data-open": boolean }>`
  display: flex;
  flex-direction: column;
  padding: 6px;
  border: 1px solid transparent;
  border-radius: 6px;

  &[data-open="true"] {
    border-color: ${colors.borderDivider};
    background: ${colors.surfaceSidebar};
  }
`;

/* O espaço entre os itens mora aqui, dentro do Collapse: fechado, não sobra folga embaixo do botão. */
const AddList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 6px;
`;

// Rótulo + seta logo depois (gap 8), como o JointProficiencyCard; a seta gira com `aria-expanded`.
const AddToggle = styled(SmallButton)`
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  text-align: left;

  img {
    width: 1.8em;
    min-width: 20px;
    margin-block: -0.35em;
  }

  @media (any-pointer: coarse) {
    min-height: 44px;
  }
`;

/** Topo da Fila: o Round (só no celular em pé) e os botões do turno; quebra de linha se não couber. */
const QueueTop = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 12px 0;
`;

const PhoneOnly = styled.div`
  display: contents;

  ${media.tabletUp} {
    display: none;
  }

  /* No celular deitado o Round fica sempre no header (como no tablet), nunca no topo da fila. */
  ${media.landscapePhone} {
    display: none;
  }
`;

const Turn = styled.div`
  display: flex;
  /* A fila de 200 (duas colunas compactas) não comporta os dois botões lado a lado: o segundo desce. */
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
`;

const RoundBox = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;

  ${media.phone} {
    display: none;
  }

  /* Regras do celular deitado por último: vale sobre a largura (ex.: 667x375 é < 768 px). */
  ${media.landscapePhone} {
    display: flex;
  }
`;

const RoundLabel = styled.span`
  font-size: 12px;
  font-weight: 600;
  color: ${colors.textPlaceholderStrong};
`;

const ModeGroup = styled.div<{ $placement: "topbar" | "panel" }>`
  display: inline-flex;
  border: 1px solid ${colors.borderInput};
  border-radius: 6px;
  > :first-child button { border-radius: 5px 0 0 5px; }
  > :last-child button { border-radius: 0 5px 5px 0; }

  ${({ $placement }) =>
    $placement === "topbar" &&
    css`
      ${media.phone} {
        display: none;
      }
    `}
`;

const ModeButton = styled.button`
  ${touchArea}
  font-size: 12px;
  border: none;
  padding: 6px 10px;
  cursor: pointer;
  background: transparent;
  color: ${colors.textPlaceholderStrong};

  &[aria-checked="true"] {
    background: ${colors.brandAccent};
    color: ${colors.textPrimary};
    font-weight: 600;
  }
  &[aria-disabled="true"] {
    background: ${colors.surfaceDisabled};
    color: ${colors.textDisabledOnDark};
    cursor: not-allowed;
  }
`;

const PrimaryButton = styled(SmallButton)`
  border-color: ${colors.brandAccent};
  background: ${colors.brandAccent};

  &[aria-disabled="true"] {
    background: ${colors.surfaceDisabled};
    border-color: ${colors.surfaceDisabled};
    color: ${colors.textDisabledOnDark};
    filter: none;
    cursor: not-allowed;
  }
`;

const DestructiveButton = styled(SmallButton)`
  border-color: ${colors.actionDestructive};
  background: transparent;
  color: ${colors.actionDestructiveText};

  &[aria-disabled="true"] {
    background: ${colors.surfaceDisabled};
    border-color: ${colors.surfaceDisabled};
    color: ${colors.textDisabledOnDark};
    filter: none;
    cursor: not-allowed;
  }
`;
