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
     abrir uma vez, **revogado em 2026-12-10**, ver a decisão 49); já com apelido, abre aberto e "Digitar" some.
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
    lembra e o campo já vem aberto nas próximas. **Revogada pelo dono em 2026-12-10** (decisão 49).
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

### Rodada de ajustes do dono (2026-12-09)

22. **X de fechar:** o desenho de 36 px vaza 10 px para cima e 10 px para a direita do canto da caixa, na mesma
    medida. Na borda da tela (folha que encosta na lateral) só sobe 10 px e alinha à margem direita do conteúdo.
    Um ajudante só para posicionar (`closeAnchor`/`OverhangClose`); a regra está em `src/components/CLAUDE.md` e no
    Design System.
23. **Janela de aplicar no computador:** abre só com a lista; ao escolher um status a janela cresce e o painel da
    direita entra com a animação padrão da casa (`motion.ts`).
24. **Aplicar desativado:** usa as cores de desativado da casa (`surfaceDisabled` + `textDisabledOnDark`). O "?"
    centralizado com o texto fica, porque é o padrão do `BlockableButton`.
25. **Ajuda do "Quem vê":** o texto vai para um "?" ao lado do rótulo (dica ao passar o mouse ou tocar). A frase
    "Marcados com… veem os status aplicados" continua embaixo quando "Escolher" está marcado.
26. **Barra de rolagem** marrom da casa (`scopedScrollbar(earth)`) na folha e na janela.
27. **"já tem" virou "já aplicado".**
28. **Capas da lista de personagens** com opacidade 1; o degradê por cima foi afinado para o texto continuar legível.
29. **Confira:** a margem do título é igual à da tela de aplicar; as pílulas de personagem têm a peça encostada à
    esquerda, sem margem.
30. **"Tirar" com ações perdidas:** as ações aparecem como lista de texto, não como botões. A pergunta "devolver as
    ações?" só aparece quando o status foi aplicado e tirado **no mesmo turno aberto**; fora de turno o cancelamento
    é definitivo no servidor, então não há o que devolver.
31. **"Cancelada por …" no histórico:** quando um status tira uma ação da fila, a linha diz "Cancelada por
    atordoamento" (o nome do status em forma de substantivo; vários unidos por "e"). Com o back novo a causa vem
    gravada no evento do histórico (`byStatus` e `blockedBy`), então "Cancelada por …" sobrevive a recarregar a página.
    Quando o dono não vê o status que derrubou a ação, a linha diz "Cancelada por um status". A mensagem ao vivo
    (`action_cancelled`, também com `byStatus`) só serve de ponte até o histórico rebuscar, e o REST manda quando traz
    causa. O último cancelamento vale: ação devolvida, ou cancelada depois por quem a declarou, perde a causa velha.
    Linhas gravadas antes da migração não têm causa e saem como "Fulano cancelou".
    (Substituído em 2026-12-10, ver a decisão 45: sem causa a linha passou a dizer só "Cancelada: …".)
32. **Campos numéricos** (Intensidade, Penalidade, Vida ao voltar): no computador (mouse), um campo de digitar com −
    e ＋; no toque, uma faixa que se arrasta para os lados (relativa, acelera com a velocidade do dedo) com − e ＋ para
    o ajuste fino. Partindo de "Não definida", o primeiro passo vale 1 (ou o limite
    mais próximo). Acima do máximo encosta no máximo, e um negativo abaixo do mínimo também encosta no mínimo, já ao
    digitar. Os outros campos do formulário não são número livre e seguem com botões e segmentos.
33. **Intensidade e Apelido lado a lado** quando o formulário mede 440 px ou mais (container query `status-form`);
    empilhados abaixo disso. (Substituída em 2026-12-10 pelas decisões 41 e 42: o Apelido vem primeiro e há três
    faixas de largura.)
34. **Intensidade e Afeta lado a lado** (Paralisado) a partir de 470 px; o Afeta ocupa o resto da linha, e no
    celular os 4 botões ocupam a largura toda.
35. **Lista de status em folha que sobe de baixo** (bottom sheet) em toda tela de folha, em pé e deitado: alça para
    arrastar e fechar, toque no véu fecha, sem X.
36. **Famílias inteiras numa coluna** só (nunca partidas entre colunas): 2 colunas em pé, 3 no celular deitado.
    (Substituída em 2026-12-10 pela decisão 47: a lista em folha virou uma grade em linhas.)
37. **Voltar e X da folha** alinhados às margens do conteúdo (Voltar à esquerda, X à direita), com 12 px entre o
    Voltar e o título do status.
