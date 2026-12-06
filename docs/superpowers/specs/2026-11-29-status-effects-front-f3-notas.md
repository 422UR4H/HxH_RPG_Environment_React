# F3 do front (status para ler) — notas do refinamento do PO

> Notas de trabalho da sessão de PO, iniciadas em 2026-11-29. Arquivo local: **é a fonte enquanto a
> F3 é refinada** (regra: doc se lê do disco, nunca espera merge). Quando fechar, o conteúdo vira a
> seção da F3 em `2026-11-25-match-front-status-effects-po.md`. O dono prefere demorar e desenhar bem.

## Decidido

- **Números** [dono, 2026-11-29]: **quem vê o status vê o número.** Separar os dois fica complexo
  agora; o dono pode acrescentar isso no futuro. O back já manda assim. (Responde a pergunta 1 da §6
  do doc do PO.)

- **Morto** [dono aprovou a recomendação do PO, 2026-12-04]:
  - **Lista de personagens:** o card fica como o do morto na campanha (escurecido, selo "Morto")
    assim que o status Morto chega a quem olha — sem esperar o `deadAt`, que só é gravado ao
    encerrar a partida. **Quem não recebeu o status Morto (névoa, nunca viu) não vê "Morto" em
    lugar nenhum** — nem no card, nem no painel [dono]. O card decide pelo status que aquele
    leitor recebeu, não por um dado geral da ficha.
  - **Peça:** escurecida como o card; a faixa mostra **só uma caveira**, no vermelho do selo "Morto"
    do card (sem família de cor: morrer é o fim de todos os status). Os outros status do corpo
    continuam guardados; tocar na caveira abre a caixa com todos eles, para quem pode vê-los.
  - **Barras:** a Vida fica onde ele morreu (ex.: −40) para quem vê as barras; nunca volta ao máximo.
- **Lista de personagens do jogador = quem ele vê agora** [dono, 2026-12-04; o PO concordou]: os
  próprios personagens e os que ele enxerga na mesa — a mesma lista do `bars_updated` dele (dono ou
  enxerga). Quem sai da vista **sai da lista**; ao voltar, volta com os status atuais. Assim a lista
  nunca mostra estado velho e não há "Visto por último". Vale com e sem tabuleiro: sem tabuleiro não
  há névoa, mas há **Escondido** (furtivo, oculto) — **nem todos veem tudo sempre** [dono, correção].
  O mestre segue vendo todos. A lista do lobby (inscrições, antes de começar) não muda.
  - Consequência para o back (junta-se à lacuna 7): o REST de participantes não pode entregar ao
    jogador quem ele não vê (hoje lista todos, inclusive o NPC Escondido). O front do jogador monta
    a lista pela visão do WS; o back decide o que o REST manda ao jogador.
- **Peças na mesma casa** [dono deixou com o PO, 2026-12-04]: **só a faixa (e as barras) da peça de
  cima** da cascata. Empilhar as faixas foi descartado: a cascata desloca só `0.18 × inradius`, as
  faixas ficariam quase sobrepostas. O selo **"×N"** que o mapa já desenha na peça de cima ("×3" = 3
  peças na casa) avisa que há outras. **Tocar na faixa abre a caixa com todas as peças da casa**,
  cada uma com os seus status, a de cima primeiro — só as peças e os status que quem olha pode ver.
  No painel de Ação, trocar de peça mostra os status de cada uma. Se ficar ruim, muda depois [dono].
- **Muitos status e zoom** [dono aprovou a recomendação do PO, 2026-12-04]: **no máximo 4 ícones**
  na faixa; passando disso, o 4º lugar vira **"+N"** e tocar abre a caixa com todos (ordem das
  famílias do diagrama). Ícones com **tamanho fixo na tela** (não encolhem com o zoom). Com o mapa
  muito afastado (peça menor que um ícone), a faixa vira **uma bolinha com o total**; tocar abre a
  caixa normal.
