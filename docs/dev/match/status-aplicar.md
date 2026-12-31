# Aplicar, editar e tirar status (F4, só o mestre)

O mestre aplica, edita e tira efeitos de status na mesa. O jogador acompanha os efeitos descritos em
[Status na mesa](status-na-mesa.md). O contrato é `System_X_System/docs/dev/api/match-status-effects.md`,
especialmente seções 3–5 e 8, a fase 3 e a barra de frio. As telas ficam em `src/features/match/status/form/`
e o modelo em `statusForm.ts`.

## Portas de entrada (todas só `isMaster`)

- **Caixa da peça** (`PieceStatusBox`): lápis (`pen.svg`) em cada linha abre a edição; no fim, um "＋ Aplicar status"
  **do personagem de cima** da casa (os outros da casa entram pelo "Aplicar em"). Passam por `usePieceStackItems`
  (`onEditStatus`/`onApplyStatus`), que fecha a caixa antes de abrir a tela. Mesmo sem efeitos,
  o mestre pode tocar nas barras da peça para abrir a caixa e aplicar o primeiro status.
  Os ajustes de Vida, Stamina e, após a liberação do Nen da Consciência, Aura estão em
  [Status na mesa](status-na-mesa.md).
- **Lista de Personagens:** as etiquetas viram botões (`StatusTag` com `onSelect`) e o fim da faixa ganha "＋ status"
  (`MasterStatusStrip`; o card do mestre sempre tem a faixa, mesmo sem status). `stopPropagation` evita abrir a ficha.
- **Painel de ação:** as etiquetas continuam só leitura.

A página (`GameMasterPage`) guarda um `statusScreen` (`apply` | `edit` | `remove`) e monta `MasterStatusEditor`, que monta
`ApplyStatusSheet`, `EditStatusSheet` ou `RemoveStatusDialog`. O aviso Soltar usa a remoção. O editor lê o efeito **vivo** de `state.statusEffects` a cada render e fecha
se ele sumiu.

## Folha × janela (R1)

Cada tela decide sozinha com `useMatchLayout({ columnWidth: MASTER_COLUMN_WIDTH, queue: true })`: **folha** se
`stacked || landscape` (celular em pé, tablet em pé até 1279 px, celular deitado); **janela** nos demais. O mesmo
campo (`StatusFormFields`) serve às duas telas, com `layout: "stack" | "grid"`.

### Folha
- Quadro comum em `form/sheetFrame.ts` (`sheetFrame`): `fixed` acima da barra de baixo (`RAIL_BAR_HEIGHT`), na altura do
  conteúdo, crescendo até logo abaixo da barra do topo (`TOP_BAR_HEIGHT` + `SHEET_TOP_ROOM`) e só então rolando. A
  barra do topo é controle global da mesa e nenhuma folha a cobre. No celular deitado a folha começa ao lado do trilho
  esquerdo (`RAIL_WIDTH`). Respiro entre blocos: `SHEET_GAP` (14 px), que também entra nos campos do formulário.
- **A lista de status** (Aplicar, 1ª etapa) é um bottom sheet (`StatusBottomSheet`): sobe de baixo com o movimento de
  `motion.ts`, tem alça, e fecha arrastando a alça ou o título para baixo (`dragDismiss.ts`: passou de 25% da altura ou
  soltou num arremesso) ou tocando no véu. **Não tem X.** Só a alça e o título arrastam (`touch-action: none`); a lista
  rola com o dedo. **No celular deitado só a alça arrasta:** o título entra no corpo que rola (`titleScrolls`, passado
  por `ApplyStatusSheet` com `layout.landscape`; um só título no DOM), para a lista ganhar altura. Ao voltar do
  formulário (Voltar) ela aparece no lugar, sem subir de novo (`animateIn`).
- **Aplicar, editar e conferir** usam `StatusLayer` e `FormScrollBody`. Na edição, o título começa ao lado do X.
  O título, os campos, o erro do servidor e os botões
  rolam juntos. Só X e Voltar, quando presente, ficam fixos. Uma linha separa a faixa do X do conteúdo depois de rolar.
  A barra encosta na borda direita com a calha reservada (`scrollbar-gutter`). No Tirar, o diálogo inteiro rola.
