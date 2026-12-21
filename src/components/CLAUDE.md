# UI Components — arquitetura

Este diretório é o **UI Kit** do front-end: componentes compartilhados entre mais de uma feature/página — ou com alta probabilidade de virarem compartilhados. Componentes específicos de uma única feature ficam em `src/features/<feature>/`.

## `components/` vs `features/`

| Onde | O quê |
|---|---|
| `src/components/` | UI usada por 2+ features/páginas, **ou** com alta probabilidade de virar compartilhada. |
| `src/features/<feature>/` | UI usada por **uma única** feature. |

**Regra de migração:** quando um componente de `features/X/` passa a ser importado por uma 2ª feature (ou por `pages/`), **mova-o** para `components/<camada>/` — não duplique. A migração é deliberada: ao escrever o 2º import, pare e pergunte "isto devia ser compartilhado?". Se sim, migre primeiro, depois importe.

> Exemplo real: `CharacterSidebarItem` e `AdaptiveActionButton` nasceram em `features/campaign/`, passaram a ser usados também por `MatchPage`, e foram promovidos para `components/molecules/`.

## Atomic Design — 5 camadas

Da menor para a maior; cada camada compõe a anterior:

### `ions/` — primitivos sem semântica de domínio
Wrappers de HTML que poderiam viver em qualquer projeto React. Ex.: `BaseButton`, `Logo`, `ExpBar`, `PageTitle`, `FormInput`, `FormTextArea`, `PlusIcon`.

> **Por que `ions/` existe além de `atoms/`?** O Atomic Design canônico (Brad Frost) não tem essa camada. Foi adicionada porque, na prática, é útil distinguir "wrapper de HTML genérico" (ion) de "unidade com semântica do nosso jogo" (atom).

### `atoms/` — UI pequena com semântica de domínio
Já carrega noção do projeto. Ex.: `CampaignCard` (sabe o que é uma campanha), `PageHeader` (cabeçalho verde), `CharacterSheetCard`, `CreateButton`.

### `molecules/` — composição de 2-3 ions/atoms
Pequenas unidades funcionais. Ex.: `ConfirmDialog`, `ExpandableText`, `FormField` (Label + campo + ajuda), `FormCheckbox`, `FormRow`, `RuleSection`, `EmptyState`, `CharacterSidebarItem`, `AdaptiveActionButton`, `BlockableButton` (o jeito único de ação indisponível: `aria-disabled` + "?" + motivo no `Tooltip`), `CharacterSheetHeader`, `PillSelect` (escolher um valor) e `PillMenu` (menu de ações, ex.: "Gerenciar") — a mesma lista presa à pílula, de `useAttachedList` + `AttachedList`; outra lista assim usa essa peça, não copia —, `EdgeDrawer` (aba na borda + gaveta com véu; usada pelos templates para recolher colunas laterais).

**Modal com algo arrastável ou editável dentro** (`ImagePickerModal`, `BackgroundEditorModal`; 2026-08-13):
fechar pelo fundo usa `useBackdropDismiss` (`src/hooks/`), que só fecha se o botão **desceu e subiu**
no próprio fundo, nunca pelo `click` sintético (um arraste que começa dentro e solta fora fechava o
modal e perdia o recorte). Com algo já posto (imagem recortada, URL preenchida), fundo, `Cancelar` e
`Esc` passam por `attemptClose`, que pergunta num `ConfirmDialog` antes de descartar; sem nada, fecha
direto.

### `organisms/` — pedaços grandes de UI auto-suficientes
Sub-seções de página inteiras. Ex.: `CharactersSidebar` (shell + lista de personagens, genérico no tipo do item), `RulesSidebar` (shell + slot de seções de regra), `UpcomingRulesSidebar` (a coluna REGRAS de todas as telas enquanto o sistema de regras não existe: selo "Em breve", os mesmos cards e a mesma nota), `PageTabNav` (abas em forma de pasta; só funciona dentro do `TabbedPanel`, que passa a aba ativa já validada pela página), `TabbedPanel` (a barra de abas colada num painel marrom; exporta `TabPanelHeading` e `TabPanelEmpty`, a linha de vazio/carregando do painel, que comporta um selo ao lado). **O card do site é `cardSurface`** (`src/styles/card.ts`): a moldura e o hover do card de campanha, usados também por partida (`MatchItem`) e mapa (`MapCard`); card novo importa o trecho e acrescenta só padding e layout.

