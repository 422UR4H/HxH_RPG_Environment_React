# Painel de ação da mesa (F2) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** trocar o painel de ação da mesa pelo novo: círculo com quem está em foco, barras da ficha, cartão do jogador por cima do mapa e botão "Enviar ação" encaixado no rodapé.

**Architecture:** o miolo novo (`ActionHead` + `ActionComposer` enxuto) é compartilhado por mestre e jogador; a página monta o conteúdo. O formato de cartão e o rodapé com recorte são CSS do `MatchStageTemplate`/`RailNav`, ligados por uma prop (`panelCard`) que só o jogador passa. O rascunho (`actionDraft.ts`), a resolução e o envio não mudam.

**Tech Stack:** React 19 + TS strict (`verbatimModuleSyntax`), styled-components 6, Pixi (sem teste), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-25-match-front-status-effects-po.md` §8 (inclusive as respostas do dono de 2026-11-29). Layout: `docs/dev/match/layout-da-mesa.md`. Mockup: `docs/superpowers/specs/2026-11-21-status-effects-front-mockups/painel-acao-jogador.html` (telas 1, 2, 3 e 6; as etiquetas de status e os avisos de bloqueio dele são F3/F5).

## Global Constraints

- Código (identificadores, títulos de teste) em inglês; UI e comentários em português.
- Nada de cor crua: só `colors`/`alpha`/`gradients` (um teste falha). **Nenhuma cor nova na palette.** Um token novo: `surfaceNav: palette.brown850` ("rodapé da mesa no empilhado, à frente do cartão de ação").
- Nada de emoji como ícone novo (os rótulos ⚔ 📜 ➜ que já existem ficam). Ícones novos: `react-icons`.
- Mudar só o que foi pedido: texto, ícone ou espaçamento mexido sem pedido é regressão. Header, fila, tela do mestre (fora o miolo) e colunas laterais não mudam.
- Nenhum espaço reservado para status (F3). Nada de bloqueio/cadeado (F5).
- O mapa nunca se mexe nem muda de tamanho ao abrir ou fechar o cartão.
- O mestre nunca tem cartão, recorte nem fechamento por toque; envia de dentro do painel, com o botão "Declarar …" de hoje.
- Cartão/recorte/recolher existem só no jogador **e** `layout.stacked` **e** com personagem (`actorId`). Com colunas o painel é o de hoje, sem cartão, com "Enviar ação" no pé.
- `erasableSyntaxOnly`, `noUnusedLocals`; `import type` para tipos. Rodar `npx tsc -b`, `npx eslint .` e os testes tocados antes de cada commit; a suíte inteira (`npx vitest run`) no fim de cada task.
- jsdom responde falso a todo `matchMedia` = celular em pé (empilhado). `src/test/mockScreen.ts` monta outras telas.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Alvo que sai (peça some do tabuleiro, parede destruída, × no chip) enquanto estava no círculo → o círculo volta ao primeiro alvo restante, ou ao ator; nunca fica um nome "?" preso.
2. Arrastar o mapa (pan) ou pinçar com o cartão aberto → não recolhe; só o toque recolhe.
3. Escolha da casa da fuga com o cartão aberto → a casa tocada é da fuga, não recolhe nem mexe no rascunho.
4. Tocar duas vezes rápido no botão redondo → um envio só (o segundo toque acha `canDeclare` falso ou o cartão fechado).
5. Vida negativa ou acima do máximo (−40/100) → barra vazia/cheia, número verdadeiro, sem quebrar o layout.

## Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `src/components/ions/ProgressBar.tsx`, `src/components/atoms/HpBar.tsx` | prop `mirrored` |
| `src/components/atoms/PieceIcon.tsx` (novo) | moldura de gungi + avatar (ou `children`) |
| `src/features/tactical-map/PieceDragGhost.tsx` | passa a usar `PieceIcon` |
| `src/features/match/combat/panelFocus.ts` (novo) | `FocusSubject`, `useFocusedTarget` |
| `src/features/match/combat/useFocusVitals.ts` (novo) | vida/stamina de quem está no círculo |
| `src/features/match/combat/ActionHead.tsx` + `.styles.ts` (novos) | círculo, barras, nick, etiqueta, fila de alvos |
| `src/features/match/combat/ActionBalances.tsx` (novo, substitui `OwnBars.tsx`) | linha "Saldo" |
| `src/features/match/combat/ActionComposer.tsx` | miolo enxuto |
| `src/features/match/combat/railNotch.ts` (novo), `RailNav.tsx` | recorte em U e botão redondo |
| `src/components/templates/MatchStageTemplate(.styles).ts(x)` | `panelCard` |
| `src/features/match/combat/useCardDismiss.ts` (novo) | toque fora da grade recolhe |
| `src/pages/GamePlayerPage.tsx`, `src/pages/GameMasterPage.tsx` | montagem |

---

### Task 1: Peças do miolo (barra espelhada, ícone da peça, foco, vitais, cabeça do painel, saldo)

**Files:**
- Modify: `src/components/ions/ProgressBar.tsx`, `src/components/atoms/HpBar.tsx`, `src/features/tactical-map/PieceDragGhost.tsx`, `src/features/match/combat/useGameTable.ts`
- Create: `src/components/atoms/PieceIcon.tsx`, `src/features/match/combat/{panelFocus.ts,useFocusVitals.ts,ActionHead.tsx,ActionHead.styles.ts,ActionBalances.tsx}`
- Test: `src/components/ions/__tests__/ProgressBar.test.tsx` (existe? senão criar), `src/features/match/combat/__tests__/{panelFocus.test.ts,ActionHead.test.tsx,ActionBalances.test.tsx}`

**Interfaces — Produces:**

```ts
// ProgressBar / HpBar
mirrored?: boolean; // default false; a barra enche da direita para a esquerda, número à esquerda