- **Barras na peça entram na F3** [dono, 2026-12-04]: mesma regra e mesma fonte do painel da F2
  (`useFocusVitals`): o jogador vê as das próprias peças, o mestre as de todos; Vida ao vivo,
  Stamina da ficha (nada na partida gasta Stamina hoje; quando o back a mandar ao vivo, atualiza
  sozinha). Nunca barra vazia nem "?" no lugar de dado que não tem. Barras dos outros para o jogador
  esperam o "revelar barras" (fase 5 do back). As barras do mestre usam dados que a mesa já recebe
  (`participants[].characterSheet.private`), sem uma busca por peça (celulares fracos).
- **Cores em tokens, sem prefixo novo** [PO, 2026-12-04]: o grupo `status` já existe no grupo
  fechado de `src/styles/CLAUDE.md` (selos de estado: `statusOngoing`, `statusComingSoon`…). As
  cores das famílias entram nele como `statusEffect<Família>` (ex.: `statusEffectSense`,
  `statusEffectLife`, `statusEffectGuard`), mais `statusEffectWeakenedPhysical/Mental/Spiritual` e
  `statusEffectDead`, todos apontando para tons que **já estão na palette** (tabela do PD). Papel
  diferente = token diferente, mesmo com a mesma cor (`vitalHp` ≠ `statusEffectLife`). Sem cor nova.

## Fora da F3 (ideias do dono, 2026-12-04 — para o refinamento do movimento)

- **A pilha se abre ao tocar**: tocar numa casa com várias peças abre as peças lado a lado para
  escolher uma ou mais (resolve a escolha de alvo numa pilha). Mexe na seleção do Pixi (sem teste).
- **Carregar personagens**: um personagem carrega um ou mais (corpo, desacordado, paralisado…). Na
  mesma casa, não precisa estar em outra altura; altura (z > 1) só em cima dos ombros, num salto
  sobre outro etc. Não é preciso representar todos na pilha. Será enriquecido depois.
- **"No ar" com a altura como número** [dono]: o número do status diz quão alto o personagem está
  (melhor que mostrar o `z` da peça). Muda o contrato (o `airborne` hoje não tem parâmetro) e
  conversa com a queda (fator de altura, spec §13): decidir no refinamento do movimento.

## Pontos do refinamento (todos fechados em 2026-12-04)

1. ~~Morto~~ — decidido acima.
2. ~~Personagem fora da vista~~ — decidido acima (sai da lista).
3. ~~Peças na mesma casa~~ — decidido acima.
4. ~~Muitos status na faixa~~ — decidido acima.
5. ~~Barras na peça~~ — decidido acima.
6. ~~Grupo de tokens~~ — decidido acima (sem prefixo novo).
7. **NPC Escondido / quem o jogador não vê no REST de participantes:** vai para o PR pequeno do back
   (não bloqueia a F3: o front monta a lista do jogador pela visão do WS).


---

# Seção da F3 — para quem implementa

> Pronta para despachar em 2026-12-04. Os itens marcados acima ("Decidido") valem inteiros; esta
> seção junta tudo o que a F3 entrega.

## Objetivo e limites

Pôr os status **para ler** na mesa, nos três lugares do PD: a peça, o painel de ação e a lista de
personagens. **Só leitura**: aplicar, editar e tirar é a F4 (no mestre, tocar numa etiqueta ou no
"＋ status" ainda não faz nada — nem botão morto: eles chegam na F4). Fora também: avisos, luz na
borda, cadeado e bloqueio (F5); status no histórico (F5); barras dos outros para o jogador
(esperam o "revelar barras" do back); a pilha que se abre ao tocar e carregar personagens
(refinamento do movimento).

## O que entrega

1. **Peça do mapa** (prompt do PD, "Decisões por lugar", item 1; `peca-pilha.html`,
   `peca-faixa-e-caixa.html`): pilha acima da peça — faixa de status → barras de Vida e Stamina (se
   quem olha tem acesso) → balão da ação; andar vazio não existe. Faixa: ícones coloridos pela
   família, número em selo (**quem vê o status vê o número**). Tocar na faixa abre a **caixa no
   lugar**, crescendo do centro para todos os lados, por cima de barras e peça; fecha ao tocar em
   outra coisa do mapa; tocar dentro não fecha. Mestre: o que a mesa não vê fica apagado e o cartão
   diz quem vê. Mora na camada HTML ancorada às peças (`PieceAnchoredLayer`/`MapPieceOverlay`), não
   no Pixi.
   - **Peças na mesma casa:** só a faixa e as barras da peça de cima; tocar na faixa abre a caixa
     com todas as peças da casa (ver "Decidido").
   - **Até 4 ícones**, depois "+N"; tamanho fixo na tela; mapa muito afastado = bolinha com o total.
   - **Morto:** peça escurecida, faixa só com a caveira (ver "Decidido").
