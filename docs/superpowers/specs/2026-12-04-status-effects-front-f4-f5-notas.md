# F4 e F5 do front — notas do refinamento do PO

> Notas de trabalho da sessão de PO, iniciadas em 2026-12-04. Arquivo local: é a fonte enquanto a F4
> e a F5 são refinadas (doc se lê do disco, nunca espera merge). Base: §5 e §6 de
> `2026-11-25-match-front-status-effects-po.md` e o prompt do PD (`2026-11-22-…-prompt-po.md`).
> PR de lacunas do back (L2, L3, L5, L7, L8 e a lista de participantes do jogador) despachado à
> parte em 2026-12-04.

## F5 — decidido

- **Histórico sem a ação que causou** (pergunta 4 da §6) [dono aprovou a recomendação do PO,
  2026-12-04]: **não faz falta**. Status aplicado pelo mestre fica no turno, na ordem do horário, sem
  dizer qual ação o causou. Quando os testes aplicarem status sozinhos, o sistema saberá a causa e
  a mostrará; os manuais seguem ligados ao turno.
- **Onde fica o "revelar" do mestre** (lacuna L4) [dono aprovou a recomendação do PO, 2026-12-05]:
  só no **card do evento no histórico** e no **"Revelar?" ao tirar o Escondido** (já decididos no
  brief). Sem botão de revelar na edição do status.
- **"Quem vê" e "Revelar" são coisas diferentes** [dono, 2026-12-05]. A diferença tem de estar
  **bem explícita na doc do mestre** (e nos textos de ajuda da tela):
  - **Quem vê** (F4, na hora de aplicar e ao editar; começa no padrão do tipo): define quem enxerga
    o status **agora**. Vale também para o passado no histórico, mas só para quem estava vendo o
    personagem naquele momento.
  - **Revelar** (F5, no histórico): mostra **a todos** o que ficou escondido, inclusive para quem não
    estava vendo o personagem e as ações de um personagem Escondido.
  - Exemplo: o Assassino estava Escondido e atacou o Gon; a mesa viu só "Desconhecido". Depois da
    luta o mestre revela, e o histórico passa a mostrar a todos que o Assassino atacou o Gon.

## F4 — em espera (dono, 2026-12-05) → despachada em 2026-12-07 ("Seção da F4", no fim)

- **Standby.** O dono pede o prompt quando precisar, "com o que temos". Se pedir antes do fim do
  refinamento: o **Lento entra como está no back** (um número, `penalty`) — o Lento definitivo é do
  refinamento do movimento (notas dos testes, "Para o refinamento do movimento").


## Setup do back das F4/F5 — perguntas da sessão sobre a lista de participantes (dono, 2026-12-06)

A sessão parou em três perguntas (o REST não sabe a névoa nem o Escondido, que vivem no servidor do
jogo; o front usa a lista como agenda de nomes e fotos). Decidido com o PO (recomendação do PO; o
dono escolheu entre esta e a da sessão, que cortava também os personagens de jogador):
1. O REST entrega ao jogador **todos os personagens de jogador** (só o card: nome, avatar, dono; a
   ficha já vem vazia para quem não é dono) e **nenhum NPC**; o mestre vê todos; durante e depois da
   partida. O segredo é o NPC. Status e barras nunca passam por esse endpoint; o PK fica protegido
   pela fila secreta, não pela lista.
2. Card pelo WS **só para NPC**: na primeira vez que o jogador o vê, na reconexão e antes de uma
   mensagem que o cite; **nunca** para quem não percebe um Escondido ("Desconhecido").
3. `GET /history` traz nome e avatar dos personagens dos eventos que aquele leitor pode ver.

---

# Seção da F4 — para quem implementa

> Pronta para despachar em 2026-12-07. O back está pronto no `main` (lacunas de contrato, PR #119 do
> back: L2, L3, L5, L7, L8, participantes, card de NPC). Esta seção junta tudo o que a F4 entrega;
> as decisões marcadas **[PO]** são da sessão de PO, as **[dono]** do dono.

## Objetivo e limites