38. **Editar na folha:** o nome do status sobe para a linha do X (não há Voltar).
39. **Teto da folha** logo abaixo da barra do topo; respiros entre os blocos de 14 px na folha.
40. **Celular deitado:** a tela de aplicar rola inteira, inclusive o botão Aplicar; só Voltar e X ficam parados. Na
    de editar o cabeçalho fica e só os campos rolam. A barra de rolagem encosta na borda direita.

### Rodada de ajustes do dono (2026-12-10)

41. **Apelido sempre em primeiro** no formulário (depois os campos do tipo, depois "Quem vê"), em todas as telas,
    porque o apelido é o nome daquele status e já aparece ao lado do título. (`StatusFormFields`)
42. **Três faixas de largura** para os status que só têm Intensidade. Abaixo de 440 px tudo empilha. De 440 a 599 px,
    Apelido e Intensidade ficam lado a lado e "Quem vê" ocupa a linha inteira. A partir de 600 px, o Apelido ocupa a
    linha, e Intensidade e "Quem vê" dividem a de baixo. Os quatro botões de "Quem vê" pedem cerca de 344 px sem
    quebrar, então o mínimo real seria uns 520 px; 600 deixa folga. A tela de aplicar segue a mesma regra da de editar,
    porque é a mesma peça. (`STATUS_FORM_PAIR_MIN` = 440, `STATUS_FORM_WIDE_MIN` = 600)
43. **Faixa da Intensidade como uma régua:** arrastar para a **esquerda aumenta** e para a direita diminui, como puxar a
    régua com o dedo. Antes era o contrário, e o valor "travava no 1" ao arrastar para a esquerda. O teclado não muda
    (setas para a direita ou para cima aumentam). Junto saiu um defeito raro: dois movimentos seguidos do dedo antes de a
    tela atualizar deixavam o número um passo fora do dedo. Os riscos e as setas "‹ ›" continuam como estavam; trocar o
    visual da régua é outra conversa (ver "Em aberto", abaixo). (`NumberStepper`)
44. **"?" menor e foco verde:** o "?" de ajuda caiu de 28 para 22 px, com o desenho já centralizado na linha do texto, e
    o anel de foco do campo numérico, da faixa e do "?" passou do amarelo para o verde da marca. (`HELP_SIZE`,
    `colors.brandAccent`)
45. **Cancelamento sem causa conhecida** diz "Cancelada: {ação}" (ou "Ação de {nome} cancelada", se não há ação),
    em vez de "Fulano cancelou". O histórico do servidor não diz quem cancelou, e o texto antigo afirmava o que o
    sistema não sabe.
    Custo: some o "Fulano cancelou" quando ele era verdade; para voltar, o back teria de mandar quem cancelou
    (`cancelledBy`). Com causa de status, continua "Cancelada por …". (`historyLines.ts`)
46. **"Tirar status" no singular** quando só uma ação foi perdida: "perdeu esta ação", "Tirar e devolver a ação",
    "Ela volta para a fila, no mesmo lugar.", "Tirar sem devolver a ação". Com duas ou mais, o plural de antes, porque
    a lista mistura ações e reações e o que a pessoa lê é a lista inteira. (`RemoveStatusDialog`)
47. **Lista de status em folha, em linhas:** passou de "colunas de texto" (famílias inteiras numa coluna) para uma grade
    em linhas, 2 colunas em pé e 3 no celular deitado, igual à da janela. Isto **substitui a decisão 36** (pedido do
    dono); a lista fica igual à da janela. Famílias de alturas diferentes deixam um vazio embaixo da mais curta, e
    isso foi aceito. (`StatusPicker`)
48. **Celular deitado, título da lista:** só a alça arrasta para fechar; o título rola junto com a lista, para ela
    ganhar altura. Em pé, alça e título seguem arrastando. (`StatusBottomSheet`, `titleScrolls`)
49. **Apelido não é mais lembrado (revoga a R11):** o campo "Digitar" começa fechado em toda tela nova num aparelho sem
    mouse (só abre sozinho se já houver apelido), mesmo que o mestre o tenha aberto antes. A chave antiga do aparelho
    (`statusAliasTyping`) é apagada na primeira vez. O dono revogou a memória: cada status novo começa
    com o campo fechado, igual ao primeiro. (`AliasField`)
50. **Cancelar e Salvar com a mesma largura** no rodapé da edição, na folha e na janela, para os dois botões
    não destoarem um do outro. O rodapé da tela de aplicar não mudou: lá o botão principal ocupa o resto
    de propósito.
51. **Folha de status com a altura da folha da mesa atrás dela:** a folha de status nunca fica mais baixa que a folha
    (painel, cabeça do painel ou ficha) que está por trás, sem véu entre as duas, para o Voltar e o X caírem sobre o
    mapa e não por cima das barras de vida e stamina. Quando o conteúdo é curto sobra espaço vazio dentro da folha, e o
    dono preferiu isso. No celular deitado a folha fica sempre na altura máxima, para não pular entre lista, formulário
    e Confira; o rodapé desce ao pé da folha. Limites: não acompanha uma folha de trás que só se mexe sem mudar de
    tamanho, e o cartão do jogador não conta (ele não abre status). (`useBackSurfaceTop`, `data-table-surface`,
    `--status-back-top`)
