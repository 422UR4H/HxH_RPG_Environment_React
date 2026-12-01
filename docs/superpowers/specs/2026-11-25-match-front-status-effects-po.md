# Mesa e efeitos de status no front — design de produto (PO)

> Escrito pela sessão de PO em 2026-11-25, a partir do retorno da sessão de Product Design. É o
> documento que quem **planeja e implementa** o front lê. Cobre todas as fases do front; a **fase 1
> está detalhada** para ser despachada já; as outras têm escopo e dependências, e ganham detalhe
> antes de cada uma ser despachada.
> Marcação: **[dono]**, **[PD]** (líder de product design), **[Claude-PD]** (proposta da sessão de PD
> sem objeção), **[PO]** (decisão desta sessão, a revisar pelo dono).

## 1. Leitura obrigatória (nesta ordem)

1. **`2026-11-22-status-effects-front-prompt-po.md`** (mesma pasta) — **inteiro**. As seções "Regras
   de desenho que o dono e o líder de PD já corrigiram", "Textos (cópia aprovada)" e "Mockups não são
   especificação de espaçamento" **fazem parte deste documento, sem resumo nem corte**: cada item
   custou uma rodada de correção e não pode voltar. Em conflito entre aquele arquivo e o que vem
   abaixo, vale o que vem abaixo **só** onde este documento disser explicitamente que decide.
2. `2026-11-25-status-effects-front-design.md` — o índice do PD (uma linha por decisão e a tela final
   de cada lugar).