- A lista em folha usa `StatusPicker layout="list"`: uma **grade em linhas** (2 colunas, 3 no celular deitado), igual à
  da janela. Cada família é uma célula (`align-items: start`: famílias de alturas diferentes deixam folga embaixo
  da mais curta, o que é aceito). A ordem de `PICKER_GROUPS` não muda.
- **Altura mínima (folha de status × folha da mesa atrás):** toda folha de status (lista, formulário, Confira, Tirar)
  tem pelo menos a altura da superfície da mesa que está atrás, sem véu em cima dela, para o Voltar e o X caírem sobre
  o mapa e não sobre as barras de vida/stamina. Mecânica: o hook `useBackSurfaceTop` (`form/`) lê o topo visível das
  superfícies marcadas com `data-table-surface` (a mesa não sabe de status; o hook só lê o atributo) e põe
  `--status-back-top` na folha; `sheetFrame` tira dela `min-height: min(100% - base - topo de trás, teto)` (o `min()`
  impede o mínimo de passar do `max-height`). Vale o topo **mais alto** entre as marcadas à mostra: `PanelZone` do
  mestre (não o cartão do jogador), `SheetBody` e `SheetCloseX` da ficha, `Circle` e `Medal` do `ActionHead`. Altura 0
  (`display: none`/`contents`) e o que está dentro de `[data-closing]` não contam; o Histórico (gaveta/coluna) também
  não, é lateral. Re-mede ao montar, no `resize` e por `ResizeObserver`. **Celular deitado:** a coluna de trás vai até
  a barra do topo, então a folha fica **sempre na altura máxima** (não pula entre lista, formulário e Confira). O
  rodapé do Tirar desce ao pé (`margin-top: auto`); no Tirar sem morte as escolhas ficam no topo e o
  Cancelar (rodapé de um botão só, na largura toda) desce ao pé. Na janela (colunas laterais, tablet deitado) o hook fica desligado.
  Limites conhecidos: não re-mede quando uma superfície só anda sem mudar de tamanho; uma superfície que nasça com a
  folha aberta só entra no próximo `resize`; o cartão do jogador não é marcado (ele não abre status).

### Janela
- **Aplicar** abre **só com a lista** (`PICKER_WIDTH` + bordas, 542 px). Ao escolher um status a janela alarga até
  1060 px e o painel da direita (título do status, campos, "Aplicar em") entra da esquerda com `opacity`/`transform`, nos
  números de `motion.ts`. A largura troca de uma vez; `StatusLayer` anima um `transform` curto (`growFrom`) para o que já
  estava na tela não saltar; só na 1ª escolha de status (um `useRef` "já cresceu"): voltar do Confira ou de uma recusa
  reaproveita a janela larga e não reanima. Enquanto nada foi escolhido não existe o painel: ele só é montado depois do `pick`.
  `StatusPicker layout="grid"` (3 colunas de famílias).
- **Editar** abre em 500 px, com 18 px entre campos. Só o Congelando no computador usa a grade com rótulo à esquerda e controle à direita.
  Nas janelas de Aplicar, Editar e Confira, os botões ficam no fim do conteúdo rolável. O erro aparece junto deles.
- A **barra de rolagem** marrom (`scopedScrollbar(earth)`) vale para tudo dentro da folha e da janela.

### O X de fechar
Uma regra só, em `src/styles/overhangClose.ts` (`closeAnchor`, `CLOSE_OVERHANG` = 10, `CLOSE_SIZE` = 36) e
`components/molecules/OverhangClose`: o desenho do X vaza **10 px para cima e 10 px para a direita** do canto da
caixa, na mesma medida (o SVG não tem folga transparente). Aqui as posições ficam em `form/closePlacement.ts`:
`WINDOW_CLOSE` (10 px + a borda de 1 px, para fora, em cima e à direita) e `SHEET_CLOSE` (na folha a borda direita é a da
tela: o X só sobe e `out: 0` alinha o desenho com a margem direita do conteúdo). O Voltar sobe o mesmo que o X. O X
é posicionado, então a caixa que o hospeda precisa ser `position: relative` (ou ser a janela). Não escreva `top/right`
do X à mão. A regra geral está em `src/components/CLAUDE.md`.