> A pilha Pixi do mapa tático vive em `src/features/tactical-map/` — é usada por uma
> única feature (regra da tabela acima).

### `templates/` — layouts de página
Estrutura macro: header + colunas + slots. Sem dados, sem lógica de negócio — as páginas em `src/pages/` injetam conteúdo via slots.

- **`DetailPageTemplate`** — header + 3 colunas (`leftSidebar`, `children`, `rightSidebar`). Usado por `CampaignPage`, `MatchPage`. Abaixo de 1150 px recolhe a coluna de regras e abaixo de 750 px também a de personagens, cada uma numa `EdgeDrawer`.
- **`ListPageTemplate`** — container com background + header + gate de loading/erro + body centralizado. Usado por `CampaignsPage`, `PublicCampaignsPage`, `CharacterSheetsPage`.
- **`CreateFormTemplate`** — header + coluna de formulário (título + erro + `<form>` + botões) + slot de regras. Usado pelas páginas de criar **e** editar de campanha e de partida. Abaixo de 1149 px recolhe a coluna de regras numa `EdgeDrawer` (aba "REGRAS").
- **`PageState`** — `PageLoading` / `PageError` (com "Tentar de novo") / `PageNotFound`, famílias `world` e `sheet` (`backdrop`). Padrão de guard em `src/pages/CLAUDE.md`.
- **`SignPagesTemplate`** — layout das telas de login/cadastro. Regras do dono (2026-12-01/02): o fundo (céu)
  nunca acaba em cinza, cresce com o conteúdo ao rolar (sem `max-height`); no celular deitado (`landscape` e
  altura ≤ 520) a logo vai ao lado da caixa e o login cabe sem rolar (o cadastro pode rolar); a caixa fica
  entre "só a caixa centralizada" e "logo + caixa centralizados". Paddings e margens, no `.styles`.
  No login, cadastro e início, `RisingClouds` só exibe e anima as nuvens depois que todas carregam.
  Se uma falhar, a camada inteira sai sem recarregar a página.

> As páginas viram **thin orchestrators**: buscam dados (hooks) e compõem templates + organisms. Não têm styled-components de layout.

## Design tokens

Cores, fontes e gradientes vivem em `src/styles/tokens.ts`, em duas camadas (palette × semântica). Componente só usa `colors`/`gradients`/`alpha`; cor crua falha no teste. Regras, grupos de prefixo, fluxo para cor nova e scrollbars: **`src/styles/CLAUDE.md`**.

## Zona pixel-tuned — NÃO normalizar

Os arquivos abaixo têm valores de CSS ajustados **na mão, pixel a pixel**, para compensar SVGs geometricamente imperfeitos (bordas vazias, falta de centralização). Substituir valores por tokens, padronizar paddings ou "limpar" números anômalos **quebra o alinhamento visual**:

- `src/components/molecules/CharacterSheetHeader.tsx`
- `src/features/sheet/MentalsDiagram.tsx`
- `src/features/sheet/PhysicalsDiagram.tsx`
- `src/features/sheet/NenPrinciplesDiagram.tsx`
- `src/features/sheet/AttributeNode.tsx` (o marcador de atributo, extraído do `PhysicalsDiagram`)

Em refactors estruturais (mover arquivo, extrair template): preservar os valores numéricos exatos. Em normalização de tokens: pular esses arquivos. Se o SVG fonte for corrigido, o ajuste no CSS pode ser removido — mas as duas coisas mudam juntas.

## Princípios de design de componente

1. **Slots > variants.** Prefira `children` e props `ReactNode` a `variant: "x" | "y"`. Mais flexível, evita explosão de combinações. (Ex.: `DetailPageTemplate` recebe `leftSidebar`/`rightSidebar`/`children` como slots.)
2. **Genéricos só quando necessário.** `CharactersSidebar<T>` é genérico porque a página decide o tipo do item; templates não precisam.
3. **YAGNI nas props.** Não adicione prop "pra caso de precisar". Adicione quando 2 chamadores diferentes precisarem.
4. **Tipo > runtime check.** Confie no TS na fronteira interna; valide input só na fronteira do sistema (forms, API).
5. **Sem comentários óbvios.** Nome bom > comentário. Comentário só para "por quê não-óbvio" (workaround, constraint).
6. **Promote, don't duplicate.** Segunda feature precisa do componente? Promova. Nunca copie.