2. **Painel de ação** (prompt do PD, item 2; `docs/dev/match/painel-de-acao.md`, "Onde a F3 e a F5
   entram"): etiquetas do status de quem está no círculo, no topo do miolo do `ActionPanelFrame`,
   acima dos saldos — com o apelido junto ("Preso · Amarrado"), quebrando linha, sem ocupar a linha
   inteira. Os do próprio personagem só quando ele está no círculo. Trocar de peça (vários alvos)
   troca as etiquetas.
3. **Lista de personagens** (prompt do PD, item 4; `personagens-v3.html`): o card de hoje fica igual
   e ganha, presa embaixo, a faixa de etiquetas. **Jogador:** a lista é **quem ele vê agora** (ver
   "Decidido"); vê os próprios status e os que pode ver dos outros. **Mestre:** vê todos e todos os
   status; apagado = a mesa não vê. Card do Morto: escurecido com o selo "Morto", só para quem
   recebeu o status Morto.
4. **Cores e ícones:** tabela de cores e de ícones das notas do PD
   (`2026-11-21-status-effects-front-design-notes.md`, seção "1. Peça do mapa") com as correções do
   prompt do PD: **Guarda em `gold400`** (não verde) e **Debilitados na cor da aptidão** em todo
   lugar. Tokens pelo item "Cores em tokens". Morto: caveira de `react-icons/gi`, no vermelho do selo
   "Morto" do card.

## Fontes da verdade

- **O fio:** `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System/docs/dev/api/match-status-effects.md`
  (§3 nomes e padrões, §4 parâmetros, §7 quem vê, §8 `status_effects_updated`, §10 o que não existe)
  e `match-combat-ws.md` (`bars_updated` por destinatário = a lista de quem o jogador vê). O front
  não contorna lacuna: lista e para.
- Nomes em português na tela como no contrato §3 ("Visão anulada", "Corpo debilitado", "Guarda
  aberta"); textos do jogador sem jargão.

## Como provar

- Mesa do `go run ./cmd/devseed` (ver `System_X_System/docs/dev/seed.md`), **mestre e jogador**,
  contas do seed; nunca derrubar a aba logada do dono. O mestre aplica status pelo WebSocket (a tela
  de aplicar é da F4): um script WS ou o fluxo já usado nas fases do back.
- Casos: status público e escondido (o jogador não vê o escondido, nem ícone, nem contagem); peça
  saindo e voltando da névoa (sai e volta da lista do jogador, com os status atuais); Escondido sem
  tabuleiro; duas e três peças na mesma casa; 6 status numa peça; zoom afastado; Morto (o jogador
  que não viu não vê "Morto" em lugar nenhum); barras do jogador e do mestre.
- Larguras: 390 × 844, 753 × 1200, 844 × 390, 1280 × 800, 1920 × 1080. A camada ancorada não tem
  teste de Pixi: o navegador é a evidência. Prints no PR.
- O dono só valida na mão no fim de todas as fases: o que não for verificado vai listado no PR.

---

## Respostas da implementação (sessão da F3, 2026-12-05)

Detalhes que o spec não fechava, decididos na implementação (o PR repete em "Decisões tomadas").
Plano: `.worktrees/status-effects-read-f3/docs/superpowers/plans/2026-12-05-status-effects-front-f3.md`.

- **O front ainda não consumia nada de status:** a F3 inclui o fio (`status_effects_updated` e
  `match_full_state.statusEffects` no reducer). Sem lacuna de contrato encontrada.
- **Qual parâmetro é "o número":** `points` (Paralisado, Atônito, Atordoado), `hpPerRound` (Sangrando,
  Queimando, Congelando, Envenenado), `penalty` (Lento; Sentido prejudicado e Debilitado só quando > 0).
  Os outros não têm número.
- **Casa com várias peças e a de cima sem status:** a faixa da casa mostra só o "+N" com o total das
  outras peças; tocar abre a caixa com todas. Com status na de cima, os das outras somam no "+N".
- **"Quem vê" no cartão do mestre:** "público"; "só o mestre"; "mestre e dono"; com jogadores
  escolhidos, "mestre, dono e Killua" (cada jogador pelo apelido do primeiro personagem dele na partida).
  "público" em verde (token novo `statusEffectPublic` → `green500`, sem cor nova).
- **Peça do Morto escurecida 50%** [dono, 2026-12-06, mockup v1]: um véu escuro a 0,5 sobre a peça, sem
  transparência (a opacidade 0,7 deixava o mapa aparecer através dela e causava estranhamento).
- **Painel na escolha da casa da fuga (cartão do jogador):** a linha "Escapar…" continua primeiro (cabe
  nos 150 px do cartão encolhido); as etiquetas vêm logo depois.
- **Família "testes" não tem token:** o único status dela (Debilitado) usa sempre a cor da aptidão.
- **Status que um jogador recebeu sobre alguém fora da visão dele:** não aparece (nem no mapa, nem na
  lista, nem no painel) até ele ver o personagem. Ex.: o mestre- **Morto na peça de cima de uma casa com várias peças:** a faixa mostra a caveira **e o "+N"** com os status das
  outras peças da casa [dono, 2026-12-06: as outras podem estar vivas; esconder o "+N" perdia informação].
tocar ainda abre a caixa com todas). O spec permite; se o dono preferir
  a caveira com o "+N", é uma troca pequena.
- **Barras na peça** [dono, 2026-12-06, mockup v1]: largura de 0,8 da casa (um pouco menor que a peça);
  espessura de 10 % do diâmetro da peça, nunca menos de 5 px (no zoom afastado ficam como estavam; de perto
  crescem com a peça); o vão entre as duas é o da variante A do mockup.
- **Etiqueta "agindo"/"alvo"/"você" do painel:** 14 px (era 11 px, difícil de ler) [dono, 2026-12-06].
- **"Quem vê" com jogador escolhido:** o nome é o do personagem do jogador na partida; no seed a conta
  jogador1 joga "Jogador1", por isso o print lê "mestre e Jogador1" (o dono estranhou; explicado, sem mudança).
- **Caixa aberta:** fecha ao tocar fora, no Escape e no zoom pela rodinha; na tela estreita ela é mantida
  dentro do mapa (não sai pela borda).
- **Mestre agindo por um NPC (ponto de vista da peça):** faixas e barras seguem as peças que o mapa
  desenha naquela vista; peça escondida pela vista não ganha faixa nem barras.
- **Celular, peças no alto do mapa:** a faixa fica atrás do relógio e da linha do turno (a mesma ordem
  de camadas dos balões); limite conhecido, não mexido na F3.
- **Ajustes finos [dono, 2026-12-06, mockups v2 e v3]:**
  - Faixa de status cresce com a peça: cada quadradinho tem no mínimo os 20 px de antes e, de perto, 20 % do
    diâmetro da peça (variante B; com 4 itens a faixa fica da largura das barras). Ícone, número, "+N" e cantos
    crescem juntos.
  - Morto: o véu escurece **só o avatar**, a **40 %**; o aro de gungi fica como está (tem brilho próprio) e a
    sombra e o brilho do avatar ficam por cima do véu. Substitui o "escurecida 50%" acima.
    Escolhido no mockup v3, com avatares reais do R2.
  - Um preto só para escurecer (`shade`), como o branco genérico `maskShow`: névoa, sombra da peça e véu do
    Morto usam o mesmo token; a força fica no alpha de quem desenha.
  - Teste nos aparelhos pela rede local fica de vez: sem IP no `.env` do front (a página usa o próprio host),
    Vite escuta na rede, `.env` do back e CORS do R2 com o IP do PC. Guia: `docs/dev/rede-local.md`.