// PieceIcon.tsx — ocupa 100% do pai, que define o tamanho (quadrado)
export default function PieceIcon(props: { avatarUrl?: string | null; children?: ReactNode }): JSX.Element;
// sem children: avatar a 70% (top/left 15%), placeholder quando não há url; com children: o conteúdo no lugar do avatar, sobre um disco escuro (`colors.mapPieceFallback`)

// panelFocus.ts
export type FocusSubject =
  | { kind: "character"; id: string; name: string; avatarUrl?: string }
  | { kind: "wall"; id: string; name: string; wallType: WallType; hp: number; maxHp: number };
/** Quem está no círculo entre os alvos, e quem troca. Um alvo recém-marcado vira o foco. */
export function useFocusedTarget(targets: string[]): [string | undefined, (id: string) => void];

// useGameTable(): novo campo no retorno
subjectOf: (id: string) => FocusSubject; // parede → kind "wall" (nome de wallName); senão personagem (nome de nameOf; avatar do participante, senão do npcMap)

// useFocusVitals.ts
export type Vitals = { hp?: { current: number; max: number }; sp?: { current: number; max: number } };
export function useFocusVitals(args: {
  token: string;
  subject: FocusSubject | undefined;
  /** Só quem tem acesso às barras deste personagem (o próprio jogador; o mestre, sempre). Parede: sempre. */
  allowed: boolean;
  participants: Participant[];
  liveHp: Record<string, { hp: number; maxHp: number }>; // state.hp (use o tipo real do reducer)
}): Vitals;

// ActionHead.tsx
export type HeadTag = { label: string; tone: "self" | "target"; pressed?: boolean; onToggle?: () => void };
export default function ActionHead(props: {
  subject: FocusSubject;
  tag?: HeadTag;
  vitals: Vitals;
  /** Todos os alvos, na ordem; com 2 ou mais aparece a fila. O que está no círculo não se repete. */
  targets: FocusSubject[];
  onFocus: (id: string) => void;
}): JSX.Element;