52. **Confira e Tirar rolam na folha (revisão final):** no celular deitado (844 × 390) os dois passavam do pé da
    tela e o botão de baixo ficava fora de alcance (no Tirar, o Cancelar). Agora o corpo rola por dentro; o X do
    Confira fica fora do corpo (vaza acima da folha). O Cancelar do Tirar sem morte desce ao pé, como nas outras telas.
    (`ConfirmApplyStep`, `RemoveStatusDialog`)
53. **Frase "Não definida" ao lado do Quem vê (desfeito):** com a Intensidade na coluna de 160 px (formulário a
    partir de 600 px) a frase quebra em 3–5 linhas. Pô-la na largura do formulário por cima do fluxo foi tentado e
    desfeito, porque cobria a frase do Escolher, embaixo do Quem vê. Fica quebrando na coluna até a frase virar uma
    linha própria do formulário. (`IntensityStepper`)

54. **Régua da Intensidade no estilo escolhido (opção I) e teto 1000:** os números ficam numa roda deitada que
    anda com o dedo, com setinha e tracinho verdes no centro, faixa no fundo rebaixado com sombra interna e o
    número do centro em verde (o "—" de não definida também, por ser uma escolha válida); na faixa estreita
    (< 120 px) os vizinhos ficam mais perto. Os botões − e ＋ ficam neutros (os das opções E/I): o dono
    fica com eles por enquanto; a versão com − vermelho e ＋ verde está registrada como opção J. Caixa de 40 px nos dois modos. Vale para todos os campos numéricos
    (Intensidade, Penalidade, Vida ao voltar). A Intensidade ganhou teto 1000, só no front (o contrato não dá).
    Mockup (página única, opções A–J; a escolhida é a I): https://claude.ai/artifact/4NCN64KQqcE5CG6Ahyfx6h .
    (`NumberStepper`, `wheelLayout`, `INTENSITY_MAX`)
55. **Rodada 3 do dono (2026-12-10): sombra escura na linha de personagem.** O degradê marrom sobre a capa saiu; entra o
    sombreamento dos cards de personagem (`cardScrim`) deitado e curto: só garante a leitura até o fim do nick e da
    classe (o dono recusou a sombra até a metade da linha). `overlayDark` → `overlaySoft` em 165 px → transparente em
    225 px. (`gradients.cardScrimSide`, `CharacterRowCard`)
56. **Hover nas caixas "Recebe" e "Vê":** a caixa cresce e acende o halo dourado dos ícones do site, porque a caixa
    vazia não tem ícone dentro. Só com mouse. O "?" subiu 3 px. (`selfIconFx`, `ApplyToBox`, `FieldHelp`)
57. **Apelido numa faixa escura com "Digitar ⌄" / "Fechar ⌃":** a faixa (brown950, o próximo marrom abaixo da folha)
    mostra que rótulo, botão, campo e pílulas são um elemento só. "Fechar" recolhe sem apagar; recolhido com texto
    que não é pílula, o texto fica à vista numa linha (decisão minha: não esconder o que vai ser enviado). No
    computador o campo segue sempre aberto, dentro da faixa. (`AliasField`)

### Rodada de ajustes do dono (2026-12-11)

58. **Texto do apelido em 17 px, o tamanho do título do status.** O dono pediu o tamanho do título ou o do nome do
    apelido (as pílulas, 12,5 px). Escolha minha: o título, porque o apelido é o nome que aparece no lugar dele e
    abaixo de 16 px o iPhone dá zoom ao focar o campo. Trocar para o das pílulas é um número
    (`STATUS_TITLE_FONT_SIZE`). O texto recolhido usa o mesmo tamanho. (`AliasField`)
59. **Faixa do apelido com ritmo único:** 8 px entre rótulo, campo ou texto recolhido e pílulas (só o `row-gap`; o
    rótulo perdeu a margem que somava 16 px), respiro igual em cima e embaixo e altura de linha que cabe o "g" (no
    tablet ele era cortado pela borda de baixo).
60. **Régua: ao soltar vale o número do centro.** O valor entregue passou a ser o número arredondado que está no centro
    (antes era o truncado, e a roda corria para o vizinho). O tremor rápido do dedo ao sair da tela é desfeito: se nos
    últimos 60 ms o dedo andou menos de 12 px e a aceleração de velocidade fez a régua andar mais que o dedo, vale o
    número de antes. Decisão minha (2 rodadas de revisão): medir em pixels do dedo, não em casas da régua (a
    aceleração fazia um tremor de 9 px contar como gesto), e não desfazer um arrasto lento ainda andando ao soltar.
    Só o aparelho prova o "pulo" — validar no Tab S9 e no Moto.