O **mestre aplica, edita e tira** status na mesa — `mestre-v7.html`, menos a etapa "Aba Status"
(substituída pela lista de personagens). Fora da F4:
- avisos, luz na borda, cadeado e bloqueio no jogador; status no histórico e o **"Revelar"** (F5);
- "Ligado a": o front **não manda `actionId`** e não usa `relink_status_effect` [dono];
- a configuração de mesa `PlayerStatusEffectsPublic` (não existe no fio);
- o que o **spec dos testes** (`System_X_System/docs/superpowers/specs/2026-12-06-skill-tests-design.pt-br.md`)
  muda nos campos — intensidade com barra e reserva começando em 10, Preso por personagem ou por
  coisa, pontos na saída 2 dos sentidos. Vem com as fases do back dos testes; **a F4 segue o
  contrato de hoje** e não antecipa nada disso.

## O que entrega

1. **Portas de entrada** (nenhuma existe ainda: a F3 não deixou botão morto):
   - na **caixa da peça** (F3): lápis (`pen.svg`) em cada status → edição; **"＋ Aplicar status"** →
     aplicar já com aquele personagem marcado em "Recebe";
   - na **lista de personagens**: tocar numa etiqueta → edição; **"＋ status"** de cada card →
     aplicar com ele marcado. **Sem** botão geral de aplicar.
   Só o mestre vê essas portas; o jogador segue só lendo.
2. **Aplicar** — celular: **folha** do mestre; computador: **janela** com a lista de status à
   esquerda e os campos do escolhido à direita. Só os campos do tipo escolhido, pelo contrato §4:
   - **Intensidade** (− / ＋):
     - Paralisado, Atônito, Atordoado: começa **"Não definida"** (não manda `points`). Uma linha
       curta na tela diz o que isso faz: não se recupera sozinho e segue impedindo até o mestre
       definir ou tirar [dono, 2026-11-25].
     - Sangrando, Queimando, Congelando, Envenenado: `hpPerRound`, começa em **1** (padrão do
       contrato; não há "não definida" aqui) [PO].
     - Lento: `penalty` (≥ 1), **como está no back** [dono, 2026-12-05; o Lento definitivo é do
       refinamento do movimento].
   - **Afeta** em quatro botões iguais (celular: linha própria; computador: ao lado da Intensidade).
   - Sentido (nível, desvantagem, penalidade, faces do Tato), Debilitado (aptidão, desvantagem,
     penalidade), Lesionado, Compelido, Controlado: os campos do contrato §4, na forma do mockup.
     Sentido anulado **não manda** desvantagem nem penalidade (nem `false`/`0`).
   - **Apelido:** sugestões do contrato §3 (com **"Amarrado"**, não "Enredado"). Sem mouse/trackpad
     o campo vem fechado ("Digitar" + seta, ao lado do rótulo) e as sugestões tocáveis; com
     mouse/trackpad, aberto (`(hover: hover) and (pointer: fine)`; lembrar no aparelho se o mestre
     abrir uma vez); já com apelido, abre aberto e "Digitar" some.
   - **Quem vê:** Todos · Mestre e alvo · Só o mestre · Escolher. No fio: Todos = `public`; Mestre
     e alvo = `owner`; Só o mestre = `players` com `[]`; Escolher = `players` com os ids **de
     usuário** dos donos marcados na coluna "Vê". A opção igual ao padrão do tipo leva a marca
     **"padrão"** e, escolhida, manda `{"mode":"default"}` [PO]. Na edição, o modo volta do
     servidor e marca a opção certa (`owner` volta como `owner`).
   - **"Quem vê" não é "Revelar"** [dono, 2026-12-05] — a diferença tem de estar explícita na tela:
     uma linha de ajuda junto de "Quem vê": *"Quem enxerga este status daqui para frente. Para
     mostrar a todos o que ficou escondido, use Revelar, no histórico."* [texto PO]. A explicação
     completa, com o exemplo do Assassino, está na doc de jogo
     (`System_X_System/docs/game/combate/efeitos-de-status.md`, "Quem vê um status").
   - **Aplicar em:** uma lista só (gungi, capa, nickname, classe); coluna **Recebe** sempre; coluna
     **Vê** (olho) só em "Escolher"; quem recebe já vem com o olho marcado; NPC com a classe e o
     selo NPC (`Badge`) no lugar do olho. Quem **já tem** o `(tipo, variante)` aparece como "já
     tem" e não pode ser marcado. Se mesmo assim o servidor recusar com `status_effect_exists`,
     marcar como "já tem" os de `error.characterIds` (L3) e não aplicar em ninguém (tudo ou nada).
   - **"Confira"** antes de aplicar em mais de um personagem.
   - **Impedir antes** tudo o que der (campo obrigatório vazio, já tem…); recusa do servidor é
     exceção, no padrão de erro do site (`errorBox`).
   - **Morto** não aparece para aplicar: entra só pela regra.