### Campos e espaço

O apelido fica logo abaixo do título, seguido pelos campos do tipo e por Quem vê. Desvantagem e Penalidade dividem
a linha mesmo no celular de 360 px. Pontos para se recuperar e Teste ficam lado a lado onde couber o rótulo inteiro.
As setas de Teste e das caixas de personagens medem 36 × 27 px a 10 px da direita. Digitar usa a seta de 26 px.

### "Quem vê": a ajuda
O texto de ajuda mora num "?" ao lado do rótulo (`FieldHelp` em `formControls.tsx`, aberto por `Tooltip`: mouse, foco e
toque). O "?" tem 22 px (`HELP_SIZE`; a margem negativa na linha de 18 px é derivada dele). O anel de foco do "?", do
campo numérico e da faixa é verde (`colors.brandAccent`), não o amarelo de antes.
Escolher indica que os marcados com o olho veem os status. No Congelando, o padrão continua Mestre e alvo.
Em Todos e Escolher, o servidor ainda envia os detalhes do frio aos demais leitores. A orientação sobre
ver apenas o nome e a situação depende da [projeção resumida para terceiros](status-na-mesa.md).

### "já aplicado"
Na lista (`StatusPicker`), exceto os quatro tipos que somam, o status que todos os marcados em "Aplicar em" já têm fica apagado, com a etiqueta
"já aplicado", e não pode ser escolhido (`aria-disabled`).
O botão Aplicar bloqueado usa as cores de desativado da casa (`surfaceDisabled` + `textDisabledOnDark`), com o "?" do motivo
centralizado com o texto (padrão do `BlockableButton`).

## O modelo (`statusForm.ts`)

Puro e testado sem React. `StatusFormValues` é o estado do formulário; o picker tem 26 itens (`PICKER_ITEMS`):
Sentido e Debilitado entram uma vez por variante (5 sentidos, 3 aptidões), por isso passam dos 21 kinds menos Morto.

Na aplicação, `application.ts` cruza os alvos com os efeitos vivos e os campos que o mestre tocou.
Na edição, `EditStatusSheet` sobrepõe apenas os campos tocados a `fromEffect(effect)`, atualizado a cada mensagem.
`toEditPayload(effect, values, ownerOf)` compara o resultado com o efeito atual e omite os campos inalterados.
Editar só um apelido deixa o servidor descontar os pontos sem devolvê-los. Se um parâmetro mudar, `toParams` envia
o conjunto completo do tipo. O servidor conserva a reserva e os contadores.

- **Pontos para se recuperar** começa em branco no Atordoado, Atônito e Paralisado. Sem `points` não há recuperação
  automática. O sistema rola Resiliência no Atônito e Tenacidade nos outros dois. Paralisado leva também `domains`.
- **Intensidade** começa em 10 para Sangrando, Queimando e Envenenado. O mínimo é 1 ao aplicar. Salvar com
  intensidade 0 usa a edição para fazer o último desconto de Vida e tirar o status. Tirar diretamente dispensa o desconto.
- **Somar** vale para esses três tipos e para Atordoado, que soma pontos e conta o vazio como zero. Cada alvo tem
  sua prévia. Se só parte dos alvos já tem o efeito, o botão continua Aplicar. Para comparar apelidos e visibilidade,
  quem vai receber um efeito novo entra sem apelido e com o público padrão do tipo. Valores iguais aparecem
  preenchidos. Se diferem, o formulário indica que cada um mantém o seu e o Confira identifica quem recebe
  os valores padrão. O comando só inclui os campos tocados, inclusive `alias: ""` para limpar. Uma soma sem
  alteração fecha localmente.