## Estilo

`styled-components` apenas — sem arquivos CSS separados. `CharacterSheetTemplate` e filhos (incluindo os Diagrams) usam CSS container queries (`container-type: inline-size` + unidades `cqi`) intensamente — a tipografia escala pela largura do container; cuidado ao redimensionar.

Quando o bloco de `styled-components` de um arquivo passa de ~150 linhas, extraia para `<Componente>.styles.ts` ao lado.

## Testes

Componentes compartilhados são cobertos pelos **integration tests das páginas** que os consomem (`src/pages/__tests__/`, via MSW — ver `src/test/`). Não escrevemos unit test por componente — replicaria o que o integration test já valida. Exceções: ions com lógica própria não-trivial (`ExpBar` tem teste de long-press) e utils puros (`src/features/sheet/__tests__/`).

## Padrões de tela

Valem para o site todo; saíram das rodadas de polimento pré-TCC (2026-10/11). Por que foi decidido:
`docs/superpowers/specs/2026-10-26-front-fase2-auditoria-tcc-design.md` e os arquivos `-decisoes` de `docs/audits/`.

- **Não regredir onde o problema não acontece** (dono, 2026-10-28). Uma correção de tela vale só nas larguras e nos
  casos em que o problema foi medido; fora deles a tela fica pixel a pixel como estava. O visual de cada estado faz
  parte do comportamento: padronizar não pode apagar a diferença entre dois estados (o botão encaixado no fim da
  página não fica igual ao flutuante).
- **Estado de página** (`PageState`): a família segue o fundo da página que falhou: `sheet` (espaço) nas páginas que
  desenham o `CharacterSheetTemplate` e na lista de fichas; `world` em todas as outras, inclusive a rota `*` (dono,
  2026-10-26). O erro tem "Tentar de novo" (principal) e "Voltar para …": lado a lado, cada um na largura do texto;
  empilhados, os dois na largura toda, com o principal em cima. No carregando, depois de 3 s aparece o
  aviso `SERVER_WAKING_HINT` ("O servidor está acordando. Isso pode levar até um minuto."); o "Entrar"
  do login mostra o mesmo texto pelo átomo `ServerWakingHint`.
- **Erro de formulário** (campo, banner de erro do servidor, ficha): sempre o trecho `errorBox`
  (`src/styles/errorBox.ts`): fundo escurecido, borda de 1 px e texto em `feedbackDanger`. Erro novo reaproveita
  o trecho, não inventa outra caixa. O vermelho mais claro (`feedbackDangerText`) foi recusado para isso (dono,
  2026-11-10): sobre o mapa das páginas de campanha e partida ele ficava ilegível.
- **Ação indisponível** (`BlockableButton`): o botão aparece desativado (o Excluir da ficha em campanha não some), o
  "?" fica preso à borda direita do botão e o rótulo não sai do lugar com ou sem ele (2026-10-29). O balão aberto por
  toque ou clique dura 6,25 s e some antes num toque fora (dono, 2026-10-30).
- **Abas** (`TabbedPanel`): a barra só aparece com duas abas ou mais. O jogador não vê abas: na partida fica só com
  "Eventos", e `?tab=` de uma aba que ele não tem cai na primeira (dono, 2026-10-28). Aba sem conteúdo ainda leva o
  `ComingSoonBadge`.
- **Botões flutuantes** (`BottomActions`, `AdaptiveActionButton`): flutuam enquanto há página por baixo e encaixam
  no lugar deles no fim, com o desenho de bloco (não de pílula). Têm sombra funda e aro claro (`floatingElevation`,
  `src/styles/bottomBar.ts`), e a lista reserva `bottomBarReserve` no fim para o último card nunca ficar escondido
  (dono, 2026-10-26).
- **Menu "Gerenciar"** (`PillMenu`): fundo escuro de painel, não o verde do seletor da ficha (dono, 2026-10-30). A
  lista tem sempre a largura do botão; o texto dos itens encolhe para caber (piso de 10 px), e rolar a página não
  muda fonte nem largura (2026-11-03, a pedido do dono).