3. **Editar** — janela estreita **sem a lista**, "Tirar status" à esquerda. `params` da edição
   **substitui o conjunto inteiro**: reenviar todos os campos (ex.: os `domains` do Paralisado,
   senão voltam aos quatro). Esvaziar a intensidade do Paralisado/Atônito/Atordoado deixa "não
   definida".
4. **Tirar**:
   - quando o contrato permite o desfazer no turno (efeito aplicado no turno aberto), dois botões:
     **"Tirar e devolver as ações"** (`restoreCancelledActions: true`) e **"Tirar sem devolver as
     ações"**; fora desse caso, só **"Tirar status"**;
   - **tirar o Morto** (desfazer a morte) pede **com quanto de Vida ele volta**: campo numérico entre
     o mínimo e o máximo da barra; **vazio** = a Vida fica onde está, nunca abaixo do mínimo (o
     servidor faz isso sem `hp`) [PO].
5. **Avisos no cartão da ação na fila** (`statusNotes` de `action_queued`), calculados dos status
   atuais (prompt do PD, item 3, último ponto).

## Leitura obrigatória

1. Esta seção e as decisões acima dela neste arquivo.
2. `2026-11-25-match-front-status-effects-po.md` §1 (mesma pasta): a lista de leitura dele vale
   aqui, em especial o **prompt do PD inteiro** (`2026-11-22-status-effects-front-prompt-po.md`:
   "Regras de desenho que o dono e o líder de PD já corrigiram", "Textos (cópia aprovada)",
   "Mockups não são especificação de espaçamento") e o mockup `mestre-v7.html`.
3. `docs/dev/match/status-na-mesa.md` (o que a F3 fez: fio, catálogo, caixa, lista).
4. Fios: `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System/docs/dev/api/match-status-effects.md`
   (§3 nomes e apelidos, §4 parâmetros, §5 comandos e erros, §7 quem vê) e `match-combat-ws.md`.
   **O contrato é a fonte da verdade do fio: o front não contorna lacuna; lista e para.**

## Como provar

- Mesa do `go run ./cmd/devseed` (`System_X_System/docs/dev/seed.md`), **mestre e jogador**, contas do
  seed; nunca derrubar a aba logada do dono. Agora o mestre aplica **pela tela**.
- Casos: aplicar em um e em vários (com "Confira"); lote com alguém que "já tem"; cada "Quem vê"
  (o jogador vê ou não vê, na peça e na lista) e "padrão"; intensidade não definida e definida
  depois; editar o Paralisado sem perder os domínios; sentido anulado; apelido com e sem mouse;
  tirar com e sem devolver as ações (aplicado no turno aberto); tirar o Morto com Vida e vazio
  (Morto por injeção, como na F3).
- Larguras: 390 × 844, 753 × 1200, 844 × 390, 1280 × 800, 1920 × 1080. Prints no PR.
- O dono valida na mão só no fim de todas as fases: o que não for verificado vai listado no PR.

## Respostas da implementação (F4, 2026-12-07)

Decisões que o spec deixou em aberto, tomadas na implementação (plano:
`docs/superpowers/plans/2026-12-07-status-effects-front-f4.md`). Repetidas no PR, em "Decisões tomadas".

1. **Folha ou janela:** folha onde a mesa é empilhada (celular e tablet em pé até 1279 px) e no celular
   deitado; janela onde há colunas laterais (tablet deitado, computador, widescreen). No celular, a escolha
   do status vem antes do formulário, como um passo da folha (o mockup não desenha esse passo).
