# Tactical Map — Visão pro dev

> Por onde começar. Estes 6 documentos são pra te ajudar a navegar o sistema de mapa tático. Cada um foca num conceito; este é o mapa do território.

## O que é o tactical map

Um **campo de batalha visual** dentro da partida. Tem:

- Uma **malha** (grade) — quadrada ou hexagonal — definida pelo mestre
- Uma **imagem de fundo** opcional (cenário) que o mestre sobe e ajusta
- **Peças** representando personagens (NPCs e jogadores), posicionadas em slots da malha
- **Paredes** (com portas e janelas) e **névoa de guerra** por linha de visão. As regras de jogo
  delas vivem no back: `System_X_System/docs/game/combate/paredes.md`
- No futuro: **decorações PNG** (árvores, casas), **itens** que podem ser pegos do chão
- No futuro distante: **múltiplos andares** (térreo, 1º andar, subsolo)

Pense em um mapa físico de RPG de mesa — mas digital, multi-jogador, e capaz de muito mais.

## Onde isto vive no produto

| Tela | Para quem | O que faz |
|---|---|---|
| `CreateMapPage` | Mestre | Cria um mapa novo numa campanha (fora de qualquer partida) |
| `EditMapPage` | Mestre | Edita um mapa salvo |
| `CampaignPage` (seção "Mapas") | Mestre | Lista, gerencia, anexa mapas |
| `GamePage` | Mestre + Jogadores | **Vê** o mapa em jogo (in-match). Mestre tem controles especiais |

A separação **edição / visualização** é fundamental no design.

## A arquitetura em uma frase

> Um **núcleo Pixi** (`TacticalMapStage`) que só desenha, envolto por **dois wrappers**: um pra mestre (`TacticalMapEditor`, adiciona toolbar e edição) e um pra jogador (`TacticalMapViewer`, adiciona tap-to-move).

Por que assim? Render escrito uma vez (paridade visual garantida entre mestre e jogador), mas cada papel tem comportamento próprio sem conflito. Mais detalhes em [pixi-stack.md](./pixi-stack.md).

## Stack — o que entra de novo no projeto

| Lib | Pra quê | Doc deste |
|---|---|---|
| **PixiJS v8** | Desenhar o mapa (GPU) | [pixi-stack.md](./pixi-stack.md) |
| **@pixi/react v8** | Escrever a cena Pixi em JSX | [pixi-stack.md](./pixi-stack.md) |
| **pixi-viewport** | Pan e pinch-zoom prontos | [pixi-stack.md](./pixi-stack.md) |
| **Zustand** | Estado local do editor | [state-management.md](./state-management.md) |
| **zundo** | Undo/redo para Zustand | [state-management.md](./state-management.md) |
| **immer** | Escrever mutável, gerar imutável | [state-management.md](./state-management.md) |

**Não substituem** nada que já existe. React Query continua dono do estado servidor; styled-components continua o CSS; container queries continuam o responsivo. Pixi & cia entram **apenas dentro do mapa**.

## Três espaços de coordenadas — e por que importa

Conceito mais difícil deste sistema. Resumo:

- **Slot**: onde a peça "está" no jogo. É `(col, row)` ou `(q, r)` em hex. **Discreto.** O que o RPG usa nas regras.
- **World**: onde a peça é desenhada na cena Pixi. É `(x, y)` em pixels do mundo. **Contínuo.** Não depende de zoom/pan.
- **Screen**: o pixel real onde o usuário tocou na tela. Vem do navegador.

A conversão Slot ↔ World é nossa (`coords.ts`). Screen ↔ World é resolvida pelo `pixi-viewport`. Você quase nunca pensa em Screen — só quando captura input.

Explicado direito em [coordinates.md](./coordinates.md).

## Sync — como mestre e jogadores ficam alinhados

**Modelo turn-based**, não streaming. Mestre **edita localmente** o tempo todo; nada vai pela rede enquanto ele só arrasta peças no rascunho. Quando o mestre **publica** uma mudança (move uma peça oficialmente, revela um NPC oculto), aí sim vai uma única mensagem WebSocket. Os jogadores aplicam o estado novo com uma animação curta.