// ActionBalances.tsx
export default function ActionBalances(props: { bars: BarsPayload | null; characterId: string }): JSX.Element;
```

Regras:
- `useFocusedTarget(targets)`: guarda o escolhido; se ele não está em `targets`, vale `targets[0]` (ou `undefined`). Quando um id novo entra em `targets` em relação ao render anterior, ele vira o escolhido (o último novo). No primeiro render vale `targets[0]`. Ajuste de estado durante o render (o padrão de `useActionComposerState`), não efeito.
- `useFocusVitals`: personagem com `allowed` → `hp` = `liveHp[id]` senão `participant.private.health` senão a ficha (`useCharacterSheet(token, id).data.status.health`); `sp` = ficha (`status.stamina`) senão `participant.private.stamina`. `useCharacterSheet` só com `allowed` (id `undefined` desliga a query). Sem `allowed` → `{}`. Parede → `hp` `{ current: hp, max: maxHp }` só se `maxHp > 0` (indestrutível não tem barra); `sp` nunca.
- `ActionBalances`: exatamente o bloco "Saldo" de `OwnBars` (mesmos `data-testid` `balance-action`/`balance-move`, mesmo texto `signed`), sem a vida e sem o padding de painel (`Panel`). `OwnBars.tsx` ainda fica (a Task 4 o apaga).

Geometria do `ActionHead` (do mockup; "linha" = o topo do cartão, y = 0):
- Raiz `position: relative; padding: 12px 14px 0` — a linha do nick: `display: flex; justify-content: space-between; align-items: center; min-height: 22px`. Nick à esquerda 700 15px, `max-width: calc(50% - 58px)`, reticências. Etiqueta à direita: 700 11px, `border-radius: 9px; padding: 2px 9px`; tone self = fundo `colors.mapSelectionRing` texto `colors.textOnLight`; tone target = fundo `colors.mapTargetRing` texto `colors.textPrimary`. Com `onToggle` é `<button aria-pressed>`; desligada (`pressed === false`) = sem fundo, contorno 1 px `mapSelectionRing` e texto `mapSelectionRing`, com área de toque de ao menos 32 px sem aumentar a linha (pseudo-elemento ou margem negativa).
- `Medal` (o palco das barras e do círculo): `position: absolute; top: -58px; left: 50%; width: 300px; height: 104px; transform: translateX(-50%); container-type: inline-size; pointer-events: none` (os filhos tocáveis religam). Dentro: círculo 104 × 104 centrado (`PieceIcon`), `z-index: 2`; barra de vida `position: absolute; z-index: 1; top: 34px; width: 118px; right: calc(50% + 26px)` (`HpBar mirrored`), stamina idem com `left: calc(50% + 26px)` (`SpBar`). As barras passam **por trás** do círculo. `container-type` de 300 px dá à etiqueta da `ProgressBar` (3.8cqi) ~11 px, o tamanho do mockup.
- Barra com rótulo acessível: envolver em `<div role="group" aria-label="Vida">` / `"Stamina"`. Sem dado → a barra não existe no DOM.
- Parede: `PieceIcon` com o ícone dentro (`react-icons/gi`): door `GiWoodenDoor`, window `GiWindow`, secret_door `GiSecretDoor`, wall `GiBrickWall`, terrain `GiMountains`; cor `colors.textMuted`, 46 px.
- Fila de alvos (`targets.length > 1`): os que vêm antes do escolhido à esquerda do círculo, os depois à direita (ordem da lista mantida), botões redondos de 36 px com `PieceIcon`, `gap: 6px`; a base deles fica 28 px acima da linha com barras e 6 px acima sem barras; cada lado rola na horizontal se não couber (`overflow-x: auto`, sem barra de rolagem visível). Cada um é `<button aria-label="Ver {nome}">`; grupo `role="group" aria-label="Alvos da ação"`.

- [ ] **Step 1: testes que falham**

```tsx
// ProgressBar.test.tsx
it("fills from the right and keeps the number on the left when mirrored", () => {
  render(<ProgressBar current={25} max={100} color="red" mirrored />);
  expect(getComputedStyle(screen.getByTestId("progress-fill")).clipPath).toBe("inset(0 0 0 75%)");
  expect(getComputedStyle(screen.getByText("25/100")).textAlign).toBe("left");
});
it("is unchanged without mirrored", () => {
  render(<ProgressBar current={25} max={100} color="red" />);
  expect(getComputedStyle(screen.getByTestId("progress-fill")).clipPath).toBe("inset(0 75% 0 0)");
});

// panelFocus.test.ts (renderHook)
it("focuses the first target and has none without targets", …)          // [] → undefined; ["a","b"] → "a"
it("focuses a target that was just added", …)                           // ["a"] → rerender ["a","b"] → "b"
it("keeps the chosen target while it stays a target", …)                // ["a","b"], set("b"), rerender ["a","b"] → "b"
it("falls back to the first target when the focused one leaves", …)     // foco "b", rerender ["a"] → "a"