61. **Botões − e ＋ crescem em degraus com a régua.** O dono viu o mockup (opções A–E), pediu "um pouco
    maior", manter o pequeno e deixou a forma comigo: degraus (opção D) por serem só CSS (container query, sem JS):
    42 px abaixo de 200 px de caixa, 60 px até 399, 68 px a partir de 400. Mockup:
    https://claude.ai/artifact/G4a8UL7gMAEc8nJScwG1yn
62. **Ficha × folha de status: quem abriu por último fica na frente.** As duas estavam na mesma camada e a de status
    vencia sempre. Abrir a ficha com uma tela de status aberta manda a status para trás (inerte: sem toque, Tab ou
    leitor de tela); fechar a ficha a traz de volta; abrir uma tela de status a põe na frente. A janela central do
    computador não muda (é modal). (`GameMasterPage`, `statusStack.ts`)

**Em aberto com o dono:** falta provar no
navegador (celular em pé, tablet em pé e celular deitado): o "?" e o anel verde, as três faixas, o respiro entre alça e
título no celular deitado, e o topo da folha de status em cada tela.

---

# Seção da F5 — para quem implementa

> Pronta para despachar em 2026-12-07. **Empilhada na F4** (PR #128, branch
> `feat/status-effects-apply-f4`), que ainda vai receber ajustes do tech lead: parta dela, e quando a
> F4 for mergeada, rebaseie no `main` e troque a base do PR **antes** de a branch da F4 ser apagada.
> O back já está pronto no `main` (PR #119 do back: L2, L4, L8, card de NPC, `characters` no histórico).

## Objetivo e limites

O **jogador sente** o que acontece com o próprio personagem, e **o histórico conta** os status. Fora
da F5: as barras de Vida e Stamina dos outros e "revelar barras" (esperam a visibilidade por jogador
do back); o "Ligado a"/`actionId` (decidido: não existe na tela); tudo do spec dos testes.

## O que entrega

1. **Destaque no jogador** — `destaque-v5.html`, fechado; regras e **textos aprovados** no prompt do
   PD, "Decisões por lugar", item 5 (vale inteiro, sem resumo):
   - **avisos** na pilha `StageNotices`, com a etiqueta do status, só do que ele vê; somem em 10 s
     ("Já pode agir": 6 s), todos com X, tocar segura o tempo; **"Sua ação saiu da fila" fica até
     fechar**; medidas do X e da pilha como lá;
   - **luz na borda do mapa** (só o canvas) ao ganhar status: uma vez, forte em ≈ 0,15 s, some em
     ≈ 3,2 s; cor da família, Debilitados na cor da aptidão; vermelho para dano (dano é só a luz,
     sem aviso);
   - **cadeado** vermelho no "Ação" enquanto um status impede agir; tocar mostra o motivo num balão
     e não abre o painel; **bloqueio parcial** (Preso) abre o painel com o Mover apagado e o motivo
     embaixo. Impedir antes, pelo que o front sabe dos status visíveis; o `blocked_by_status` do
     servidor é a exceção.
2. **Os motivos que o jogador não vê** (contrato `match-status-effects.md`):
   - **L2:** a recusa por status invisível já chega pronta ("Você não pode atacar devido a um status
     desconhecido."): mostrar a `message` como vem, **sem parsear**;
   - **L8:** `action_cancelled.blockedBy` traz os tipos que tiraram a ação (só os que ele vê): o aviso
     "Sua ação **X** saiu da fila porque você ficou atordoado." usa isso; sem `blockedBy`, o aviso diz
     só que a ação saiu da fila [PO];
   - **Controlado:** "Você está sendo controlado." ou, com o `controllerId` e o nome, "Você está sendo
     controlado por Fulano." (contrato §4).
3. **Nomes de NPC para o jogador:** a lista de participantes do REST **não traz mais NPC** ao
   jogador; o nome e o avatar de um NPC chegam pelo **`npc_cards`** do WS (`match-combat-ws.md`).
   Consumir o `npc_cards` e **conferir tudo o que, no jogador, lia NPC da lista REST** (balões,
   painel, fila, avisos). Um NPC sem card é "Desconhecido".
4. **Status no histórico** (`match-history.md`, "Efeitos de status no histórico"): os eventos
   `applied`/`edited`/`removed` em `turns[].statusEffects` e em `rounds[].events`, na ordem do
   horário, **sem dizer qual ação causou** [dono, 2026-12-04]; nomes e avatares por `characters`
   (o histórico já vem projetado para quem lê: **não filtrar no cliente**). A morte aparece no turno
   que a causou.
5. **Revelar** (só o mestre), **só em dois lugares** [dono, 2026-12-05]:
   - no **card do evento** do histórico de um status que a mesa não viu (`revealed: false`), e no
     turno escondido por um efeito (`concealedBy`), que mostra a marca de escondido e o "Revelar"
     daquele efeito [PO: o mesmo botão, no card do turno];
   - no **"Revelar?" ao tirar o Escondido** (a tela de tirar é da F4): depois de tirar, perguntar se
     revela o que ele fez escondido; "Sim" chama `POST …/status-effects/{id}/reveal`.
   Revelar é **para todos** e não se desfaz: a pergunta diz isso em uma linha. A diferença entre
   "Quem vê" e "Revelar" já está na ajuda da F4 e na doc de jogo; o card de Revelar usa a mesma
   ideia [dono].

## Leitura obrigatória

1. Esta seção, a "F5 — decidido" do começo deste arquivo e as "Respostas da implementação" da F4.
2. `2026-11-25-match-front-status-effects-po.md` §1 (a lista de leitura vale aqui; o **prompt do PD
   inteiro**) e o mockup `destaque-v5.html`.
3. `docs/dev/match/status-na-mesa.md` (F3) e `docs/dev/match/status-aplicar.md` (F4).
4. Fios: `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project/System_X_System/docs/dev/api/match-status-effects.md`
   (§6 bloqueios, `blocked_by_status`, `action_cancelled`; §4 Controlado), `match-combat-ws.md`
   (`npc_cards`) e `match-history.md` (status no histórico, Escondido, `characters`, `POST …/reveal`).
   **O contrato é a fonte da verdade do fio: o front não contorna lacuna; lista e para.**

## Como provar

- Mesa do `go run ./cmd/devseed`, **mestre e jogador**, contas do seed; nunca derrubar a aba logada do
  dono. O mestre aplica pela tela (F4).
- Casos: cada aviso (incluindo "saiu da fila" com e sem `blockedBy`, status invisível, Controlado com e
  sem nome); a luz em cada família, Debilitado por aptidão e dano; cadeado e o balão do motivo; Preso
  com o Mover apagado; NPC visto pela primeira vez, reconexão e NPC Escondido ("Desconhecido"); o
  histórico do mestre e do jogador; revelar pelo card e pelo "Revelar?" ao tirar o Escondido, e o
  jogador vendo depois o turno que antes não existia.
- Larguras: 390 × 844, 753 × 1200, 844 × 390, 1280 × 800, 1920 × 1080. Prints no PR; a luz por
  capturas no meio do movimento.
- O dono valida na mão só no fim de todas as fases: o que não for verificado vai listado no PR.

## Respostas da implementação (F5, 2026-12-07)

Decisões que o spec deixou em aberto, tomadas na implementação (plano:
`docs/superpowers/plans/2026-12-07-status-effects-front-f5.md`). Repetidas no PR, em "Decisões tomadas".
Doc de desenvolvimento: `docs/dev/match/status-destaque.md`.

**Regras decididas antes de implementar (R1–R21)**

1. **Quais personagens contam como "meus":** todos os personagens do jogador na partida valem para avisos e luz.
   Cadeado e bloqueio parcial valem só para o personagem com que ele está agindo agora. Com mais de um
   personagem, o aviso começa pelo nome em negrito ("**Gon:** Você está **preso**…"); com um só, sem nome.
2. **Quando avisa:** só quando chega a lista de status de um personagem dele e um efeito novo aparece (ou um some).
   Mudar só o número ou o apelido não avisa. Entrar na partida ou reconectar não avisa nem pisca a luz.
3. **Vários ganhos de uma vez** (Inconsciente traz Caído): um aviso só, com a frase do mais importante e a
   etiqueta de todos. Os que impedem de agir (morto, inconsciente, atordoado, atônito) vêm primeiro.
4. **Quando um status sai:** só avisa se o personagem voltou a poder agir: "Você não está mais {estado}. **Já pode
   agir.**" Os outros "saiu" não avisam.
5. **Tempos:** aviso de status 10 s; "Já pode agir" 6 s; "Sua ação saiu da fila" fica até fechar. Todos têm X.
   Com o mouse em cima ou o dedo encostado o tempo para; ao soltar, o aviso ganha o tempo inteiro de novo.
6. **Pilha:** o mais antigo em cima, depois dos avisos que já existiam. No máximo 4 avisos de status ao mesmo
   tempo; o 5º tira o mais antigo que some sozinho. Os que ficam até fechar nunca saem por isso.
7. **Medidas da pilha:** largura de 440 px no computador e 20 px de cada lado no celular; 12 px entre avisos;
   o X, que vaza 10 px, fica 4 px abaixo da pílula do relógio.
8. **Moldura do aviso:** borda de 1 px na cor do status; o aviso forte (fora de ação e o balão do cadeado) tem
   borda de 2 px no vermelho dos erros do site, fonte maior e a palavra do estado em negrito vermelho. "Já pode
   agir" é verde. "Saiu da fila" usa a cor do primeiro status que a causou.
9. **Luz na borda:** só o retângulo do mapa, por baixo dos avisos, do cartão e das barras. Pisca uma vez: sobe em
   0,15 s e some em 3,2 s. Dispara ao ganhar status (cor da família; Debilitado na cor da aptidão) e ao tomar
   dano em um personagem dele (vermelho). Dano é só a luz, sem aviso. Com "reduzir movimento" ligado no aparelho,
   não há pico: começa fraca e só some.
10. **Cadeado:** com o personagem em ação morto, inconsciente, atordoado ou atônito, o item "Ação" fica apagado
    com um cadeado vermelho. Tocar nele (ou no mapa, onde abriria o painel) mostra o motivo num balão e não abre o
    painel. Se o painel estava aberto, ele fecha e a ação que ele estava montando fica guardada; o "Enviar ação" fica cinza.
11. **Bloqueio parcial:** Preso (ou Paralisado sem movimento) apaga o Mover; Paralisado sem ataque apaga o botão
    Atacar. O motivo aparece embaixo, no texto de ajuda, e na explicação do botão. Uma ação montada que já tem a
    parte bloqueada não envia. Tocar em casa vazia do mapa não compõe movimento com o Mover bloqueado. Reações
    não são bloqueadas antes: o servidor as troca ou recusa.
12. **Recusa do servidor por causa de status:** a frase do servidor aparece como veio, sem o "Não foi
    possível declarar a ação:" na frente e sem destaque parcial em vermelho.
13. **"Sua ação saiu da fila":** o texto é "Sua ação **{Descrição}** saiu da fila porque você ficou {estados}."
    (sem "porque…" quando o servidor não diz os estados), com a primeira letra da descrição **maiúscula**, como no
    mockup. Quando o próprio jogador cancela, não há aviso: a mesa lembra que ele mesmo pediu e ignora a
    resposta do servidor; se o servidor recusar o pedido, a lembrança é apagada.
14. **Nomes de NPC para o jogador:** vêm só do que o servidor manda ao jogador sobre os NPCs que ele percebe. A ordem de busca é: participantes da partida, esses dados do servidor, fichas da campanha, paredes, e por fim **"Desconhecido"** (no lugar do "?" de antes). O rosto do NPC no mapa e no painel também vem
    do card. A lista de Personagens do jogador mostra os dele e os que aparecem nas barras; NPC sem card entra como
    "Desconhecido", com o selo NPC e o avatar padrão.
15. **Controlado:** "Você está sendo **controlado** por {nome}." só se o nome é conhecido; senão, "Você está sendo
    **controlado**." Controlar a si mesmo usa a segunda forma.
16. **Histórico, onde fica:** status fora de turno viram uma linha própria (visual do card do mestre); os de dentro
    do turno entram como detalhes do card do turno, na ordem do horário. A tela não diz qual ação causou.
17. **Histórico, texto:** "{Nome} ficou {estado}.", "{Rótulo} de {Nome} mudou.", "{Nome} não está mais {estado}.";
    Morto: "{Nome} morreu." e "{Nome} voltou à vida."; com número ou apelido: " (Atordoado 2 · Em choque)". O nome
    vem primeiro do próprio histórico, depois do que a mesa já conhece.
18. **Revelar no histórico (só o mestre):** "Revelar" no evento que a mesa não viu; "revelado" miúdo no que já foi.
    O turno escondido ganha a marca "Escondido" e um "Revelar" por efeito (com mais de um: "Revelar {Nome}"). Morto
    nunca oferece revelar (é público).
19. **Revelar pede confirmação** nos dois lugares: "Revelar para todos?", "Todos passam a ver isso no histórico,
    inclusive quem não estava vendo. Não se desfaz.", botões "Revelar" e "Cancelar". Enquanto envia, "Revelando…"
    e os botões ficam travados; se o servidor recusar, a explicação dele aparece no diálogo; dando certo, fecha e
    o histórico é relido.
20. **"Revelar?" ao tirar o Escondido:** depois de tirar, a mesa do mestre pergunta "Revelar o que {Nome} fez
    escondido?" com "Revelar" e "Agora não".
21. **O histórico se atualiza** também quando muda um status (nas duas telas). O jogador só vê o que o mestre revelou na
    próxima vez que o histórico se atualizar: não há aviso de revelação.

**O que o plano não fechou e foi decidido ao implementar**

22. **Verde do "Já pode agir":** o verde do botão de confirmar do site. Trocar é uma linha.
23. **Vermelho dos avisos fortes:** o mesmo dos erros do site (a borda do quadro de erro). O vermelho mais claro
    do combate foi recusado, como já estava dito.
24. **Sem sombra nos avisos:** os avisos que já existiam não têm; o mockup tem. Ficou sem, igual aos vizinhos.
    Se o PD pedir, é uma linha.
25. **Prefixo do nome nos avisos fortes:** o nome ("Gon:") também fica em negrito vermelho, porque o aviso forte
    põe todo negrito em vermelho.
26. **Se os 4 avisos da pilha já são dos que ficam até fechar,** o 5º entra assim mesmo; nada que fica é descartado.
27. **Dois personagens dele mudam ao mesmo tempo:** um aviso por personagem, e a luz é uma só (a do último).
28. **Ganho e dano no mesmo instante:** a luz do dano vence (não dá para saber qual veio primeiro).
29. **Reduzir movimento** é lido na hora em que a luz dispara; a subida de 0,15 s é linear e só a descida usa a curva.
30. **Aproximação com o Mover bloqueado:** tocar num alvo longe ligaria a aproximação automática, que não pode
    sair com o Mover apagado. A mesa troca por "ataca de onde está" enquanto o Mover estiver bloqueado, e o envio
    funciona sem mover. É uma troca pequena, se o PO não quiser.
31. **Casa vazia com o Mover bloqueado** ainda abre o painel (só não muda a ação que ele estava montando): o texto de ajuda mostra o motivo.
32. **Duas linhas de ajuda no painel de montar a ação:** o motivo do status fica acima do texto de ajuda de sempre; o
    texto de ajuda da ação ainda vazia deixa de mandar tocar no que está bloqueado.
33. **Item "Ação" bloqueado com o balão aberto** fica "pressionado", como o mockup. Com a aba da Ficha aberta
    no painel (colunas), um bloqueio que chega não fecha o painel.
34. **Palavras genéricas para sentido e debilitado** nos avisos de "saiu da fila" ("com um sentido afetado",
    "debilitado"): o servidor só manda tipos que impedem agir, então quase nunca aparecem.
35. **Detalhes de cópia onde a tabela deixava aberto:** Lesionado lista Ataque, Defesa, Movimento e Esquiva nessa
    ordem; Paralisado lista na ordem que o servidor manda; Compelido fecha com ponto se a conduta não termina em
    pontuação; sem número (vida por rodada, redução do Lento) o aviso fica sem a parte do número.
36. **Aviso "saiu da fila":** o aviso fica na pilha até fechar, e fechar também apaga a lembrança do cancelamento.
37. **Reconectar apaga a lembrança dos cancelamentos pedidos:** a resposta da conexão anterior nunca chega.
38. **Cadeado e balão:** o balão fica por cima da navegação e dos véus e abaixo da gaveta; fecha no X, tocando
    fora e na tecla Esc; tocar no item "Ação" alterna. Tocar numa peça do mapa com o balão aberto fecha e reabre.
39. **Diálogo "Revelar" não usa o de confirmação do site:** aquele só tem texto e dois botões, sem título, sem
    "Revelando…" e sem lugar para o erro. Montei com o mesmo formato dos outros diálogos da mesa, com o quadro de
    erro do site e o botão de confirmar sem cor de perigo.
40. **Cancelar enquanto o "Tirando…" está pendente** descarta a pergunta "Revelar?": se a remoção chegar depois, a
    tela já não existe e a pergunta não abre. Recusa do servidor também não pergunta.
41. **"Revelar {Nome}"** só aparece quando o turno tem 2 ou mais efeitos escondidos; com um só, "Revelar". Dois
    Escondidos do mesmo personagem têm o mesmo rótulo.
42. **"revelado" miúdo** aparece sempre que o evento já foi revelado, independentemente de ser público.
43. **Mestre recalcula o histórico quando o status muda** (para achar o dono de um status escondido, usa também os status atuais da mesa).
44. **Personagem de outro jogador visto antes de a lista de participantes se atualizar** aparece como "Desconhecido" com o
    selo NPC até a lista de participantes ser atualizada (limite conhecido).
45. **O aviso "Sua ação saiu da fila" some quando o mestre desfaz.** Se o mestre tira o status e devolve as ações
    canceladas, a ação volta para as declaradas e o aviso dela sai da tela sozinho (também numa reconexão, se a
    ação já está de volta). Avisos de outras ações ficam.
46. **Dica de "fora do alcance" com o deslocamento bloqueado.** Para abrir, fechar ou arrombar uma parede longe, a
    dica normal manda ligar Mover ou escolher um destino. Se o jogador está sem poder se deslocar (preso, por
    exemplo), isso não adianta: a dica diz só "{Alvo} está fora do alcance.". O aviso miúdo de distância na seção
    do alvo ("está a N espaços — ligue Mover…" e "escolha um destino no mapa…") também some nesse caso; o "ataque à
    distância" continua, porque não precisa de Mover. A dica de "escolha um destino" (rascunho sem destino) segue
    como estava, à espera do PO.

**Cópia nova para o PD conferir** (o resto veio do mockup ou do prompt do PD):

- Avisos de ganho: "Você **não consegue ouvir**. Seus testes de audição falham."; "Você **perdeu o {olfato/paladar/
  tato}**. Seus testes de {…} falham."; "{Sua/Seu} **{visão/audição/olfato/tato/paladar} está {prejudicada/
  prejudicado}**. Seus testes de {…} ficam mais difíceis."; "Você está **{queimando/congelando/envenenado}**.
  Perde {n} de vida por rodada."; "Você está **{atônito/inconsciente}**. Não pode agir nem reagir enquanto durar.";
  "Você **morreu**. Não pode agir nem reagir."; "Você está **paralisado**. Não consegue {atacar, defender, se mover
  e esquivar}."; "Você está **lesionado**. {Ataque inutilizado; defesa machucada}."; "Você está **lento**. Seu
  movimento perde {n} de velocidade."; "Você está **sem ar**."; "Você está **no ar**. Não muda a trajetória; sem
  esquiva por reflexo e sem escapar."; "Sua **guarda está aberta**. Sem esquiva por reflexo e sem repelir até a
  batalha acabar."; "Você está **escondido**. Quem não te percebeu não te vê."; o " Não dá para resistir." do
  Compelido irresistível.