- **Campos:** no login e no cadastro (`SignField`), rótulo embutido na borda, sempre visível (dono, 2026-10-26); no
  resto do site o rótulo fica em cima. "(opcional)" só nos campos opcionais (`FormField`): marcar os obrigatórios
  poluiria. Validação própria em português (`noValidate`), sem o balão do navegador. Credencial errada no login dá
  uma mensagem só, sem dizer qual campo (dono, 2026-10-23).
- **Alvo de toque** de pelo menos 44 px em todo controle, mesmo que invisível (padding ou pseudo-elemento), sem mudar
  o desenho (dono, 2026-10-26).
- **Textos que dependem do aparelho ou da página:** "Clique"/"Toque" só por `usePointerVerb()` (mouse → "Clique"),
  nunca fixo. O título da aba do navegador sai de `useDocumentTitle(...partes)`, da mais específica para a mais
  geral: "Mesa · O Grande Início · System X System". O produto se chama **System X System**; a sigla SXS só onde o
  nome inteiro não cabe (dono, 2026-10-26).
- **Logo do `PageHeader`** no centro da janela, com ou sem barra de rolagem (`left: calc(50vw - 50%)`); padding ou
  margem com `%` no header quebra os templates em grid (dono, 2026-10-23).
- **Número das barras** (`ProgressBar`, HP e SP): fixo à direita, branco com contorno, como o da EXP; não muda de
  lugar nem de cor enquanto a barra anda (2026-10-26, decisão delegada pelo dono).

## Botões só de ícone vazam

Os controles só de ícone do site (expandir, recolher, fechar) são desenhados **maiores** que a caixa que um
ícone ocuparia e **transbordam** para a borda/padding vizinho. Referências: `ExpandableText` (seta de 54px
pendurada 22px abaixo da caixa), `CharacterProfile` (seta de 6cqi sobre uma barra de 3.8cqi), X de fechar do
`SheetRulesPanel` (50–56px, vaza do cabeçalho para o conteúdo) e do `EdgeDrawer` (36px, 10px acima da
gaveta), `JointProficiencyCard` (seta de 1.8em, piso de 26px, ao lado do rótulo "N armas").

Regras (gatilho: todo botão novo que só tem ícone):
- Faça vazar sempre que couber. Nunca minúsculo, nunca "encaixotado" no tamanho do ícone (caixa com
  borda/fundo justinho), nunca exagerado.
- Nunca cubra nem roube clique de outro controle: o vazamento cai em padding/borda, não em cima de botão.
- O vazamento não pode mudar a altura da linha ou caixa que hospeda o ícone (margem de bloco negativa no
  `JointProficiencyCard`; posicionamento absoluto nos demais).
- Hover/foco sempre por `iconButtonFx` (`src/styles/iconButtonFx.ts`); o ion (`ExpandButton`,
  `CloseButton`) é decorativo e o `<button>` em volta é quem alterna.
- Exceção: o "Voltar" (`BackButton`) não vaza, e está certo.

**O X de fechar** (regra do dono, 2026-12-09): o **desenho** do X vaza **10 px para cima e 10 px para a direita**,
na mesma medida. Medida no desenho, não na caixa: em `x-red.svg` o contorno ocupa o viewBox inteiro (0 a 203,65),
então caixa e desenho têm a mesma borda. Posicione sempre por `closeAnchor` (`src/styles/overhangClose.ts`;
`up`/`out` em px, a partir da borda de preenchimento do ancestral posicionado, então some a borda de 1 px quando há)
ou use `OverhangClose` (`molecules/`, botão de 36 px já pronto). Nunca escreva `top/right` do X à mão.
- Exceção só da borda da tela (folha de largura cheia, gaveta da direita, painel de regras): não há para onde
  vazar à direita. O X sobe 10 px (onde há topo) e o desenho alinha com a margem direita do conteúdo (`out` negativo).
- Absoluto sempre: o X não muda a altura de quem o hospeda e não cobre outro controle (reserve padding no texto
  vizinho, como o `MatchErrorBanner`).

Por quê: é a identidade visual da designer do projeto. Duas sessões do Claude Design desenharam botões
pequenos e encaixotados e o dono do produto os recusou nas duas vezes.