// ActionHead.test.tsx
it("shows the nick, the tag and both bars", …)             // group "Vida" e "Stamina" com progressbar aria-valuenow
it("renders no bar without vitals", …)                     // queryByRole("progressbar") null
it("shows a negative hp as an empty bar with the real number", …) // hp {current:-40,max:100}: texto "-40/100", clip-path inset(0 0 0 100%)
it("shows only the life bar for a wall", …)                // subject wall, vitals {hp}
it("lists the other targets and switches the focus on tap", …) // 3 alvos, foco no 2º: botões "Ver A", "Ver C"; clique em "Ver C" → onFocus("c"); não existe "Ver B"
it("has no target row with a single target", …)
it("toggles the tag when it is a button", …)               // aria-pressed false → clique → onToggle

// ActionBalances.test.tsx — mover os casos de saldo do describe("OwnBars") de combatOrganisms.test.tsx
```
- [ ] **Step 2:** rodar `npx vitest run` nesses arquivos → FAIL (módulos não existem).
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** testes passam; suíte inteira, `tsc -b`, eslint limpos.
- [ ] **Step 5:** commit `feat(match): action panel building blocks (piece circle, mirrored bar, focus)`.

---

### Task 2: O miolo no `ActionComposer` e na tela do mestre

**Files:**
- Modify: `src/features/match/combat/ActionComposer.tsx`, `.styles.ts`, `src/pages/GameMasterPage.tsx`
- Test: `__tests__/ActionComposer.test.tsx`, `src/pages/__tests__/GameMasterPage.test.tsx`

**Interfaces:**
- Consumes: Task 1 inteira.
- Produces (props novas/alteradas de `ActionComposer`):
```ts
/** A linha de saldo, logo acima de Mover/Atacar. */
balances?: ReactNode;
/** O envio mora dentro do painel (mestre). Padrão true; o jogador passa false (Task 4). */
showDeclare?: boolean;
/** Textos do painel que recolhe (jogador empilhado): tocar no mapa fecha o cartão. Padrão false. */
collapsible?: boolean;
// actorName sai; "Agindo como" só existe com actors.length > 1 e onActorChange
export function sendBlocked(a: { verdict: DraftVerdict; canDeclare: boolean; unavailableReason?: string }): boolean; // em actionDraft.ts
```

Regras do composer:
- Cabeçalho "Agindo como" (select + × de soltar) **só** com `actors.length > 1`. Com um só personagem a linha inteira não existe, nem o ×.
- Ordem: Agindo como → `balances` → Mover/Atacar → seção Movimento → seção de ação → rodapé (Declarar, se `showDeclare`; Limpar, se há algo) → dica.
- "Destino: …" (e "— ao lado de X") sai. Na seção Movimento: com `move.to` só Dash/Shift (e o aviso de ataque à distância de hoje); sem `to`, a dica de escolher o destino de hoje.
- `showDeclare={false}`: sem botão Declarar; "Limpar" e a dica continuam.
- `collapsible`: a dica do rascunho vazio vira `${verb} em alguém (ou numa parede) para agir, ou em Mover para escolher para onde ir.` Os outros textos não mudam.
- `gridKind`/`formatSlot`/`actorName` sem uso saem do componente e dos chamadores (o jogador ainda monta o composer nesta task: atualize a chamada dele com `balances` **sem** mudar o resto da tela — pode passar `balances={undefined}` e manter `OwnBars` até a Task 4).

Regras do mestre (`GameMasterPage`):
- Em `agirContent`, no lugar do `OwnBars`: `ActionHead` (dentro de um invólucro `MasterHead` com `padding-top: 66px`, para o círculo caber inteiro no painel, que não tem cartão) + `ActionComposer` com `balances={<ActionBalances …/>}`, `actors={npcs}` (id + nickName), `onActorChange={chooseActor}`, `onClearActor`. "Agir por" e "Ação do Mestre" continuam acima, como hoje.
- Quem está no círculo: com ator, `useFocusedTarget(composer.resolved.act?.targets ?? [])` → alvo em foco, senão o ator. Sem ator e com `inspectedId` → o inspecionado (só a cabeça, sem composer). Sem nenhum → nada.
- Etiqueta: foco = ator → `{ label: "agindo", tone: "self", pressed: true, onToggle: → soltar o ator e ficar inspecionando-o }`; foco = alvo diferente do ator → `{ label: "alvo", tone: "target" }`; inspecionando um **NPC** (`npcIds.has`) → `{ label: "agindo", tone: "self", pressed: false, onToggle: () => chooseActor(id) }`; inspecionando personagem de jogador → sem etiqueta (o servidor recusa o mestre agir por ele; espera o back). `NPC` do mapa que não participa da partida → sem etiqueta.
- Barras: `allowed` sempre verdadeiro para o mestre.
- Tocar numa peça que vira inspecionada (personagem de jogador) também leva à seção "agir", exceto se a seção aberta no painel é "personagens" (lá a lista rola até a linha dele, como hoje). O resto de `handlePieceTap` não muda: sem ator, o toque seguinte num NPC o torna ator (é o "segundo que ele clicar entra como agindo"); com ator, é alvo.

- [ ] **Step 1: testes que falham** — em `ActionComposer.test.tsx`: `"hides Agindo como with a single actor"`, `"shows the selector and the release button with two actors"`, `"never prints the destination"` (rascunho manual com `to`: `queryByText(/Destino/)` null, radiogroup "Tipo de movimento" presente), `"has no Declarar but keeps Limpar without showDeclare"`, `"explains Mover in the empty hint when collapsible"`, `"renders the balances above Mover"`. Ajustar os testes velhos que afirmavam "Agindo como X"/"Destino".
  Em `GameMasterPage.test.tsx`: `"shows the acting NPC in the circle with the agindo tag and its bars"`; `"the target takes the circle, and the bars are the target's"`; `"turning agindo off keeps showing the NPC and the next piece tapped becomes the actor"`; `"tapping a player character shows it without a tag and opens Agir"`; `"two targets: tapping the small one switches the circle and not the payload order"` (o `enqueue_action` sai com a mesma ordem de `targetId`).
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. **Step 4:** suíte inteira + tsc + eslint.
- [ ] **Step 5:** commit `feat(match): new action panel core for the master`.

---

### Task 3: Cartão, rodapé com recorte e mapa parado (template)

**Files:**
- Modify: `src/components/templates/MatchStageTemplate.tsx`, `.styles.ts`, `src/features/match/combat/RailNav.tsx`, `src/styles/tokens.ts` (`surfaceNav`), `src/features/match/combat/mapCanvasStyles.ts`, `src/features/tactical-map/stage/mapCornerStyles.ts`, `src/features/tactical-map/{TacticalMapViewer.tsx,TacticalMapStage.tsx,stage/stageProps.ts,stage/ViewportInner.tsx}`
- Create: `src/features/match/combat/railNotch.ts`
- Test: `src/components/templates/__tests__/MatchStageTemplate.test.tsx`, `__tests__/RailNav.test.tsx`, `__tests__/railNotch.test.ts`

**Interfaces — Produces:**
```ts
// MatchStageTemplate
panelCard?: boolean;                        // no empilhado, o painel é um cartão por cima do mapa
onPanelCardHeight?: (px: number) => void;   // altura visível do cartão (0 fechado, com colunas ou sem panelCard)