- Motivos do bloqueio parcial: "Você está **preso** e não pode se deslocar."; "Você está **paralisado** e não pode
  se mover."; "Você está **paralisado** e não pode atacar."
- Balão do cadeado para os outros estados ("Você está **{estado}** e não pode agir nem reagir enquanto durar."; só
  o atordoado era aprovado) e para morto ("Você está **morto** e não pode agir nem reagir.").
- O nome "Desconhecido" no lugar do "?" para NPC sem card.
- Formas genéricas das palavras de estado: "com um sentido afetado", "debilitado" (item 34).

**Perguntas para o PO**

- a) **Botão bloqueado que já estava ligado não desliga.** Se o jogador montou "Mover" e depois ficou Preso (ou
  montou "Atacar" e ficou Paralisado), o botão apagado ignora o toque e a ação montada não envia; só o "Limpar"
  zera tudo. Devemos deixar o jogador desligar só aquela parte?
- b) **Com Paralisado em ataque, tocar num personagem no mapa ainda compõe um ataque que não pode ser enviado.** O
  item 11 só pedia a casa vazia, então ficou como está, para o PO decidir (não fechei por simetria): o toque no
  personagem deve abrir o motivo, não compor, ou seguir como está?
- c) **Jogador com mais de um personagem e o que está agindo agora ficou fora de ação (atordoado, inconsciente…):**
  hoje o item Ação, o mapa e a reação só abrem o balão do cadeado, e o painel onde se escolhe "Agindo como" não
  abre. O único jeito de trocar é tocar no outro personagem na lista de Personagens. O balão também não diz qual
  personagem está travado (os avisos dizem). O balão deve oferecer a troca de personagem? E deve levar o nome?
  Deixei como está até você decidir.