A **representação da mudança** reaproveita as `Action` e `MasterAction` que já existem no backend Go — não inventamos protocolo de delta separado. Detalhes em [sync-and-delta.md](./sync-and-delta.md).

## Estado: três tipos, três ferramentas

Importante separar:

1. **Estado do servidor** (mapa salvo no banco) → **React Query**, como em todo o resto do projeto.
2. **Estado local do editor** (rascunho que o mestre edita, ferramenta ativa, seleção, undo/redo) → **Zustand**, novo.
3. **Estado de UI simples** (modal aberto, input focado, etc.) → `useState` ou contexto, como sempre.

Não misture. Explicado com exemplos em [state-management.md](./state-management.md).

## "Delta" e JSON Patch — um conceito novo

Quando o mestre publica uma mudança, em vez de mandar o mapa inteiro de novo (3KB por turno), mandamos só "o que mudou" — **delta**. Formato: JSON Patch (RFC 6902).

Exemplo:

```jsonc
// Mestre move a peça p1 do slot (5,5) para (6,5):
[
  { "op": "replace", "path": "/pieces/0/slot/col", "value": 6 }
]
```

40 bytes em vez de KB. Lib `immer` gera isso automaticamente quando a gente "muta" o estado normalmente. Sem precisar montar a lista de operações na mão.

Detalhado em [sync-and-delta.md](./sync-and-delta.md).

## Testar isto

PixiJS desenha com WebGL — e jsdom (o "navegador" do Vitest) não tem GPU. Conclusão: **não testamos a parte gráfica em CI**. Testamos:

- **Matemática** (coords, hex, distorção) com testes puros
- **Estado** (Zustand store) com asserts diretos
- **UI HTML** (toolbar, modais) com Testing Library
- **Integração** (drag → store → save) com msw + Stage mockado

E **validação visual** acontece no navegador, via rota `/dev/tactical-map-demo` que existe desde a Fase 0 + revisão manual.

Tudo isso em [testing.md](./testing.md).

## O editor de mapa — comportamento

O que o mestre encontra no editor (`TacticalMapEditor`), conferido no código:

- **Abas, nesta ordem:** Fundo, Grade, Peças, Paredes (e "Decorações", desativada com "Em breve"). Fundo vem antes de Grade porque a grade se
  ajusta à imagem (botão "Encaixar Grade", nas duas abas).
- **O mapa só se move enquanto é segurado:** sem inércia ao soltar (dono; registrado no refactor, 2026-08-06). Em qualquer aba,
  arrastar fora do que a aba edita (ex.: fora da imagem na aba Fundo) move a câmera.
- **Alças no canvas são objetos Pixi, nunca DOM por cima** (fase 7, 2026-06-08): vivem no mesmo
  espaço de coordenadas que o que controlam, então rotação e perspectiva não pedem conta inversa.
  Segurar Shift muda cursor e cor das alças da grade, para o modo especial não parecer bug.
- **Desfazer/refazer:** botões na barra e `Ctrl/Cmd+Z`, `Shift+Ctrl/Cmd+Z` ou `Ctrl/Cmd+Y`. Com o
  foco num `input`/`textarea`/`contenteditable`, o atalho é do campo. Um só listener de teclado no
  editor, que também trata a seleção: `Delete` apaga a parede selecionada; na peça selecionada, as
  setas movem para a casa vizinha livre e `Esc` desseleciona. Como o histórico agrupa, ver [state-management.md](./state-management.md).
- **Paredes têm dois modos** (2026-06-12): **Selecionar** (padrão: arrastar move a câmera, clicar
  numa parede a seleciona, clicar no vazio desseleciona) e **Desenhando · <tipo>** (escolhido no chip
  do tipo: clique no ponto de encaixe põe ponto, Shift+clique é posição livre, duplo-clique, `Esc` ou
  botão direito fecham a polilinha e continuam desenhando; porta e janela fecham sozinhas; `Esc` sem
  nada em construção, ou clicar no chip ativo, volta a Selecionar). Sair da aba Paredes sempre volta
  a Selecionar.
- **Sair com alterações não salvas pergunta** (botão Voltar, logo do header e fechar a aba do
  navegador). Enquanto há alteração, o rascunho fica também em `localStorage`
  (`tactical-map-draft:<id>` ou `:new`).