// MatchStageTemplate.styles.ts
export const HEAD_OVERHANG = 64; // px que a cabeça do painel (ActionHead: círculo 58) sobe acima da linha do cartão

// railNotch.ts
export const NAV_RAISE = 10;   // quanto o rodapé aberto sobe acima da barra de 56
export const ORB_SIZE = 48;
export function notchPath(width: number, height: number): string;

// RailNav
items: RailNavItem[]  // + comingSoon?: boolean → desabilitado, com "em breve"
send?: { itemId: string; label: string; disabled: boolean; onSend: () => void };

// TacticalMapViewer/Stage/ViewportInner
fitInsetBottom?: number; // px do canvas cobertos embaixo; default 0
```

Cartão (só fora de `media.side`, `$card && !sheet`): a `PanelZone` continua sendo a mesma, com
`grid-area: stage; align-self: end; position: relative; z-index: 45; margin: 0 8px -${RAIL_BAR_HEIGHT}px; padding-bottom: ${RAIL_BAR_HEIGHT}px; max-height: calc(46dvh + ${RAIL_BAR_HEIGHT}px); overflow: visible; display: flex; flex-direction: column; background: ${colors.surfaceSidebar}; border-top: none; border-radius: 22px 22px 0 0; box-shadow: 0 -6px 24px ${colors.shadowStrong}`. Com `media.side`, tudo volta ao de hoje (grid-area panel, margens 0, sem raio/sombra, `overflow-y: auto`, `display: block`). Cuidado: o styled-components escreve declarações soltas antes dos blocos `@media`; as regras de `media.side` têm de repor **cada** propriedade. Quem rola no cartão é o conteúdo (Task 4), não a zona.
Por que na área do palco: no tablet em pé o Histórico é coluna só na faixa do mapa; o cartão fica sobre o mapa e nunca sobre ele. Margem negativa embaixo: o cartão desce por trás do rodapé (`z-index` 45 < 55) e aparece pelo recorte.
A linha `panel` da grade fica vazia (auto = 0), então o palco não muda de altura.

Rodapé (`RailZone`, `$card`): fora de `media.side`, fundo `colors.surfaceNav`, sem `border-top`; com `$notched` (`panelCard && panelOpen`), fundo `transparent` (quem pinta é o SVG do `RailNav`). Com `media.side`, como hoje.

`RailNav` com `send`: desenha `<svg aria-hidden>` absoluto `left:0; right:0; bottom:0; height: RAIL_BAR_HEIGHT + NAV_RAISE` com um `path` só (`notchPath(largura medida por useResizeObserver, 66)`, `fill={colors.surfaceNav}`), `filter: drop-shadow(0 -3px 6px …)` com `colors.shadowStrong`, `pointer-events: none`, atrás dos itens. O item `itemId` vira `<button aria-label={send.label} aria-disabled={disabled}>`: `Orb` de 48 px, redondo, fundo `colors.surfaceNav`, `box-shadow: 0 3px 10px ${colors.overlayMedium}, inset 0 1px 0 ${colors.overlayHighlight}`, centrado no item, `top: -24px` em relação à barra de 56 (centro do círculo na linha de cima da barra = 10 px abaixo do topo levantado); dentro a seta `IoSend` (`react-icons/io5`) 26 px; embaixo o texto `send.label` a 8 px da base, 12 px 700. Seta e texto em `colors.actionConfirm` (green500); `disabled` → `colors.textPlaceholder` e o toque não chama `onSend`. Os itens dividem a largura por igual (o recorte fica em `width / 2`; com 3 itens e o do meio enviando, coincide). Item `comingSoon`: `disabled`, rótulo + linha "em breve" (10 px, `colors.statusComingSoon`), opacidade reduzida no ícone/rótulo. O `background` de item pressionado (`surfaceInput`) não se aplica ao item de envio.

`notchPath` (a curva aprovada no mockup; `CX = width/2`, `cy = 10`, `R = 31`, `f = 12`):
```ts
`M0,0 H${CX - R - f} Q${CX - R},0 ${CX - R},${cy} A${R},${R} 0 0 0 ${CX + R},${cy} Q${CX + R},0 ${CX + R + f},0 H${width} V${height} H0 Z`
```

Mapa: a altura visível do cartão é medida no template (`useResizeObserver` num ref da `PanelZone`; `contentRect` exclui o padding, então é a altura visível; a ref precisa existir no 1º render — a zona é sempre montada quando há `panel`). Vale 0 se `!panelCard || !panelOpen`. Vai por `onPanelCardHeight` (efeito) e como variável `--panel-card-height` no `style` da `StageZone`; a `StageZone` define `--stage-bottom-inset: calc(var(--panel-card-height, 0px) + ${HEAD_OVERHANG}px)` só com `$cardOpen`, senão `0px`; em `media.side`, `0px`. `MapHint`, `MapHintButton`, `MapCornerButton` e `MapCornerStack` passam a `bottom: calc(10px + var(--stage-bottom-inset, 0px))` (o editor não define a variável: igual a hoje).
`ViewportInner`: no efeito de enquadrar, `view = { width, height: height - inset }` com `inset = Math.min(fitInsetBottom ?? 0, height / 2)` lido de um **ref** (não é dependência: abrir o cartão não reenquadra), e o centro vertical desce: `vp.moveCenter(center.x, center.y + inset / 2 / scale)`.

- [ ] **Step 1: testes que falham**
```ts
// railNotch.test.ts
expect(notchPath(328, 66)).toBe("M0,0 H121 Q133,0 133,10 A31,31 0 0 0 195,10 Q195,0 207,0 H328 V66 H0 Z");
// RailNav.test.tsx
"turns the sending item into a round button labelled Enviar ação" // getByRole("button",{name:"Enviar ação"}) clique → onSend 1x; onSelect não
"does not send while disabled" // aria-disabled="true"; clique → onSend 0x
"marks a coming-soon item as disabled with em breve"
// MatchStageTemplate.test.tsx (helpers declarationsOf já existem no arquivo)
"lays the player's panel as a card over the map when stacked" // base: grid-area stage, margin-bottom -56px, border-radius 22px 22px 0 0
"puts the card panel back in its column under media.side"     // grid-area panel, margin 0, border-radius 0
"keeps the pushed panel without panelCard"
"paints the notched nav transparent only while the card is open"
"reports zero card height while closed"
```
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** suíte + tsc + eslint (o teste `noRawColors` confere o token).
- [ ] **Step 5:** commit `feat(match): card panel and notched footer in the match template`.

---

### Task 4: A tela do jogador

**Files:**
- Modify: `src/pages/GamePlayerPage.tsx`, `src/pages/__tests__/GamePlayerPage.test.tsx`
- Create: `src/features/match/combat/ActionPanelFrame.tsx` (estilos do miolo do painel do jogador), `src/features/match/combat/useCardDismiss.ts`, `__tests__/useCardDismiss.test.ts`
- Delete: `src/features/match/combat/OwnBars.tsx` (e o describe dele em `combatOrganisms.test.tsx`)

**Interfaces — Consumes:** Tasks 1–3. **Produces:**
```ts
// ActionPanelFrame: cabeça | miolo que rola | pé
export default function ActionPanelFrame(props: { head: ReactNode; foot?: ReactNode; children: ReactNode }): JSX.Element;
// useCardDismiss: toque no canvas fora da grade recolhe o cartão
export function useCardDismiss(args: {
  ref: RefObject<HTMLElement | null>; // o CanvasWrapper
  enabled: boolean;
  grid: GridShape | undefined;
  viewport: ViewportStore;
  onDismiss: () => void;
}): void;
```

`ActionPanelFrame`: no cartão (empilhado) coluna flex com `min-height: 0`; `head` fixa, `children` em `Scroll` (`min-height: 0; overflow-y: auto; overscroll-behavior: contain`). Em `media.side`: `min-height: 100%` em coluna; o miolo não rola por dentro (quem rola é a zona), a cabeça ganha `padding-top: 66px` (o círculo inteiro dentro do painel) e o pé é `position: sticky; bottom: 0` com o fundo do painel e `padding: 10px 12px` (fica no pé da coluna mesmo com pouco conteúdo: `margin-top: auto`).

`useCardDismiss`: `pointerdown/move/up/cancel` na `window` com `createTapTracker()`; só arma se o alvo é um `<canvas>` dentro de `ref`; no `up`, se foi toque e `!isTapConsumed(e)`: converte para mundo (`(clientX - rect.left - t.x) / t.scale`), `worldToSlot`; fora de `isSlotInBounds` → `onDismiss`. Dentro da grade não faz nada (a casa vazia chega por `onEmptySlotClick`; peça e parede têm dono). O ouvinte de `up` na `window` roda depois do da parede (canvas).

Página:
- `const card = layout.stacked && !!actorId;` — `panelCard={card}`; `panelDismissible` como hoje (só vale sem ator / ficha).
- Rail no empilhado com ator: itens **Ficha · Ação · Inventário** (`{ id: "inventario", label: "Inventário", comingSoon: true }`, ícone: `GiKnapsack`; `RailNavItem.icon` passa a `ReactNode`). Com colunas, ou sem personagem: Ação · Ficha, como hoje. `send` só com `card && panelOpen`: `{ itemId: "acao", label: "Enviar ação", disabled: sendBlocked(...), onSend }`.
- `onSend`: `game.declare()` e, no cartão, `setPanelOpen(false)`. Com colunas o painel fica aberto.
- Painel: `ActionPanelFrame` com `head` = `ActionHead`; miolo = `ReactionPanel` (primeiro) + `ActionComposer showDeclare={false} collapsible={card} balances={<ActionBalances/>}`; `foot` (só com colunas, `!layout.stacked`) = botão "Enviar ação" grande: `BlockableButton` `stretch`, `min-height: 48px`, 700 16px, fundo `colors.brandAccent`; indisponível = `surfaceDisabled`/`textDisabledOnDark` (as duas formas, `disabled` e `aria-disabled`), `blockedReason={composerUnavailable}`.
- Círculo: alvo em foco (`useFocusedTarget`), senão o ator. Etiqueta "você" se o id é um personagem do jogador (`myActorIds`), senão "alvo". `allowed` = `myActorIds.has(id)`. Fila de alvos = `resolved.act.targets` via `game.subjectOf`.
- `handleSlotTap`: depois da escolha da fuga: com `card && panelOpen` e o rascunho **não** esperando destino (`draft.moveMode === "manual" && !draft.to` = esperando) → `setPanelOpen(false)` e nada mais. Senão, como hoje (escolhe o destino e abre o painel).
- `useCardDismiss` ligado com `card && panelOpen && !picking && !sheetOpen`.
- `handleDraftChange(next)`: `composer.updateDraft(next)`; se `card`, o rascunho não esperava destino e `next` passa a esperar → `setPanelOpen(false)`.
- Dica no mapa: `card && !panelOpen && !sheetOpen && !picking && !showReactionHint && !composerClosed` e esperando destino → `<MapHint>{verb} num espaço do mapa para escolher o destino.</MapHint>`.
- `fitInsetBottom`: estado alimentado por `onPanelCardHeight`, `cardHeight > 0 ? cardHeight + HEAD_OVERHANG : 0`.
- Nada fecha sozinho fora do empilhado; tocar em peça/parede continua abrindo o painel na aba Ação.

- [ ] **Step 1: testes que falham** (em `GamePlayerPage.test.tsx`; o padrão do arquivo é celular em pé; os existentes que clicam "Declarar" passam a clicar "Enviar ação")
```
"sends from the round footer button and closes the card"           // enqueue_action enviado 1x; match-panel data-open=false
"sends once on a double tap"                                        // dois cliques seguidos → 1 enqueue_action
"keeps the panel open after sending with side columns"              // mockScreen computador; botão no pé
"tapping an empty square with the card open only closes it"         // draft intacto, nenhum destino
"tapping an empty square with the card closed picks the destination and opens the card"
"Mover closes the card and shows the destination hint; the square picked reopens it"
"Mover with a far target keeps the card open (the approach already has a destination)"
"the escape-square pick owns the tap and does not close the card"
"keeps the draft when the card closes"                              // alvo marcado, casa vazia fecha, abrir de novo mostra o alvo
"shows you with your own bars, and the target without bars"
"tapping your own piece shows the você tag with bars"
"shows a wall's name and life in the circle"
"has Ficha, Ação and Inventário in the footer, Inventário disabled" // e Ação · Ficha com colunas
"without a character the Ação item stays a plain item"
```
`useCardDismiss.test.ts`: toque fora da grade chama `onDismiss`; arraste de 20 px não; toque dentro da grade não; toque consumido (`consumeTap`) não; `enabled: false` não.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** suíte + tsc + eslint + `npm run build`.
- [ ] **Step 5:** commit `feat(match): player action card with Enviar ação`.

---

### Task 5: Documentação

**Files:** Create `docs/dev/match/painel-de-acao.md`; Modify `docs/dev/match/layout-da-mesa.md` (seção "Fica para a F2" sai; linha do painel do jogador na tabela; z-index do cartão 45; navegação do jogador; "O mapa não se mexe"), `CLAUDE.md` do front (uma linha apontando o doc novo), comentários do `MatchStageTemplate` que dizem "o painel EMPURRA o mapa".

Conteúdo do doc novo: quem está no círculo e quem vê barras; "agindo" do mestre e o que espera o back; o que recolhe o cartão e o que não; o recorte (números e por que o rodapé aberto sobe 10 px); `fitInsetBottom`; onde mexer na F3 (status em cima do miolo) e na F5 (aviso/cadeado).

- [ ] Escrever, conferir contra o código, commit `docs(match): action panel (F2)`.

---

### Task 6: Prova no navegador (controlador, não subagente)

Larguras e casos da §8.6, mestre e jogador, contas do devseed, Chrome headless por CDP; prints num artefato; correções voltam como tasks. Atualizar o Design System (token `surfaceNav`).
