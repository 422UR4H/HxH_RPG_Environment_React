# F4 dos status — ajustes do dono (rodada 1, 2026-12-09)

**Branch:** `feat/status-effects-apply-f4` (PR #128). Base desta rodada: `e69a0384`.
**Spec:** notas `docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md` (seção F4 e
"Respostas da implementação") e doc dev `docs/dev/match/status-aplicar.md`. Os pedidos abaixo são do dono
do produto, por escrito, e valem acima do desenho anterior onde divergem.

## Global Constraints

- Código em inglês (identificadores, nomes de arquivo, títulos de teste `describe`/`it`); tela, comentários e
  docs em português.
- Cor só por token (`src/styles/tokens.ts`); nunca hex/rgba/`white` (um teste falha). Transparência com `alpha()`.
- `verbatimModuleSyntax`: imports só de tipo com `import type`.
- Não existe teste de layout (jsdom não faz layout nem media query): teste o que é lógica; o visual é provado no
  navegador pelo controlador depois. Não invente asserção de pixel.
- **Botões só de ícone vazam** (`src/components/CLAUDE.md`, "Botões só de ícone vazam"): grandes, a cavalo na
  borda, nunca miúdos nem encaixotados; hover/foco por `iconButtonFx`.
- **Regra nova do X de fechar (dono, 2026-12-09):** o X de 36 px vaza **para cima e para a direita na mesma
  medida**, medida no desenho visível do X (não na caixa transparente). Valor: o desenho passa 10 px para fora
  em cada um dos dois lados. Onde a borda direita do contêiner é a borda da tela (folha de largura cheia, gaveta
  da direita), não há para onde vazar à direita: o X sobe 10 px e o desenho alinha com a margem direita do
  conteúdo.
- Movimento de abrir/fechar: `src/styles/motion.ts` (`MOTION_OPEN_MS` 320, `MOTION_CLOSE_MS` 240, curvas
  dele, só `transform`/`opacity`), respeitando `prefersReducedMotion`.
- Barra de rolagem: a marrom do projeto (`src/styles/scrollbar.ts`, `scopedScrollbar` + `scrollbarPalettes`;
  veja como `MatchStageTemplate.styles.ts` usa). Nunca a cinza padrão do navegador.
- Desativado: `surfaceDisabled` com rótulo `textDisabledOnDark`, nunca só opacidade (README do Design System).
- Commits pequenos, mensagem em inglês no estilo `fix(status): …`, terminando com
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. `git add` pelo nome do arquivo, nunca `-A`/`.`,
  nunca `.superpowers/`, nunca `add -f`.
- Rode `npm run test`, `npm run lint` e `npm run build` antes de reportar.

Larguras de referência (o controlador prova nelas): celular em pé 390 × 844, tablet em pé 753 × 1200 (Tab S9;
cai no layout empilhado), celular deitado 844 × 390, computador 1280 × 800 e 1920 × 1080, tablet deitado
1200 × 753.

---

## Task 1 — O X de fechar vaza para cima e para a direita, em todo o site

Arquivos: `src/features/match/status/form/StatusLayer.tsx` (`WindowClose`), `StatusSheetHeader.tsx`
(`CloseBtn`), `ConfirmApplyStep.tsx`, `RemoveStatusDialog.tsx`, `EditStatusSheet.tsx`,
`src/components/molecules/EdgeDrawer.tsx` (`CloseX`), `src/features/match/combat/MatchErrorBanner.tsx`,
`src/features/rules/SheetRulesPanel.styles.ts`, `src/components/templates/MatchStageTemplate.styles.ts`
(`SheetCloseIcon` e o botão que o envolve), `src/components/CLAUDE.md`.

1. Meça o desenho do X em `src/assets/icons/x-red.svg` (viewBox 203.65): quanto de folga transparente há entre a
   caixa de 36 px e o traço visível. Daí tire o deslocamento da caixa que deixa o **desenho** 10 px para fora no
   topo e 10 px para fora à direita.
2. Crie **um** jeito compartilhado de posicionar esse X (uma constante/um `css` exportado, ou um componente
   `OverhangClose` em `src/components/molecules/`), e use-o em toda janela/diálogo/painel cujo lado direito não
   é a borda da tela: a janela de Aplicar (computador), o **Confira** (janela; hoje o X dele fica inteiro dentro,
   sem vazar), a janela de Editar, `EdgeDrawer` lado esquerdo, `MatchErrorBanner`, o painel de regras
   (`SheetRulesPanel`, X de 50–56 px: mesma regra, proporção igual nos dois lados) e qualquer outro X que você
   encontrar com `grep` por `x-red.svg`/`CloseButton`/`aria-label="Fechar"`.
3. Onde o lado direito é a borda da tela (folha de largura cheia no celular/tablet em pé, `EdgeDrawer` do lado
   direito, a ficha da mesa): o X sobe 10 px e o desenho alinha com a margem direita do conteúdo (a mesma linha
   em que terminam os campos/botões abaixo). Não o empurre para fora da tela.
4. O Confira em janela: o X vaza do **canto da janela** (topo e direita), como na janela de Aplicar; o título do
   Confira sobe para a mesma altura/margem do título "Aplicar status" da janela (hoje há uma margem grande entre o
   título e a borda — tire-a).
5. Atualize `src/components/CLAUDE.md` ("Botões só de ícone vazam"): a regra do X fica explícita — vaza para cima
   e para a direita na mesma medida (desenho, não caixa), com a exceção da borda da tela; cite o helper novo.
6. Nada de mudar a altura da linha/caixa que hospeda o X (posicionamento absoluto); o X nunca cobre outro controle.

Teste: se criar componente, um teste simples de que ele chama `onClose` e tem `aria-label="Fechar"`. Os testes
existentes que acham o X por rótulo continuam passando.

## Task 2 — Janela de Aplicar (computador) e detalhes de todas as telas de status

Arquivos: `ApplyStatusSheet.tsx`, `StatusLayer.tsx`, `ConfirmApplyStep.tsx` (`Primary`), `WhoSeesField.tsx`,
`formControls.tsx`, `StatusPicker.tsx`, `ApplyToBox.tsx`, `CharacterRowCard.tsx`, `EditStatusSheet.tsx`.

1. **Painel da direita só com conteúdo.** Na janela (computador), sem status escolhido a janela mostra só a lista
   (a coluna da esquerda, 540 px úteis) — some o "Escolha um status." e a coluna vazia. Ao escolher, a janela se
   alarga até 1060 px e o formulário aparece à direita; ao voltar para nenhum status (não há esse caminho hoje,
   mas se houver), fecha. Anime a abertura do painel com os números de `motion.ts` (largura/posição da janela
   não animam por `width` — use `transform`/`opacity` no painel que entra, ex.: desliza da esquerda e aparece,
   ou a técnica de `--slide-from` do `motion.ts`; a janela pode trocar de largura de uma vez enquanto o painel
   entra). Sem movimento com `prefersReducedMotion`. O rodapé (Cancelar/Aplicar) continua.
2. **Botão Aplicar desativado.** Hoje ele é verde apagado. Siga o padrão de desativado do site: `surfaceDisabled`
   com texto `textDisabledOnDark` (veja `ActionPanelFrame.tsx`/`ActionComposer.styles.ts`, seletor
   `&[aria-disabled="true"]`). A posição do "?" fica como o `BlockableButton` já faz (é o padrão do repositório,
   decisão 5 da fase 2): não mude o `BlockableButton`.
3. **"Quem vê": a ajuda vira um "?".** A frase "Quem enxerga este status daqui para frente. Para mostrar a todos o
   que ficou escondido, use Revelar, no histórico." sai de baixo dos botões e vai para um "?" ao lado do rótulo
   "QUEM VÊ", mostrando a frase no `Tooltip` (`src/components/ions/Tooltip`) ao passar o mouse, focar ou tocar.
   Ícone: `src/assets/icons/questionmark-sm.svg` (o do designer, o mesmo do `BlockableButton`/`RulesHelpButton`),
   no porte dos botões só de ícone que vazam (nunca miúdo; não pode aumentar a altura da linha do rótulo).
   `aria-label="Ajuda: Quem vê"`. A linha "Marcados com 👁 veem os status aplicados." continua onde está, só com
   Escolher.
4. **Barra de rolagem marrom** em todo lugar que rola nas telas de status: `ScrollBody`, `WindowBody`, as colunas
   da janela de Aplicar (`PickerPane`, `FormPane`), a lista de "Aplicar em", o Confira e o Tirar, se rolarem.
5. **"já tem" vira "já aplicado"** em todo lugar (lista de status e linhas de personagem de "Aplicar em"),
   inclusive testes e comentários que citam o texto.
6. **Capas na lista de personagens** (`CharacterRowCard`): a capa com opacidade 1. O degradê por cima continua
   sólido atrás da peça e do nome (legibilidade), mas termina transparente à direita, para a capa aparecer de
   verdade (ex.: `surfaceSidebar` sólido até ~30%, `alpha(…, 0.6)` em ~55%, transparente em 100%). A linha
   apagada ("já aplicado") continua apagada.

Testes: o texto "já aplicado"; a ajuda do Quem vê acessível pelo "?" (o texto não fica mais visível embaixo);
na janela, sem status escolhido não há "Escolha um status." e o formulário não existe; escolhido, aparece.

## Task 3 — Confira, Tirar no turno aberto e "Cancelada por" no histórico

Arquivos: `ConfirmApplyStep.tsx`, `RemoveStatusDialog.tsx`, `src/features/match/combat/historyLines.ts` (e o
tipo do evento ao vivo `action_cancelled` no reducer, se precisar guardar o `blockedBy`).

1. **Confira — pílulas dos personagens:** a peça (avatar) ocupa toda a parte esquerda da pílula, sem margem
   entre ela e a borda: altura da peça = altura da pílula, encostada na borda esquerda, cortada pelo raio da
   pílula se preciso. Aumente a pílula se for preciso para o avatar ficar legível (~36–40 px de altura).
2. **Tirar no turno aberto — a lista de ações perdidas** não pode parecer botão: hoje cada linha tem borda e
   fundo de botão e um recuo à esquerda estranho. Vire texto de lista: sem borda, sem fundo de botão, sem recuo
   extra, alinhado com a frase de cima (ex.: marcador simples "•" ou um traço discreto à esquerda, em
   `textMuted`/`textPrimary`). Os dois botões de saída e o Cancelar continuam como estão.
3. **Histórico — "Cancelada por …".** Uma ação que um status derrubou não pode dizer "{nome} cancelou". O
   `action_cancelled` ao vivo traz `blockedBy: string[]` (tipos do fio, ex. `"stunned"`; contrato
   `System_X_System/docs/dev/api/match-status-effects.md`, "action_cancelled disparado por status"): o mestre
   recebe todos; o dono só os que vê; ausente no `cancel_action` de quem declarou. Regras da linha:
   - com `blockedBy` não vazio: `Cancelada por {substantivo}` (vários: "Cancelada por atordoamento e
     paralisia"), seguido de `: {ação}` quando há descrição, como a linha de hoje;
   - sem `blockedBy`, mas o dono não pediu o cancelamento (o front sabe se ele mandou `cancel_action` daquela
     ação) → `Cancelada por um status`;
   - sem `blockedBy` e pedido por quem declarou → a linha de hoje ("{nome} cancelou…").
   Substantivos (mapa novo, ao lado do catálogo de status), esta tabela exata: `paralyzed` → "paralisia", `stunned` → "atordoamento", `stupefied` → "espanto",
   `unconscious` → "inconsciência", `dead` → "morte", `restrained`/`grabbed` (Preso, ver o kind real no
   catálogo) → "prisão", `injured` → "lesão", `fallen` (Caído) → "queda", `controlled` → "controle",
   `compelled` → "compulsão", `asphyxiating` → "asfixia", `freezing` → "congelamento", `slowed` → "lentidão".
   Para um kind fora da tabela, use o nome do status em minúsculas ("Cancelada por guarda aberta"). Confira os
   nomes reais dos kinds em `src/features/match/status/statusCatalog.ts` e ajuste as chaves.
   **Só a linha ao vivo.** O histórico gravado (`GET /history`, `kind: "actionCancelled"`) não tem a causa — é
   lacuna do back, fora desta tarefa: não invente a causa ali (deixe como está).

Testes: `historyLines` com `blockedBy` (um, dois, ausente com e sem pedido do dono); RemoveStatusDialog lista
as ações como itens de lista (role `list`/`listitem`), não botões.

## Task 4 — Campos numéricos: digitar no computador, arrastar no toque; Intensidade ao lado do Apelido

Arquivos: `formControls.tsx` (`NumberStepper`), `IntensityStepper.tsx`, o campo "Vida ao voltar" do Morto
(`RemoveStatusDialog.tsx`), demais campos numéricos do formulário (`WeakenedFields`, `SenseFields`,
`ConductFields`, `InjuriesGrid` — confira quais têm número), `StatusFormFields.tsx`.

1. **Um controle numérico só** (evolua o `NumberStepper`; os botões − e ＋ continuam, como ajuste fino):
   - **Mouse e teclado** (`(hover: hover) and (pointer: fine)`): o número no meio é um campo editável
     (`inputMode="numeric"`), o mestre digita o valor; aceita só dígitos; aplica no `change` respeitando
     `min`/`max`; vazio = "não definida" quando o campo permite, senão volta ao último válido ao sair (`blur`).
   - **Toque** (qualquer outro caso): o número no meio **não abre teclado**; é uma faixa que se arrasta na
     horizontal para mudar o valor (direita aumenta, esquerda diminui). Relativo ao ponto onde o dedo começou,
     com aceleração: devagar ~1 unidade a cada 8 px; rápido, até ~5 por 8 px (para chegar a 30 sem dezenas de
     toques). `touch-action: pan-y` na faixa (a rolagem vertical da folha continua). Respeita `min`/`max`.
     Mostre que é arrastável: marcas discretas (riscos) na faixa que andam com o dedo, como um dial, e as setas
     "‹ ›" esmaecidas nas pontas do número, em token de cor. Ao soltar, nada de inércia.
   - Pointer events (não touch events) com captura; `aria-valuenow`/`role="spinbutton"` na faixa, setas do
     teclado também mudam o valor quando focada.
   - Vale para **todos** os campos numéricos das telas de status (Intensidade, Vida ao voltar, e os demais que
     forem número livre). Exceção do dono: números quase sempre pequenos (1, 2, 3) podem ficar só com os
     botões — liste no relatório se achar algum.
2. **Intensidade e Apelido lado a lado** onde couberem (o formulário na janela do computador e onde a largura do
   formulário for ≥ ~560 px; use container query no contêiner do formulário, não o tamanho da tela). Empilhados
   onde não cabem (como hoje). **Exceção:** quando a Intensidade já divide a linha com outra coisa (o "Afeta" do
   Paralisado), fica como está, e o Apelido vai embaixo.
3. Atualize os testes do `NumberStepper`/`IntensityStepper` (digitar; arrastar com pointer events simulados —
   `matchMedia` é mockável no jsdom); e o teste da Vida ao voltar.

## Task 5 — Folhas (celular em pé, tablet em pé, celular deitado)

Arquivos: `ApplyStatusSheet.tsx`, `EditStatusSheet.tsx`, `StatusLayer.tsx`, `StatusSheetHeader.tsx`,
`StatusPicker.tsx`, `StatusFormFields.tsx`, `AffectsToggles.tsx`, `formControls.tsx`.
Comportamento por largura vem de `useMatchLayout` (`stacked`, `landscape`) e `media.landscapePhone`.

1. **Lista de status como bottom sheet** (na folha: celular em pé, tablet em pé e celular deitado): sobe de baixo
   com o movimento de `motion.ts` (`slideBottomMotion`), cantos de cima arredondados, uma alça no topo, **sem
   X**; fecha arrastando a alça/cabeçalho para baixo (passou de ~25% da altura ou soltou rápido para baixo) ou
   tocando fora (no véu). Título "Aplicar status · em {nomes}" logo abaixo da alça. No celular deitado ela fica
   ao lado da coluna de navegação (como a folha de hoje) e precisa caber/rolar (o dono não viu a lista no
   celular deitado: ela tem que aparecer).
2. **Famílias inteiras numa coluna** (folha em pé): a lista em duas colunas, mas cada família (título + seus
   status) fica **inteira** numa coluna só, empilhada como no computador; as famílias se distribuem pelas duas
   colunas (ex.: CSS `columns: 2` com `break-inside: avoid` em cada família, ou duas pilhas balanceadas na ordem
   do catálogo). Nada de uma família começar numa coluna e continuar na outra.
3. **Formulário de aplicar (folha, com Voltar):** o Voltar à esquerda alinhado com a margem esquerda do
   conteúdo, o X à direita alinhado com a margem direita do conteúdo (Task 1, regra da borda da tela); ambos
   vazando 10 px para cima. **Mais espaço** entre o Voltar e o título do status com o ícone (hoje se tocam): pelo
   menos 12 px entre o pé do Voltar e o topo do ícone.
4. **Editar (folha, sem Voltar):** o ícone e o nome do status sobem para a **mesma linha do X**, à esquerda dele
   (sem a margem grande de hoje, que só existe por causa do X). Vale em todas as folhas (celular em pé, tablet em
   pé, celular deitado).
5. **Sem rolagem por um pedacinho.** A folha pode crescer até logo abaixo da barra do topo antes de rolar (hoje
   para 96 px antes); e aperte os respiros verticais (gaps de 18 → ~14 px) para o Editar do celular em pé caber
   sem barra. Barra de rolagem só quando o conteúdo de fato não cabe.
6. **Afeta no celular:** os 4 botões (Ataque, Defesa, Movimento, Esquiva) ocupam a largura toda (4 colunas
   iguais, esticadas), não só encostados à esquerda.
7. **Tablet em pé:** Intensidade e Afeta lado a lado (o mesmo `sideBySide` da janela, mas decidido pela largura
   do formulário — container query, ≥ ~560 px), sem o vazio grande à direita.
8. **Celular deitado — formulário de aplicar:** a rolagem é da folha inteira (título do status, campos, "Aplicar
   em" e o botão Aplicar no fim), exceto o X e o Voltar, que ficam fixos no topo; o título sobe; a barra de
   rolagem encosta na borda direita da folha (hoje fica afastada: o corpo tem o padding da folha; leve a área de
   rolagem até a borda e devolva o respiro por dentro). **Celular deitado — Editar:** ícone e nome do status à
   esquerda do X, na mesma linha; ali só os campos rolam (o título fica fixo), com a barra encostada à direita.

Testes: a lista em folha abre sem botão "Fechar" e fecha tocando no véu; famílias inteiras (cada família é um
grupo com `role="group"`/rótulo, contém todos os seus status). O resto é visual (o controlador prova).

## Task 6 — Docs

Arquivos: `docs/dev/match/status-aplicar.md`, `docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md`.

1. `status-aplicar.md`: o controle numérico (digitar × arrastar, por `pointer`), a lista em bottom sheet, o painel
   da direita que abre ao escolher, "já aplicado", a ajuda do Quem vê no "?", a regra do X, "Cancelada por…" ao
   vivo e o limite do histórico gravado (sem causa até o back mandar). Tire o que ficou falso.
2. Notas, seção "Respostas da implementação" da F4: acrescente as decisões desta rodada, numeradas a partir da
   última existente (o controlador passa o texto das decisões no despacho).