- **Salvar com casas fora da imagem pergunta** (`ConfirmDialog`) se pode cortar as colunas/linhas
  descobertas à direita e embaixo.

## Como a parede aparece no mapa

Regra de tela, que antes morava em `System_X_System/docs/game/combate/paredes.md` (movida pela PO,
2026-12-19). O traço segue o estado da parede (`WallsLayer.tsx`):

| Estado | Condição | Traço |
|---|---|---|
| Intacta | `hp == maxHp` | Cor cheia, opacidade 1.0 |
| Danificada | `0 < hp < maxHp` | Tracejada, opacidade 0.8 |
| Destruída | `destroyed` | Pontilhada fina, opacidade 0.4, com um × em cada ponta |
| Indestrutível | `maxHp == 0` | Cor cheia, opacidade 1.0, sem barra de vida |

O tipo muda o traço antes do estado: a porta secreta sai sempre tracejada (vista pelo mestre; para os
jogadores ela é parede comum até ser revelada), o terreno sai pontilhado e a porta aberta tem
desenho próprio. Porta e janela levam o símbolo do tipo, apagado junto quando a parede é destruída.

## Fases do desenvolvimento

O plano original tinha 12 fases. Por que foi decidido assim (registro do design):
`System_X_System/docs/superpowers/specs/2026-05-31-tactical-map-design.md`. O que vale hoje está
nestes docs e no código; onde o código se afastou do spec, vale o código.

O que existe hoje:

- **Editor de mapa:** grade (quadrada e hexagonal), imagem de fundo, peças com altura Z, paredes e
  portas; desfazer/refazer, atalhos e uso no celular.
- **Mapa na partida:** o tabuleiro é do servidor e chega pelo WebSocket; o jogador move por
  intenção (tocar na casa) e o mestre arruma o tabuleiro pelas ações do mestre.
- **Distorção isométrica e rotação** da grade.
- **Névoa e linha de visão:** o jogador vê o que os personagens dele veem e lembra das paredes já
  vistas.

Não existem: PNGs decorativos e editar o mapa em si (fundo, grade) durante a partida.

## Onde tem o quê

```
System_X_System_React/
├─ src/
│  ├─ features/tactical-map/    ← núcleo Pixi + lógica/orquestração do mapa
│  │  ├─ TacticalMapEditor.tsx
│  │  ├─ TacticalMapViewer.tsx
│  │  ├─ TacticalMapStage.tsx    ← núcleo Pixi
│  │  ├─ MapHandlesLayer.tsx
│  │  ├─ WallsLayer.tsx
│  │  ├─ FogLayer.tsx
│  │  ├─ LosSplit.tsx
│  │  ├─ MapEditorToolbar.tsx
│  │  ├─ stage/                  ← camadas do Stage (Bg, Grid, Pieces, Viewport…)
│  │  ├─ hooks/                  ← orquestração do mapa + WS
│  │  ├─ store/                  ← Zustand
│  │  └─ utils/                  ← coords, hex, patches, avatarTexture
│  ├─ components/
│  │  └─ molecules/
│  │     ├─ GridConfigPanel.tsx
│  │     └─ BgImageAdjuster.tsx
│  ├─ pages/
│  │  ├─ CreateMapPage.tsx
│  │  ├─ EditMapPage.tsx
│  │  └─ GamePage.tsx            ← (Fase 6 — substitui placeholder)
│  └─ types/tacticalMap.ts
└─ docs/dev/tactical-map/        ← você está aqui
```

## Próximos passos pra você

1. Leia [pixi-stack.md](./pixi-stack.md) se nunca mexeu com PixiJS.
2. Leia [state-management.md](./state-management.md) pra entender Zustand antes de tocar no editor.
3. Leia [coordinates.md](./coordinates.md) antes de qualquer trabalho que envolva clicks/tap/drag.
4. Leia [sync-and-delta.md](./sync-and-delta.md) quando começar a Fase 7.
5. Leia [testing.md](./testing.md) antes de escrever testes desta feature.

O spec mestre (`System_X_System/docs/superpowers/specs/2026-05-31-tactical-map-design.md`) é o
registro de por que o design é assim; o comportamento atual está nestes docs e no código.
