# F4 dos status — ajustes do dono (rodada 2, 2026-12-10)

**Branch:** `feat/status-effects-apply-f4` (PR #128). Base desta rodada: `3060dbdd`.
**Spec:** notas `docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md` (seção F4, "Respostas da
implementação" e "Rodada de ajustes do dono (2026-12-09)") e doc dev `docs/dev/match/status-aplicar.md`. Os pedidos
abaixo são do dono do produto, por escrito, e valem acima do desenho anterior onde divergem.

## Global Constraints

- Código em inglês (identificadores, nomes de arquivo, títulos de teste `describe`/`it`); tela, comentários e
  docs em português.
- Cor só por token (`src/styles/tokens.ts`); nunca hex/rgba/`white` (um teste falha). Transparência com `alpha()`.
- `verbatimModuleSyntax`: imports só de tipo com `import type`.
- Não existe teste de layout (jsdom não faz layout nem media query): teste o que é lógica; o visual é provado no
  navegador pelo controlador depois. Não invente asserção de pixel.
- Botões só de ícone vazam (`src/components/CLAUDE.md`), X de fechar por `closeAnchor`; hover/foco por `iconButtonFx`.
- Movimento: `src/styles/motion.ts`, só `transform`/`opacity`, respeitando `prefersReducedMotion`.
- Commits pequenos, mensagem em inglês no estilo `fix(status): …`, terminando com
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. `git add` pelo nome do arquivo, nunca `-A`/`.`,
  nunca `.superpowers/`, nunca `add -f`. Nunca `git stash`.
- Rode os testes da área tocada, `npm run lint` e `npx tsc -b` antes de reportar (a suíte inteira o controlador roda
  no fim; ela leva ~5 min).

Larguras de referência: celular em pé 390 × 844, tablet em pé 753 × 1200 (Tab S9; layout empilhado), celular
deitado 844 × 390, computador 1280 × 800 e 1920 × 1080, tablet deitado 1200 × 753.

---

## Task 1 — Textos: "Cancelada:" sem causa conhecida; "esta ação"/"estas ações"

1. `src/features/match/combat/historyLines.ts`, caso `action_cancelled` sem causa de status: o histórico não diz
   quem cancelou (o back grava, mas não manda; e linhas antigas não distinguem um cancelamento do jogador de uma
   derrubada por status). Troque `"{nome} cancelou: {ação}"` por **`"Cancelada: {ação}"`** e
   `"{nome} cancelou uma ação"` por **`"Ação de {nome} cancelada"`**. As linhas com causa ("Cancelada por …")
   não mudam. Procure no `src/` outros textos "cancelou" que descrevam um cancelamento de ação na tela (linha ao
   vivo, aviso) e aplique a mesma regra onde a origem não é conhecida; onde o código sabe com certeza que foi a
   própria pessoa (ex.: aviso local logo após ela tocar em Cancelar), mantenha. Liste no relatório cada texto
   visto e o que decidiu.
2. `src/features/match/status/form/RemoveStatusDialog.tsx:99`: "perdeu estas ações:" só com 2 ou mais ações; com
   uma, **"perdeu esta ação:"**. Confira no mesmo arquivo e em `ConfirmApplyStep.tsx` outros textos que falam de
   ações/status no plural fixo e aplique a mesma regra (singular com 1).
3. Testes: atualize os que esperam o texto antigo; acrescente um caso de singular e um de plural.

## Task 2 — O "?" menor e alinhado; foco verde no fluxo de status

1. `FieldHelp` (`src/features/match/status/form/formControls.tsx`): o "?" ao lado de um rótulo (Quem vê na tela de
   aplicar e na de editar) fica **menor** (o dono: "diminua um pouco") e **centralizado na vertical com o texto do
   rótulo**. Hoje é 28 px numa linha de 18 px. Alvo: ~22 px de botão (o desenho do "?" visivelmente ~0,1× menor
   não basta; ele tem de parecer do tamanho do texto em caixa alta + respiro), centro do desenho na linha média
   do texto. O SVG `questionmark-sm.svg` pode ter margem desigual: meça o desenho (viewBox e contorno) e corrija
   com deslocamento, não "no olho". Continua vazando sem mudar a altura da linha.
   O "?" do `BlockableButton` (dentro de botões, sem rótulo ao lado) **não** muda.
2. Foco: no fluxo de status, todo anel/borda de foco que hoje usa `colors.actionHighlight` (amarelo) passa a
   `colors.brandAccent` (o verde do `FormInput`, "anéis e bordas de foco"). Hoje: `NumberStepper.tsx` (o campo de
   digitar e a faixa) e `formControls.tsx:58`. Procure outros em `src/features/match/status/`.

## Task 3 — Faixa de arrastar da Intensidade: a régua anda como régua

Bug do dono no tablet: arrastar para a esquerda deveria **aumentar** (é uma régua: os riscos andam com o dedo,
então puxar a régua para a esquerda traz os números maiores, que estão à direita); hoje é o contrário e parece
"travado no 1" e "começando do maior". Use o skill superpowers:systematic-debugging: confirme a causa no código
(`DragValue` em `src/features/match/status/form/NumberStepper.tsx`, `onPointerMove` soma `dx` positivo como
aumento) e procure se há um segundo defeito (posição inicial errada ao retomar um arrasto, `pointercancel` no
toque, captura perdida, valor velho no fechamento) antes de corrigir.

- Correção: arrastar para a **esquerda aumenta**, para a direita diminui; os riscos continuam andando junto com o
  dedo (o sinal de `--phase` inverte junto). Teclado: seta para a direita/cima continua aumentando (é o padrão de
  `spinbutton`), não inverta o teclado.
- Os testes puros de `numberStepperMath` e os do componente que simulam `pointermove` mudam de sinal; acrescente
  um teste que arrasta à esquerda a partir de 1 e vê o valor subir, e um que arrasta à direita e desce até o
  mínimo sem travar a volta.
- Não mexa no visual da faixa além do sinal (o estilo novo sai de um mockup à parte, depois).

## Task 4 — Apelido: ordem, pares por largura, fecha de novo; Salvar do tamanho do Cancelar

**Decisão de UI (do controlador, a pedido do dono):** o Apelido é o nome deste status (ele aparece ao lado do
título: "Atordoado · Em choque"); fica **logo abaixo do título, antes dos campos do tipo**, em todas as telas
(aplicar e editar, folha e janela). Motivos: proximidade com o que ele nomeia, posição sempre igual em todos os
tipos, e o bloco mais alto (rótulo + sugestões + campo) à esquerda ancora a linha quando divide a linha com a
Intensidade (que é compacta). Ordem nova do `StatusFormFields`: **Apelido → campos do tipo → Quem vê**.

Larguras do formulário (container query `status-form`, já existe), só para os tipos de Intensidade única
(`LONE_INTENSITY_KINDS`):
- **< 440 px** (celular em pé): tudo empilhado — Apelido, Intensidade, Quem vê.
- **440 a 599 px** (janelas do computador, ~470): **Apelido | Intensidade** na mesma linha (Apelido à esquerda,
  `1fr`; Intensidade à direita, a mesma largura de hoje ou um pouco menor se ficar melhor); Quem vê em linha cheia.
- **≥ 600 px** (folha do tablet em pé ~725, celular deitado ~744): **Apelido em linha cheia** no topo;
  **Intensidade | Quem vê** na linha de baixo, a Intensidade estreita (~160 px) e o Quem vê com o resto (os 4
  botões do Quem vê não podem quebrar linha; confira a largura mínima e ajuste o corte se 600 não bastar).
  Nome da constante: `STATUS_FORM_WIDE_MIN`.
- Paralisado continua com Intensidade | Afeta (regra de `STATUS_FORM_AFFECTS_PAIR_MIN`), agora abaixo do Apelido.
- A edição em janela (`layout="grid"`, rótulo | controle) também passa a ter o Apelido primeiro; o
  `gridPairReset` acompanha a nova ordem.

Apelido fecha de novo: hoje `AliasField` lembra no `localStorage` (`ALIAS_TYPING_KEY`, regra R11 antiga) que o
mestre abriu o campo, e o campo volta aberto em toda tela nova. O dono: "não faz sentido nenhum". Tire essa
memória (e a chave): no toque o campo abre fechado em toda tela nova, exceto quando já tem apelido (editar um
status com apelido). Com mouse continua sempre aberto. Limpe a chave velha do `localStorage` de quem já a tem
(um `removeItem` uma vez no módulo ou no componente). Testes acompanham.

Salvar: no rodapé da edição em folha (`EditStatusSheet.tsx`), Salvar e Cancelar com a **mesma largura** (hoje o
Cancelar é mais largo). Veja se o rodapé da tela de aplicar tem o mesmo desequilíbrio e, se tiver, iguale também.

## Task 5 — Lista de status em linhas; título que rola no celular deitado

1. `StatusPicker.tsx`, `layout="list"` (a folha): hoje é `columns: 2` (colunas de texto: as famílias descem a
   primeira coluna e continuam na segunda). O dono quer **em linhas**, como no computador: a 1ª família na 1ª
   coluna e a 2ª na 2ª coluna, na mesma linha; a 3ª e a 4ª na linha de baixo, e assim por diante. Use grade
   (`grid-template-columns: repeat(2, minmax(0, 1fr))`, 3 no `media.landscapePhone`, `align-items: start`), com
   o mesmo respiro entre linhas que a janela usa. A ordem das famílias (`PICKER_GROUPS`) não muda.
2. Celular deitado, lista em bottom sheet (`StatusBottomSheet.tsx`): hoje só a lista rola e o título
   ("Aplicar status · em …") fica parado. No `media.landscapePhone`, o título rola junto com a lista (a folha
   inteira rola); a área de arrastar fica só a alça, que continua parada no topo. Fora do celular deitado nada muda.

## Task 6 — Folhas de status com a altura da folha de trás

No layout empilhado (celular e tablet em pé, celular deitado), as folhas de status (lista, aplicar, confira,
editar, tirar — tudo que usa `sheetFrame`) abrem por cima de outra folha da mesa (o painel do personagem
`PanelZone`, ou a ficha `SheetZone`). Hoje a folha de status pode ser mais baixa que a de trás, e o Voltar e o X
que vazam acima dela ficam "flutuando" em cima da folha de trás.

**Decisão (do controlador, a pedido do dono):** a folha de status tem **no mínimo a altura da folha de trás**
(o topo das duas na mesma linha, ou a de status mais alta), sem véu escuro. Motivos: ela substitui a de trás como
um passo de navegação; o Voltar e o X passam a vazar sobre o mapa, que é o fundo da tela; a altura deixa de pular
entre lista → formulário → confira; não há véu que escureça metade de um botão vazado. Espaço vazio embaixo do
conteúdo é aceitável (o dono disse).

- Meça o topo visível da superfície de trás (a que estiver aberta) quando a folha de status abre e quando a tela
  muda de tamanho; use isso como `min-height` da folha de status (sem passar do `max-height` que já existe).
  Sem folha de trás (ex.: aberta de outro lugar), nada muda.
- Prefira uma medição só, num lugar (hook pequeno em `src/features/match/status/form/`), e um atributo
  `data-*` nas superfícies da mesa para achá-las, em vez de acoplar o template a status.
- O conteúdo curto fica no topo da folha e o rodapé com os botões fica no pé dela (o `ScrollBody` já cresce com
  `flex: 1`; no celular deitado o rodapé rola junto com o resto, como hoje).
- Os testes não medem layout; teste o hook com valores injetados se ele tiver lógica (ex.: escolher a superfície,
  ignorar a fechada).

## Task 7 — Docs

`docs/dev/match/status-aplicar.md` (ordem do formulário e as três larguras, régua da Intensidade com a direção,
lista em linhas, altura das folhas, fim da memória do apelido) e as notas
`docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md` (nova seção "Rodada de ajustes do dono
(2026-12-10)", decisões numeradas a partir de 41, com o porquê de cada uma, incluindo a revogação da R11).