3. `2026-11-21-status-effects-front-design-notes.md` — histórico por rodada, com quem decidiu.
4. Mockups finais em `2026-11-21-status-effects-front-mockups/` (duplo clique): `peca-pilha.html`,
   `peca-faixa-e-caixa.html`, `painel-acao-jogador.html`, `mestre-v7.html` (menos a etapa "Aba
   Status"), `personagens-v3.html`, `destaque-v5.html`, `partida-v6.html`. Os demais são histórico.
5. Design System do projeto (artefato `https://claude.ai/artifact/TxCRCJxNB6qX13WKxAjZRV`,
   `project/README.md`; link em `src/styles/CLAUDE.md`) e os CLAUDE.md do front (`CLAUDE.md`,
   `src/components/CLAUDE.md`, `src/styles/CLAUDE.md`, `src/pages/CLAUDE.md`).
6. Do back (`System_X_System/`): o spec de produto dos status,
   `docs/superpowers/specs/2026-11-15-status-effects-design.pt-br.md` — §11 (onde aparece) e §16
   (decisões da implementação, que valem sobre o resto) —, e os contratos
   `docs/dev/api/match-status-effects.md`, `match-history.md`, `match-combat-ws.md`. **O contrato é
   a fonte da verdade do fio:** o front não contorna lacuna; lista e para.

## 2. Por que

Os efeitos de status já existem no back (fases 1 e 2), mas nada aparece na tela. E a mesa, do jeito
que está, não comporta o que vem: o mestre acumula botões e informação, e o jogador precisa de uma
tela limpa. Por isso o front começa por **rearrumar a mesa por papel e por tamanho de tela** (fase 1)
e só depois põe os status nela. O jogador e o mestre têm necessidades opostas [dono]: o jogador, tela
limpa; o mestre, informação presa à tela — e, no futuro, telas maiores.

## 3. As fases do front

| Fase | Entrega | Depende de |
|---|---|---|
| **F1** | **Layout da mesa** (refactor, sem status): colunas por papel e tamanho de tela, footer do mestre novo, aba "Partida", ficha como folha no celular | merge dos PRs da fase 2 (back #116, front #114) |
| F2 | Painel de ação novo: formato do jogador, navegação com o botão redondo "Enviar ação", alvo/actor no círculo, barras da ficha | F1 |
| F3 | Status para ler: faixa e caixa na peça, etiquetas no painel de ação e na lista de personagens, ícones e cores por família | F1 (F2 para o painel); pergunta 1 da §6 |
| F4 | Mestre aplicando, editando e tirando: folha/janela, "Aplicar em", "Quem vê", "Confira", "Tirar e devolver" | F3; back corrige L3, L5, L7 |
| F5 | Destaque no jogador (avisos, luz na borda, cadeado, bloqueio parcial) e status no histórico | F3; back corrige L2, L4, L8 |

As barras de vida e stamina **de outros personagens** (e "revelar barras") esperam a fase 5 do
back (visibilidade por jogador, lacuna L1). Até lá, cada um vê as próprias barras e o mestre vê
todas. As lacunas L2–L8 viram um PR pequeno do back antes da F4.

## 4. Fase 1 — Layout da mesa

### 4.1 Objetivo e limites

Rearrumar a mesa **sem mudar o que cada tela faz**: as mesmas funções, em lugares novos. **Nada de
status nesta fase.** O ponto de partida é `src/components/templates/MatchStageTemplate.tsx` (as
cinco zonas: `topbar`, `rail`, `stage`, `panel`, `aside`), `RailNav` (o rail que deita e vira
rodapé abaixo de `railUp`), `AsideTabs` (Histórico/Personagens), `QueuePanel`, `MatchSheetPanel` e
`src/styles/breakpoints.ts` (`tabletUp` 768, `railUp` 1024, `asideUp` 1280). Siga o padrão do
template: **onde cada zona aparece é CSS do template**; a página decide o que vai dentro.

Fica **fora** da F1: o painel de ação novo e o botão redondo "Enviar ação" (F2); tudo de status
(F3–F5); "revelar barras" e as configurações da mesa (dependem do back); a ficha no computador
(abre como hoje; o dono refina com o líder de PD); qualquer mudança no formato da tela do mestre
além do descrito aqui (o dono revê com o designer humano). Os **itens da fila ficam como hoje**
(`QueuePanel`): os "cards" de ação dos mockups não existem e não foram pedidos.

### 4.2 O que vale em todo tamanho

- **O header não muda**, em nenhum tamanho de tela [dono].
- **A fila mantém o espaçamento de hoje** — margem do seletor de Regime (Livre/Disputado) e dos
  itens. Nos mockups de computador e widescreen ela aparece sem essa margem: **erro do mockup, não
  copiar** [dono].
- **Fila num tom mais escuro onde divide a tela com outras seções** (computador padrão, tablet,
  widescreen): `surfaceSidebar` com véu `alpha(neutral1000, 0.3)` — sem cor nova. No celular, como
  está [dono].
- **Regime continua na Fila** [dono].
- Mudar só o que este documento pede; texto, ícone ou espaçamento mexido sem pedido conta como
  regressão (regras do prompt do PD).

### 4.3 Por tamanho de tela

**Celular em pé** (abaixo de `tabletUp`):
- **Jogador:** como hoje, exceto a ficha (abaixo).
- **Mestre:** o painel de baixo **não é folha** — **mapa e painel meio a meio, fixo**, sempre
  visível, em todas as abas; o painel conta com a navegação; o conteúdo rola por dentro; **sem X**
  [dono]. Footer do mestre: **Fila · Ficha · Agir · Personagens · Partida** [dono, `partida-v6`; vale
  sobre a lista de 4 itens da seção "Layout da mesa" do prompt do PD, que é anterior]. Nesta fase o
  "Agir" é um item comum; o recorte em "U" e o botão redondo chegam na F2.
- **Ficha (mestre e jogador) = folha:** abre no formato de folha do jogador, cobrindo boa parte do
  mapa, sem nada por cima do conteúdo da ficha de hoje, com o X que vaza um pouco à direita; fecha no
  X, **tocando fora dela** ou **tocando de novo em "Ficha"** [dono].

**Celular deitado** [dono]: deitado sobra pouca altura, e header + footer comem a tela.
- A **fila fica à esquerda, como no computador**, e o **footer vira a coluna de navegação à
  esquerda** (como a do computador). **O header continua.**
- **Como reconhecer "celular deitado": decisão do tech lead** [dono, 2026-11-25]. Ponto de
  partida do PO: pela altura — `(orientation: landscape) and (max-height: 540px)` —, porque um celular
  deitado passa de 768 px de largura e cairia no tablet. Conferir no aparelho e registrar a escolha
  no PR.

**Tablet (em pé e deitado) e computador padrão** (de `tabletUp` até o widescreen):
- **A fila fica sempre à mostra, à esquerda** [dono].
- **Mestre:** coluna da esquerda em **duas metades fixas — a interface escolhida em cima (Agir por
  padrão, ou Partida) e a fila embaixo**, cada uma rolando por dentro. Navegação da coluna: **Agir ·
  Ficha · Partida**. **Personagens** fica na coluna da direita, com o Histórico (`AsideTabs`), como
  hoje [dono].
- **Jogador: não muda** [dono].

**Widescreen e ultrawide — a partir de 1600 px** [ponto sugerido pelo PD; decisão do PO]:
- **Mestre:** **duas seções fixas à esquerda**: a **fila** (≈ 240 px, sempre) e, ao lado, **uma
  seção que Agir, Ficha e Partida dividem** (≈ 320 px, Agir por padrão); histórico à direita
  (≈ 260 px); **nada flutua sobre o mapa**. Referência: em 1920 px o mapa fica com ~1028 px; hoje,
  em 1400 px, o mapa tem 668 px (esquerda 412, histórico 320).
- Registrar o ponto como um breakpoint com nome em `breakpoints.ts` (a regra do arquivo: nome, não
  número).

### 4.4 A aba "Partida" do mestre (nesta fase)

- **Nova cena**: um botão que abre o fluxo de hoje (sem caixa de texto na aba).
- **Encerrar partida**: sai de onde está hoje e vem para cá.
- **Revelar barras** e **configurações da mesa**: ainda não funcionam (os dados e os comandos não
  existem no back). **Aparecem na aba com a etiqueta "(em breve)"**, desabilitadas [dono,
  2026-11-25] — o mesmo selo que o painel de regras da ficha já usa para regra ainda não disponível.
  Revelar barras: "das barras de todos os personagens de jogador, para todos" e, separado, "de todos
  os NPCs" (spec do back §16.3, item 25).

### 4.5 "Personagens" no footer do mestre (nesta fase)

Abre a **lista de personagens de hoje** (`MatchCharactersSidebar`), sem mudança no card. A faixa de
status presa embaixo de cada card e o "＋ status" chegam na F3/F4. Não existe aba "Status" separada
[dono].

### 4.6 Como provar

- Não há teste para a camada Pixi do mapa: **o navegador é a única evidência** do tamanho do mapa e
  das colunas (CLAUDE.md da raiz, "Entrega").
- Mesa: `go run ./cmd/devseed` em `System_X_System/` (ver `docs/dev/seed.md`), com **mestre e
  jogador**. Nunca derrubar a aba já logada do dono: usar as contas do seed.
- Larguras a conferir, nos dois papéis: **390 × 844** (celular em pé), **844 × 390** (celular
  deitado), **768 × 1024** (tablet em pé), **1024 × 768** (tablet deitado), **1400 × 900**
  (computador), **1920 × 1080** (widescreen). Prints de cada uma no PR.
- Conferir que nada regrediu: a fila e o Regime com o espaçamento de hoje, os itens da fila iguais,
  o header igual, o jogador igual (exceto a ficha no celular), os avisos do palco (`StageNotices`) e
  o relógio do mestre por cima do mapa como hoje (as camadas do template estão comentadas nele).

### 4.7 Dependências para despachar a F1

1. **Merge dos PRs da fase 2** (back #116, front #114): eles mexem no cálculo do mestre, que a F1
   muda de lugar. Começar a F1 depois do merge evita conflito.
2. **Merge do PR #115 do front** (os documentos do PD e este), para quem implementa ler da `main`.
3. **Nada do back.**
4. ~~A pergunta 0 da §6~~ — respondida.

## 5. Fases 2 a 5 — escopo

O que cada uma entrega está no prompt do PD, "Decisões por lugar", e no índice do PD. Antes de
despachar cada uma, a sessão de PO escreve aqui a seção detalhada dela, com as respostas da §6.

- **F2 — painel de ação:** **detalhada na §8**.
- **F3 — status para ler:** itens 1 e 4 (peça e lista), as cores por família e a regra dos
  Debilitados na cor da aptidão.
- **F4 — mestre aplica:** item 3 (`mestre-v7.html`), com "Amarrado" no lugar de "Enredado" e a
  Intensidade decidida (§6).
- **F5 — destaque e histórico:** item 5 (`destaque-v5.html`) e os eventos de status no histórico,
  com a pergunta "revelar?" ao tirar o Escondido.

## 6. Perguntas em aberto (com o dono)

0. ~~O que muda para o jogador no layout?~~ — **decidido** [dono, 2026-11-25]: a fila sempre à
   mostra é **só do mestre**. Na F1 o jogador só ganha a ficha como folha no celular e, no celular
   deitado, a navegação à esquerda.
1. O jogador vê os **números** dos status de outro personagem (ex.: "Queimando 1")? (F3)
2. ~~Vários alvos no painel de ação~~ — **decidido** [dono, 2026-11-29]: avatares dos alvos em fila
   no topo, o escolhido no círculo, os outros menores; tocar troca (§8.3).
3. ~~Intensidade "não definida"~~ — **decidido** [dono, 2026-11-25]: Paralisado, Atônito e
   Atordoado sem intensidade **não se recuperam sozinhos** (seguem bloqueando; duram até o mestre
   definir ou tirar); os de vida começam em **1 por round**. **Lento e o modelo de "dois valores
   por status"** (um para o teste de sair do status, outro para a intensidade) **seguem em aberto**
   na sessão de PO; a F4 espera essa resposta para os campos do Lento.
4. Sem `actionId`, o histórico não diz a qual ação o status pertence — isso faz falta? (F5)
5. O dono quer conversar: **Congelando** seguindo a lógica do Asfixiando, com uma barra própria que
   aplica outros status (Lento, Corpo debilitado…). (regra; back)

## 7. Decisões do PO neste documento (para o dono revisar)

- Corte em cinco fases, com a F1 só de layout.
- Widescreen a partir de **1600 px**.
- "Celular deitado" reconhecido pela altura (`max-height: 540px` deitado).
- ~~Aba "Partida" só com o que funciona~~ — o dono preferiu mostrar o resto com "(em breve)".
- Footer do mestre no celular com cinco itens, pela `partida-v6` (a mais nova).
- ~~Leitura da pergunta 0~~ — confirmada pelo dono.

## 8. Fase 2 — Painel de ação

> Detalhada em 2026-11-29. Fontes: o prompt do PD, "Decisões por lugar", item 2 (vale inteiro, com
> as "Regras de desenho" do mesmo arquivo), e as notas do PD (`2026-11-21-…-design-notes.md`,
> seção do painel de ação). **O layout da F1 vale sobre a §4 deste documento:** a fonte é
> `docs/dev/match/layout-da-mesa.md` (em pé até 1279 px = empilhado, para mestre e jogador; colunas
> só deitado e a partir de 1280 px, e no celular deitado).

### 8.1 Objetivo e limites

Trocar o painel de ação pelo novo: o círculo com quem está em foco, as barras da ficha, o cartão do
jogador e o botão "Enviar ação". **As mesmas ações de hoje**, nos lugares novos.

Fica **fora** da F2: as etiquetas de status (no alvo e em si mesmo) — **F3**; o aviso de bloqueio,
o cadeado e o bloqueio parcial — **F5** (até lá, o bloqueio funciona como hoje); barras de outros
personagens para o jogador (esperam a visibilidade por jogador no back, L1); qualquer mudança no
formato da tela do mestre além do miolo [dono]. **Não deixar espaço vazio** reservado para os status
da F3: espaço vazio que parece faltar algo é pior que o espaço surgir depois.

### 8.2 Para quem vale o quê

- **O miolo vale para todos** (mestre e jogador, em todo tamanho): o círculo, as barras, o conteúdo
  de dentro (§8.4) [dono, 2026-11-21].
- **O formato de cartão é só do jogador no layout empilhado** (em pé até 1279 px): cartão
  arredondado, afastado das laterais, vindo de trás e de baixo da navegação [dono, 2026-11-21].
- **O cartão fica por cima do mapa**, que não muda de tamanho nem se mexe ao abrir e fechar [dono,
  2026-11-29].
- **Com colunas** (qualquer tela deitada e a partir de 1280 px, a regra da F1), o mesmo conteúdo vai no
  painel lateral, sem cartão [Claude-PD]. O cartão nunca "fecha" ali.
- **Mestre:** o formato não muda. O "Agir" **não** vira o botão redondo: o mestre envia de dentro do
  painel, como hoje, e ganha só o miolo novo [dono, 2026-11-29].
- **Mestre, "agindo"** [dono, 2026-11-29]: tocar numa peça mostra as informações dela no painel.
  **NPC** entra com a etiqueta **"agindo"** ligada; o mestre pode **desligá-la** para só olhar. Com
  "agindo" ligado, a peça seguinte entra como alvo; desligado, a peça seguinte é que entra no
  círculo (e, se for NPC, "agindo"). **Personagem de jogador** entra com "agindo" desligado.
  *Outra fase* [dono, 2026-11-30]: o mestre habilita "agir por" cada personagem de jogador nas
  Configurações da mesa (aba Partida), por partida; o jogador vê a ação; só o mestre cancela a que ele
  enviou; o registro de que foi o mestre fica gravado. Hoje o servidor recusa. Prompt:
  `2026-11-30-master-acts-for-player-prompt.md`.
- **Mestre, círculo e barras no topo do painel**, como no jogador; a caixa "Agindo como" **sai de vez**
  (as pílulas "Agir por" bastam; o jogador com dois ou mais personagens ganha as mesmas pílulas)
  [dono, 2026-11-30].

### 8.3 O círculo e as barras

- **Sem alvo** (só movendo, ou nada escolhido), o círculo é o **próprio personagem que age**. Ao
  tocar num alvo, o círculo vira o alvo [dono]. A vida mostrada é a de quem está no círculo (hoje é
  sempre a de quem age, `OwnBars`) [dono].
- Ícone = a peça (moldura de gungi + avatar), **sem o emblema vermelho**, quase todo acima do cartão,
  dividindo a linha do **nick (esquerda)** e da etiqueta **"você"/"alvo" (direita)** [dono].
- **Barras = as da ficha** (`HpBar`/`SpBar`), passando **por trás** do ícone: vida à esquerda
  **espelhada** (cheia encostada no ícone, esvazia de fora para dentro, número na ponta esquerda),
  SP à direita (número na ponta direita) [dono].
- **Só aparecem para quem tem acesso a elas**: o jogador vê as próprias; o mestre vê todas. Com um
  alvo no círculo, o jogador não vê barras (os dados não chegam) — sem barra vazia nem "?" no lugar.
  Tocando em si mesmo, o jogador vê as próprias barras [dono, 2026-11-29].
- **Parede no círculo** [dono, 2026-11-29]: a moldura de gungi com o ícone do tipo da parede, o nome
  ("Porta de madeira") no lugar do nick, a etiqueta "alvo" e a **barra de vida dela para todos** (só
  vida; objeto não tem stamina). Casos de exceção ficam para depois.
- **Vários alvos** [dono, 2026-11-29]: os avatares dos alvos ficam **em fila no topo**, o escolhido
  no círculo e os outros menores; **tocar num deles troca** quem está no círculo. Nesta fase isso
  troca o nome, a peça e (para o mestre) as barras; os status entram na F3. Trocar muda **só o que
  está acima do cartão**, não a ação nem o alvo principal [dono, 2026-11-29].

### 8.4 Dentro do painel

- Em cima, o lugar dos status do alvo (vazio até a F3, sem reserva de espaço); embaixo, a ação [dono].
- **"Destino: coluna x, linha y" sai** [dono].
- **Dash/Shift** logo abaixo do botão Mover quando ele está ligado; a linha cresce depois para
  Deslizar, Rolar e Saltar [dono].
- **Saldo** (as barras de ação e de movimento de quem age) fica na parte de ação [Claude-PD].
- ~~"Agindo como X" (com seletor)~~ — removido [dono, 2026-11-30]: pílulas "Agir por" no lugar.

### 8.5 Enviar ação

- **Empilhado, jogador:** navegação fechada = plana, "Ação" é item comum. Aberta = o item vira um
  **botão circular** (~48 px numa tela de ~328 px; referência:
  `~/MEGAsync/HxH_Project/hxh images/Partidas e Batalhas/Batalhas-SxS.png`, lado direito), da cor da
  navegação (`brown850`; o cartão é `brown900`), encaixado num **recorte em "U" que o contorna com
  folga igual**, saindo só um pouco por cima do cartão. Seta grande e o texto "**Enviar ação**" em
  `green500`; **cinza quando não dá para enviar** [dono]. O rodapé ganha um **terceiro item**, para o
  recorte ficar no meio: **Ficha · Ação · Inventário**; Inventário desabilitado, "em breve" (Nen também
  virá) [dono, 2026-11-29; a escolha do Inventário é da implementação].
- **Enviar fecha o cartão** e mostra o mapa [dono, 2026-11-29]. Só no empilhado.
- **Com colunas** (jogador): um botão "**Enviar ação**" grande, verde, **no pé da coluna do painel**,
  com a mesma regra de cinza [dono, 2026-11-29]. O recorte em "U" só existe no rodapé empilhado.
- **Mestre:** envia de dentro do painel, como hoje (§8.2).
- **Tocar fora do cartão o recolhe** (só jogador, só no empilhado) e a navegação volta ao normal; **o
  rascunho da ação fica guardado** [dono]. Peça e parede continuam escolhendo alvo, com o cartão aberto.
- **Mover recolhe o cartão** e o mapa mostra a dica de escolher o destino; a casa tocada vira o destino
  e o cartão reabre [dono, 2026-11-29]. Detalhes da implementação: só recolhe quando falta o destino
  (a aproximação de um alvo longe já tem um); enquanto a ação espera um destino, a casa tocada é
  sempre ele; com o cartão fechado, tocar numa casa vazia começa um movimento, como hoje.

- **O cartão se arrasta inteiro** [dono, 2026-11-30]: nada rola por dentro; arrastar sobe o cartão até
  ele sumir atrás do header, ou o desce até colapsar no rodapé, com o rascunho guardado. Na escolha da
  casa da fuga ele encolhe para não atrapalhar o toque.
- **O arraste para no fim do conteúdo** [dono, 2026-12-01]: um pouco além do último elemento (24 px),
  recalculado quando algo entra ou sai; o último é sempre alcançável. A altura inicial continua a de
  hoje, e o que for posto abaixo da dobra (as perícias) só aparece ao arrastar. **A folha da ficha se
  arrasta do mesmo jeito**, no jogador e no mestre.
- **A casa da fuga fica marcada assim que o jogador a escolhe** [dono, 2026-12-01]; se o mestre mudar o
  destino, vale a casa do mestre. Limites: onde cai a fuga que falhou só chega ao jogador no fechamento
  do turno; recarregar a página perde a marca até a reação abrir (o servidor não manda a casa).
- **As reações voltam junto à peça do alvo em todo tamanho de tela** [dono, 2026-11-30], além da seção
  no cartão.

### 8.6 Como provar

- Mesa do `go run ./cmd/devseed` em `System_X_System/`, **mestre e jogador**, com as contas do
  seed (nunca derrubar a aba do dono). A ação é enviada de verdade em cada caso: um alvo, vários
  alvos (trocando o círculo), só movendo, Dash/Shift, "Agindo como" com dois personagens.
- Larguras: **390 × 844**, **753 × 1200** (o Tab S9 do dono em pé), **844 × 390**, **1280 × 800**,
  **1920 × 1080**. Prints de cada uma no PR.
- Não regredir: a escolha de alvo no mapa, a escolha da casa (queda ou fuga), o cálculo do mestre, a
  ficha (folha e coluna da F1), o Histórico, os avisos do palco e o mapa parado ao abrir e fechar
  coisas (`resizeAnchor.ts`).

### 8.7 Dependências para despachar a F2

1. **Merge do PR #118** (F1). A F2 parte do layout dela.
2. **Nada do back.**