**Respostas do dono (2026-12-08 a 2026-12-11)**

- a) **Sim**: o jogador desliga só a parte bloqueada que já estava ligada. Preso segue apagando o Mover, mas
  o Mover já ligado aceita o toque de desligar. Implementado nesta F5.
- b) **Não é problema**: a mente do Paralisado funciona, então ele monta a ação ("pensa") e só não a
  concretiza; saindo a paralisia, envia sem montar de novo. Consequência confirmada: Paralisado (movimento ou
  ataque) **não apaga** Mover nem Atacar; o painel abre, compõe pelo mapa e o **Enviar trava** enquanto o
  rascunho tiver a parte paralisada, com o motivo na linha de dica. O cadeado (painel não abre) fica só para o
  que trava a mente: Atordoado, Atônito, Inconsciente, Morto. Implementado nesta F5.
- c) **Fica como está** por enquanto (é o jogador que controla mais de um personagem; troca pela lista de
  Personagens).
- **Revelar sem aviso ao vivo** (achado na revisão, 2026-12-10): o `POST …/reveal` não manda nada pelo WS
  (contrato `match-history.md`), então o card revelado só aparece aos outros na próxima novidade da mesa ou ao
  recarregar. O status em si sempre chega ao vivo. **Fica como está por enquanto** [dono]; se mudar, o back
  manda um aviso ao revelar (contrato primeiro) e o front rebusca o histórico nele.