- **Lento** usa `disadvantage` de 1 a 10. Sentido prejudicado e Debilitado aceitam 0 a 10, desde que haja alguma
  penalidade quando a desvantagem for zero. Sentido anulado omite os dois, inclusive zeros. Tato sempre leva `faces`.
  O campo Como sai começa no fim da causa e também aceita tratamento ou testes. Só Com testes envia `recoveryTest`
  (Tenacidade de início) e os pontos preenchidos. Teste abre o `SkillPicker` na folha ou em janela de 800 px.
  Na folha, Voltar cancela a escolha e o X fecha tudo. Na janela, o X fecha só o seletor. A escolha volta ao campo
  com o foco e a rolagem preservados. O Tato oferece Toque, Equilíbrio e Preempção.
- **Lesionado** envia `injuries` e `injuryLevels` de cada parte marcada. Machucado permite escolher de 1 a 10.
  Inutilizado vale pelo menos 3, mas preserva o nível guardado, inclusive um 5.
- **Inconsciente** traz Caído de início. Desmarcar envia `bringAlong.prone` falso no comando de aplicação.
- **Preso por alguém** exige um personagem fora da lista de alvos. A edição mostra a sugestão de soltar enquanto
  quem segura for o mesmo. **Preso por algo** pode ficar sem CD, ter CD numérica (0–999, começa em 25) ou usar dados.
  `skills/DifficultyDice.tsx` oferece oito lugares e exibe até dez dados vindos do servidor. Tocar num dado na mesa
  o tira. Qualquer mudança nos dados apaga a rolagem anterior. Mesa vazia deixa a CD para depois. O servidor rola uma
  vez para o lote se receber `difficulty.dice`. Rolar na tela permite ajustar o número e envia só `difficulty.value`,
  assim como manter uma CD já rolada na edição. Quem vê a CD começa em Todos, depois do teste (`afterRoll`).
- **Congelando** está em Sobrevivência. No frio, escolhe-se intensidade de 1 a 5 ou o intervalo Nen em segundos.
  Aquecer pede uma barra positiva e envia apenas o modo de aquecimento como ritmo. O ponto de partida (barra e efeitos
  anteriores) só entra na aplicação. A caixa recolhida e o Confira resumem a barra e os efeitos escolhidos por nome.
  Na edição, Como está agora reflete o valor salvo, com tempo calculado a partir
  do último estado recebido. A tabela do frio é uma janela de consulta. Ver [Status na mesa](status-na-mesa.md).