2. **Frase sob o título** de cada status: curta, tirada de "Os status, um por frase" da doc de jogo
   (`efeitos-de-status.md`); a do Preso é a cópia aprovada ("Não se desloca, mas age e reage normalmente.").
3. **Intensidade:** ＋ a partir de "Não definida" vai a 1; − em 1 volta a "Não definida". Vida começa em 1;
   Lento começa em 1 (mínimo 1). Sem teto na tela (o contrato não dá um).
4. **"padrão" em Quem vê:** status público → "Todos"; escondido → "Mestre e alvo". A opção marcada como padrão
   manda o padrão do tipo; a outra manda o modo explícito (Mestre e alvo num status público = `owner`; Todos
   num escondido = `public`).
5. **Escolher, na edição:** a edição não tem a lista de status, mas com "Escolher" mostra os personagens só
   com a coluna "Vê".
6. **Escolher:** o olho é por personagem de jogador; o fio leva o jogador dono, uma vez só, mesmo que ele
   tenha dois personagens marcados. "Escolher" sem ninguém marcado não aplica: a tela pede para marcar
   alguém ou escolher "Só o mestre".
7. **Controlado:** "Quem controla" é opcional, escolhido na mesma lista de personagens (pode ser o próprio).
8. **Resposta do servidor:** a tela espera; fecha quando o status chega a um dos personagens; uma recusa fica
   na tela, na caixa de erro do site.
9. **Ações perdidas no "Tirar":** a tela lista as ações e reações que o status tirou, pelo que a fila mostrava
   na hora; depois de recarregar a página, sem essa memória, a linha diz "Uma ação da fila" / "Uma reação".
   Os dois botões aparecem quando o status tirou alguma ação ou reação neste turno.
10. **Avisos na fila (texto):** "Usa o ataque, que está inutilizado." (Lesionado) e "Compelido a: {conduta}"
    (+ " · irresistível").
11. **Campo de apelido aberto:** se o mestre tocar em "Digitar" uma vez num aparelho sem mouse, o aparelho
    lembra e o campo já vem aberto nas próximas.
12. **Rótulo "Intensidade"** também nos status de Vida (Sangrando, Queimando, Congelando, Envenenado) e no Lento,
    como no Paralisado: o mesmo controle, o mesmo nome.
13. **"Confira"** resume o status inteiro (o que afeta, nível, intensidade, apelido), "em quem" e "quem vê", com
    a concordância certa ("a defesa", "a Visão").
14. **Textos que o spec não trazia** (cópia nova, para o PD conferir): o liga/desliga dos campos de sim ou não
    ("Ligada/Desligada", "Sim/Não"); a linha da reação perdida no "Tirar" ("Reação: {nome} ({quem})"); a ajuda da
    Vida do Morto sem o mínimo conhecido ("Vazio: a vida fica onde está, nunca abaixo do mínimo.").
15. **Editar no computador:** uma grade só, rótulo à esquerda e controle à direita; o Paralisado fica com
    Intensidade e Afeta em duas linhas da grade (o lado a lado é só da janela de aplicar).
16. **Na caixa da peça**, um "＋ Aplicar status" só, para o personagem de cima da pilha.
17. **Avisos de recusa:** enquanto a tela está aberta, a recusa aparece nela; se a tela já fechou, aparece no
    aviso de erro da mesa. A recusa ao devolver as ações (`restore_refused`) aparece sempre no aviso da mesa.
18. **Avisos na fila** só nos cartões que aguardam, não no cartão "em andamento"; calculados dos status atuais
    do ator (o aviso do servidor só serve quando a lista não está disponível).
19. **Celular deitado:** a folha fica ao lado da coluna de ícones da esquerda e abaixo da barra do topo, que
    continua inteira à vista.
20. **Salvar sem mudança** fecha a tela sem mandar nada (o servidor não responde a uma edição que não muda o
    status). Uma mudança desfeita antes de salvar conta como nenhuma.
21. **Escolher com quem "já tem":** a linha fica apagada e sem "Recebe", mas o olho de "Vê" continua nela, para
    o mestre ver e desmarcar quem enxerga o status.