- **Quem vê (R4, o "padrão"):** a opção igual ao padrão do kind (§3: kind público → "Todos"; escondido → "Mestre e
  alvo") leva o selo "padrão" e, escolhida, manda `{"mode":"default"}`. As exceções cruzam: "Mestre e alvo" manda
  `default` num kind escondido e `owner` num público; "Todos" manda `default` num público e `public` num escondido.
  Na edição: `default` marca a opção padrão; `public` → Todos; `owner` → Mestre e alvo; `players` vazio/ausente →
  Só o mestre; `players` com ids → Escolher.
- **Escolher (R6):** o olho é por **personagem de jogador**, mas o fio leva **ids de usuário** dos donos marcados, sem
  repetição (dois personagens do mesmo jogador = um id). NPC leva o selo NPC no lugar do olho. Quem recebe já vem com o
  olho marcado. "Escolher" que só dá NPC (zero ids) é bloqueado. Na edição (R5) só a coluna "Vê" aparece, e
  `seerPlayerIds` do servidor é convertido para personagens pelo `ownerOf` ao abrir.
- **Controlado (R7):** "Quem controla" é opcional, escolha única (tocar de novo desmarca), pode ser o próprio alvo;
  sem marcação, sem `controllerId`.
- **"Digitar" do apelido:** sem mouse, o campo começa fechado atrás de "Digitar" em toda tela nova, salvo quando já há
  apelido (editar um status com apelido); com mouse fica sempre aberto. A antiga memória (R11,
  `localStorage["statusAliasTyping"]`) saiu a pedido do dono; o `AliasField` apaga a chave de quem já a tinha.
- **Faixa do apelido:** rótulo, botão, campo e pílulas ficam numa faixa `surfaceRecessed` (brown950, o passo abaixo do
  brown900 da folha) com 8 px de raio. Aberto, o botão vira **"Fechar ⌃"** (`aria-expanded`, `aria-controls`) e
  recolhe o campo sem apagar o apelido; abrir foca o campo, fechar devolve o foco ao botão. Recolhido com um apelido
  que não é pílula, o texto aparece numa linha da faixa (uma linha, reticências), para o mestre ver o que vai no fio.
  O texto do campo e o da linha recolhida têm **17 px**, o tamanho do título do status (`STATUS_TITLE_FONT_SIZE`,
  exportado de `StatusSheetHeader`): o apelido é o nome que aparece no lugar do título, e abaixo de 16 px o iPhone dá
  zoom ao focar o campo. A escala do `FormInput` (24 px no tablet) não vale aqui. O ritmo vem só da grade: um `row-gap`
  de 8 px entre rótulo, campo/linha recolhida e pílulas (o rótulo e o campo não têm margem própria), `padding` igual em
  cima e embaixo (8 px), `line-height` 1,35 para as descendentes (o "g") não encostarem na borda da faixa; a linha
  recolhida corta só na horizontal.
- **Linha de personagem (`CharacterRowCard`):** sobre a capa, a sombra é o `cardScrim` deitado e curto
  (`gradients.cardScrimSide`: `overlayDark` na borda, `overlaySoft` em 165 px, transparente em 225 px). O texto começa
  em ~61 px e, com os nicks e classes da seed, termina em até 127 px. Nome e classe têm o `text-shadow` do
  `NavigationCard`. Sem capa, sem sombra.
- **Caixas "Recebe" e "Vê":** no hover (só `any-hover`), a própria caixa cresce 15% e acende o halo dourado
  (`selfIconFx` de `iconButtonFx.ts`, o mesmo halo dos ícones do site); o "?" (`FieldHelp`) sobe 3 px para centrar no
  meio das maiúsculas do rótulo (medido no navegador).

## Correlação com o servidor (R8, `useStatusCommand`)

Se o socket estiver fechado, o envio de Aplicar, Salvar ou Tirar devolve `false`. O formulário conserva o
rascunho e o mestre pode tentar de novo. O editor só registra o pedido de remoção quando o envio sai,
para que o desaparecimento do efeito por outra causa não abra Revelar.

Depois do envio, o comando fica pendente até uma recusa ou uma atualização compatível. O servidor envia uma lista por personagem
e a aplicação em lote é atômica. Por isso basta um alvo com o resultado esperado. `useStatusCommand` guarda a lista
anterior, o erro anterior e a condição de sucesso.

- **Sucesso** depende da identidade do efeito e dos campos enviados. A aplicação verifica o efeito novo ou o
  incremento sobre o valor anterior. A edição verifica os campos alterados. Tirar e editar a intensidade para zero
  esperam a saída do id. Uma cobrança alheia atualiza a referência e mantém o pedido pendente.
- **Recusa** = `state.lastError` novo (outra referência) cujo `sentType` é o do comando: a tela fica aberta e mostra o
  `errorBox` com a `message` do servidor. Decide-se só por `code`/`characterIds`/`sentType`, nunca pela prosa.
- `status_effect_exists` com `characterIds` marca esses personagens como "já aplicado", tira-os de "Recebe", volta ao formulário
  e **não aplica em ninguém** (nada é reenviado).
- **Banner da mesa:** `GameMasterPage` esconde do `MatchErrorBanner` as recusas de apply/edit/remove **só enquanto a
  tela delas está aberta** (a recusa aparece no `errorBox`). Fechou a tela, o banner volta ao normal.
  `restore_refused` **sempre** aparece no banner.

## "Ações perdidas" no Tirar (R9)

Tirar um efeito pode ter derrubado ações da fila (`cancelledActionIds`) ou trocado reações (`swappedReactionIds`). O
reducer guarda a última descrição conhecida:

- `state.cancelledActions: Record<actionId, QueuedAction>`: a ação como a fila a tinha no `action_cancelled`
  (descrita por `describeHistoryAction`). Só existe se a ação estava em `state.queue` (ou seja, só no mestre).
- `state.knownReactions: Record<reactionId, PendingReaction>`: a última descrição de toda reação vista em
  `resolution_updated` e `match_full_state.resolution`.
- Ambos zeram no `turn_closed` e perdem a entrada no `action_restored`/`reaction_restored`. Sem entrada, a linha diz
  "Uma ação da fila" / "Uma reação".

`RemoveStatusDialog` mostra duas saídas ("Tirar e devolver as ações" / "Tirar sem devolver as ações") quando
`cancelledActionIds` **ou** `swappedReactionIds` não está vazio, ou o kind é Morto (dialog próprio, com o intervalo de
vida em `hpRange`, vindo do resumo da ficha que o mestre já tem). Se `cold.step > 0`, a confirmação de Congelando
explica que o que veio do frio sai junto e Caído permanece. Havendo ações perdidas, essa frase acompanha as opções
de devolução. Nos demais casos a remoção é direta (`needsRemoveDialog`).

Com uma só ação ou reação perdida o texto vai para o singular (`many = lost.length > 1`): "perdeu esta ação:", "Tirar e
devolver a ação", "Ela volta para a fila, no mesmo lugar." e "Tirar sem devolver a ação"; com 2 ou mais, o plural de
antes.

As ações perdidas aparecem como **lista de texto** (`<ul role="list">`), uma linha por ação ou reação, não como botões.
A pergunta "devolver as ações?" só existe quando o status foi aplicado e tirado **no mesmo turno aberto**: é o servidor
quem decide, mandando os ids só nesse caso (fora de turno o cancelamento é definitivo e não há o que devolver). O front
não compara turnos; só reage à presença de `cancelledActionIds`/`swappedReactionIds`.

## `action_restored` / `reaction_restored` (reducer)

Mensagens novas do servidor entram em `COMBAT_TYPES` (`useMatchWs.ts`), senão nunca chegam ao reducer. `useMatchCombat`
carimba o `declaredSource` nas duas.

- **`action_restored`, mestre** (`declaredSource: "queue"`): reinsere a ação em `state.queue` diante de
  `beforeActionId` (ou no fim; id já presente = atualiza no lugar), com `bars: []` até o `action_queued` seguinte
  redescrevê-la. Daí vêm o **item da fila e o fantasma no mapa**, ambos desenhados de `state.queue`. A linha "declarada"
  do NPC no Histórico **não volta**.
- **`action_restored`, dono:** recria a `DeclaredAction` `queued` (move/attack/interact lidos da `Declaration`).
- **`reaction_restored`:** decide só por `declaredSource`. Mestre (`"queue"`): apenas tira a reação de
  `knownReactions` (a fonte dele é o `resolution_updated` seguinte) e nunca toca `ownReactions`. Dono: reinsere em
  `ownReactions` como `attached` (sem duplicar). `replacedReactionId` é opcional e **não** identifica o papel; por isso o
  `declaredSource` é carimbado em `useMatchCombat`, e o mestre nunca ganha uma reação "própria".
- `restore_refused` e `characterIds` passam por `WS_ERROR`/`lastError` como qualquer erro.

## Avisos de status na fila do mestre (`statusNotes.ts`)

Cada linha do `QueuePanel` mostra, entre os detalhes e o "Ajustada:", os avisos calculados dos status **atuais** do ator
(`useQueueStatuses`): Lesionado inutilizado ("Usa o ataque, que está inutilizado.") e Compelido ("Compelido a:
{conduta}" + " · irresistível"). A fila só re-renderiza quando muda um status de quem tem ação nela. Sem a lista do
mestre, cai nos `statusNotes` do fio.

## Campos numéricos (`NumberStepper`)

Um controle só para os números do formulário e "Vida ao voltar": `−` valor `＋`.
- **Computador** (`useFinePointer`: `(hover: hover) and (pointer: fine)`): o número é um campo de digitar (`inputMode="numeric"`, só dígitos; `-` só com mínimo negativo). Aplica ao digitar, respeitando `min`/`max`: abaixo do mínimo o texto fica como digitado até sair do campo (pode ser o começo de "15"); acima do teto mostra o teto na hora. Vazio = "não definida" quando `allowUndefined`, senão volta ao último válido ao sair.
- **Toque**: o número é uma faixa (`role="spinbutton"`, sem teclado virtual) que se arrasta na horizontal, relativa ao ponto onde o dedo começou: devagar 1 unidade a cada 8 px, rápido até 5 por 8 px (constantes e curva em `numberStepperMath.ts`). É uma régua, então ela anda com o dedo: **arrastar para a esquerda aumenta, para a direita diminui** (setas do teclado seguem o padrão de `spinbutton`: direita/cima aumentam). A faixa é uma **roda deitada** de números (`wheelLayout`, pura, em `numberStepperMath.ts`): até 7 rótulos de cada lado do centro, limitados à régua, cada um em `x = c + R·sin(a)`, escala `(cos a, 0,78 + 0,22·cos a)`, opacidade `0,12 + 0,88·cos³a`, `R = 0,92·c` (`c` = metade da largura, medida com `ResizeObserver`). O passo entre vizinhos abre com os dígitos do valor do centro e fecha na faixa estreita (< 120 px). O número do centro é verde (`actionCurrent`), inclusive o "—" de não definida; setinha verde no topo e tracinho verde embaixo marcam o centro; a borda fica verde enquanto o dedo arrasta. **Ao soltar, vale o número do centro:** a posição da régua é contínua e o valor entregue é `round(p)`, o mesmo número verde que o mestre vê (antes era o inteiro truncado, e a roda corria para o vizinho ao soltar). **Tremor da saída do dedo:** o arrasto guarda ~120 ms de amostras (`SAMPLE_KEEP_MS`); ao soltar, `liftPosition` olha os últimos 60 ms (`LIFT_WINDOW_MS`, início interpolado entre amostras). Se o dedo andou menos de 12 px (`LIFT_TREMOR_PX` = 1,5 × `PX_PER_UNIT`) **e** a régua andou mais do que o dedo andaria no ganho 1 (o ganho de velocidade agiu num movimento curto), o tremor é desfeito e vale a posição de antes da janela; um arrasto lento ainda andando ao soltar fica como está (no ganho 1 a roda mostra exatamente o que o dedo fez). `pointercancel` mantém o valor. Fora do arrasto, quando o valor muda (botão, teclado, tremor desfeito), a roda desliza até ele (rAF, 28% do que falta por quadro); com `prefers-reduced-motion`, ou sem largura medida, pula direto. Só transform e opacidade por quadro. O valor entregue ao pai é comparado ao último entregue no arrasto, não à prop (que pode estar velha entre dois `pointermove`). Sem inércia; `touch-action: pan-y` deixa a folha rolar na vertical. Com `allowUndefined`, passar do mínimo (arrastando para a direita) chega a "não definida" (o degrau abaixo do mínimo).
- Os botões `−`/`＋` ficam nos dois modos (ajuste fino); setas do teclado mudam a faixa focada. **Largura em degraus** por container query na caixa (`container-type: inline-size`, sem JS): 42 px abaixo de 200 px de caixa (a faixa estreita do tablet em pé e do celular deitado não mudou), 60 px de 200 a 399 px (computador, 235 px), 68 px de 400 px em diante; as consultas usam 198/398 px porque medem a caixa sem a borda de 1 px. Caixa de 40 px nos dois modos: botões neutros (`surfaceInputHover`; hover `surfaceInput`, apertado `surfaceRecessed`; desativado `surfaceDisabled` com `textDisabledOnDark`, sem opacity), miolo no fundo rebaixado (`surfaceRecessed` com sombra interna `shadowStrong`) e número verde também no campo de digitar.
- Começa de "não definida" (quando `allowUndefined`) e vira o primeiro valor válido ao mexer; acima do máximo encosta no máximo, e um negativo abaixo do mínimo
  encosta no mínimo já ao digitar (o campo mostra o mínimo na hora; mínimo positivo segue como rascunho, pode ser o começo de
  "15").

## Limites conhecidos

- **"Cancelada por …" e a ponte ao vivo:** o back grava a causa no evento `actionCancelled` do histórico
  (`GET /history`): `byStatus` (status ou morte tirou a ação) e `blockedBy` (os tipos; todos para o mestre, só os que o
  dono via no instante; omitido quando vazio). **O REST manda:** `historyRows` copia os dois campos do evento, e
  `historyLines` monta o texto: com tipos, "Cancelada por atordoamento e paralisia: …" (`blockedByNoun` em
  `statusCatalog.ts`, unidos por `joinPt`; chave fora da tabela cai no nome do status em minúsculas); só `byStatus`
  (o dono não vê o status), "Cancelada por um status: …"; sem causa, "Cancelada: …" (ou "Ação de {nome} cancelada" sem a ação; o histórico não sabe quem cancelou). Linhas gravadas antes da
  migração não têm causa e saem como cancelamento comum. A causa é a do instante: um status revelado depois não muda o
  que o dono lê. Cancelamentos em cascata sem status (movimento empilhado, `attach_reaction`) nunca trazem causa.
  A linha REST de um turno aberto só nasce no `turn_closed`, então há uma **ponte ao vivo**: o reducer guarda
  `{ byStatus, kinds }` do `action_cancelled` em `cancelCauses[actionId]` (mesmo se a ação já não está na fila) e
  `historyRows` a usa só enquanto o evento REST não traz causa. O último cancelamento vale: `action_restored` apaga a
  entrada do id, e um `action_cancelled` sem `byStatus` (o `cancel_action` de quem declarou) apaga a que houver.
  Sobrevive ao `turn_closed` e some ao recarregar a página (aí o REST já traz a causa).
- **Cancelamento fora de turno não recarrega o histórico sozinho:** o histórico rebusca em `turn_closed`,
  `scene_changed`, `round_mode_changed`, `round_closed`, nas master actions e em algumas mudanças do relógio, mas não no
  `action_cancelled`. A linha aparece na próxima recarga, já com a causa gravada.
- **Sem `hpRange`, no toque não dá para voltar a "vazio" arrastando** ("Vida ao voltar"): sem mínimo a régua nunca
  devolve "não definida". Cancelar e reabrir devolve o vazio; no computador, apagar o campo resolve.
- **A folha da lista não fecha com Esc nem gere foco** (as outras folhas também não); fecha pela alça, pelo véu ou
  tocando fora.
- **Sem "Ligado a"/`actionId`:** o mockup tem, a F4 não. Os payloads não levam `actionId`.
- **Revelar é da F5** e já existe (`status-destaque.md`): o "Revelar?" depois de tirar o Escondido sai do
  `MasterStatusEditor` (`onRemoved`) e abre o `RevealDialog`; a tela de tirar da F4 não mudou.
- **Ações perdidas sem descrição depois de recarregar:** `cancelledActions`/`knownReactions` vivem só na sessão; a
  reconexão mostra "Uma ação da fila" / "Uma reação".
- **Sem timeout no pendente:** se nada chega, a tela fica em "Aplicando…". O fio não tem id de comando.
  Uma mudança concorrente idêntica ao resultado esperado é indistinguível do sucesso.
- **Pendente editável:** o formulário continua editável enquanto o comando está pendente.
- **Cópia inventada:** a linha de reação do Tirar ("Reação: {rótulo} ({ator})") e as frases dos avisos da fila (R10) não
  vêm do PD.
- Enter no campo do apelido não aplica.
- **Borda:** `playerIds` sem personagem na partida deixa `seers` vazio na edição e o jogador é descartado ao salvar.
- Comprimento de apelido/conduta é medido por `.length` (UTF-16), o servidor mede runas.
