# Testes de perícia na mesa (front): notas da sessão de Product Design

> Notas de trabalho, gravadas a cada decisão. O spec que o implementador lê é
> `2026-12-26-match-front-skill-tests-po.md`; os mockups ficam em `2026-12-26-match-front-skill-tests-mockups/`.
> Marcação: **[dono]** decidido pelo dono · **[PD]** proposta desta sessão, sem objeção.

## Auditoria (2026-12-26, `origin/main` do front contra `origin/main` do back; só leitura de código)

O formulário de status (`src/features/match/status/statusForm.ts`) ainda manda a forma anterior à fase 3 do back:

| Status | O front manda | O servidor |
|---|---|---|
| Debilitado, sentido prejudicado | `disadvantage: true/false` | recusa (`invalid_payload`: agora são níveis, 0 a 10) |
| Lento | `penalty` | recusa (agora `disadvantage`, 1 a 10) |
| Congelando | `hpPerRound` | recusa (pede `intensity` 1 a 5 ou `cold`) |
| Sangrando, Queimando, Envenenado | `hpPerRound` | ignora o campo e usa `intensity: 10`; editar também volta para 10 |

Mensagens que o servidor já manda e o front descarta (`COMBAT_TYPES` em `useMatchWs.ts`): `clock_jump_preview`,
`clock_rewind_question`, `dying_warning`, `character_dying`, `automatic_tests`, `skill_test_batch_updated`,
`action_chain_updated`, `feint_perceived`, `reaction_configuring`, `reaction_options_updated`, `feint_guards_updated`.
Com a prévia descartada, avançar o relógio quando alguém perderia Vida não faz nada e não avisa.

No histórico, `kind` desconhecido some sem quebrar a aba.

## Fases do front [dono, 2026-12-26]

1. **Status e relógio em dia**: os formulários na forma nova, Preso por coisa ou por alguém, as saídas, Congelando,
   a prévia do salto, a pergunta do recuo e o aviso "morrendo".
2. **Teste pedido pelo mestre**: pedir, rolar, trocar a perícia, concluir. Cria o card de teste, usado também pelos
   testes automáticos.
3. **Testes na ação**: o jogador monta e ordena, o mestre ajusta; CD oculta; tratar um status e sair do Preso por coisa.
4. **Reação**: testes na reação, "configurando a reação", repelir e contra-ataque com o painel preenchido.
5. **Agarrar e golpe carregado**: agarrar, esmagar, sair, soltar, Carga, o dano que volta no soco.
6. **Finta**: alvo único, sequência, a Guarda aberta que só o alvo vê.

Cada fase leva a sua parte do histórico. Fora: o redesenho do movimento e a percepção (fase 5 do back).

## Lacunas para a PO

- **L1 (fase 5 do front):** o limite da Carga ("valor de Carga + 10") desconta as penalidades de status, inclusive de um
  status que o jogador não vê. Se a tela mostrar o limite da ficha, a recusa do servidor denuncia o status escondido.
  Adiada pelo dono para a hora da fase 5 (2026-12-26).
- **L2 (fase 2 do front, 2026-12-30):** o dono quer ver, no resultado do jogador, o número que se somou aos dados (9 + 8 + 5 = 22). O
  contrato manda a ele só `dice` e `total` e proíbe deduzir o que não veio. Pedido: um campo no teste do jogador com o que de fato
  somou (perícia mais modificadores), ausente quando não há `total` ou `dice`. Ele já chega nesse número com total menos dados; só no
  erro crítico, pela metade arredondada, fica um ponto de dúvida. A decidir pela PO: se uma penalidade de um status que ele não vê
  pode aparecer assim (ficha 9, tela 6).
- **L3 (fase 2 do front, 2026-12-30):** o jogador não fica sabendo que foi o teste que tirou a Vida dele. Ao vivo, o dono do personagem recebe
  `character_hp_changed`, sem a causa; no histórico relido a perda some, porque `consequence` é só do mestre. Sugestão: mandar ao dono do personagem o
  dano final no teste dele, ao vivo e no histórico.

## Fase 1, parte A: os formulários de status (proposta de 2026-12-26; aprovada em 2026-12-28)

- **Dois nomes para dois números** [PD]: Paralisado, Atônito e Atordoado passam de "Intensidade" para "Pontos para sair"
  (o nome da regra viva desde 2026-12-19); Sangrando, Queimando e Envenenado ficam com "Intensidade", começando em 10, com
  a ajuda "10 tira 1 de Vida por round".
- **Desvantagem vira número** (níveis, até 10) em Debilitado, sentido prejudicado e Lento; no Lesionado, um por parte.
- **Reaplicar soma** (Sangrando, Queimando, Envenenado, Atordoado): deixam de aparecer como "já aplicado"; a tela mostra
  quanto a pessoa tem e quanto fica. Para quem já tem, apelido e "Quem vê" do pedido são ignorados pelo servidor.
- **Preso por algo ou por alguém:** algo → a CD (em branco, número ou dados) e quem a vê; alguém → quem segura.
- **"O Caído vem junto"**, já marcado, no Inconsciente. Compelido com o campo "O que ele é obrigado a fazer".
- **Pergunta em aberto:** campos que têm padrão ficam recolhidos numa linha que diz o padrão (recomendado) ou todos à mostra?

### Respostas do dono (2026-12-26) à parte A

- **"Pontos para sair" recusado** como nome na tela [dono]; o nome do campo está em conversa (proposta: "Intensidade" nos dois
  grupos, "CD" só no Preso por algo).
- **"Conduta" fica** com este nome [dono]. Substitui, na tela, o "O que ele é obrigado a fazer" de 2026-12-14.
- **Todo campo que não se explica sozinho ganha o "?"** com a explicação [dono]: vale por campo, não só por status.
- **Campos com padrão ficam recolhidos** numa linha que diz o padrão [dono]; **no computador ficam abertos** [dono]. O visual se
  refina no mockup.
- As outras ideias da parte A: aprovadas [dono].

### Segunda rodada de respostas (dono, 2026-12-26)

- **O "?" não vai em todos os campos** [dono]: fica fora de Desvantagem, Penalidade e CD. Os demais se decidem no mockup.
- **Nome do número que desce, em aberto:** o dono aceitou "Intensidade" por ora e levantou **"CDV" (Classe de Dificuldade
  Variável)**, com "CD" só para valor fixo e o conceito explicado nas regras da partida. O mockup mostra os dois.
  Pontos a pesar [PD]: no Sangrando, Queimando e Envenenado o número também tira Vida; a CD já pode ser sorteada com dados,
  e "variável" pode soar como isso.
- **Destino do documento** [dono deixou a critério do PD]: o spec vai direto ao Tech Lead; a lista de regras a mudar (nomes,
  conceito de CDV se vingar) vai à PO.

### Para a PO (regras vivas a atualizar)

- `docs/game/tempo.md` (dono, 2026-12-28): ao recuar sobre Vida perdida, o mestre devolve ou cancela (sai o "Não devolveu"); sai
  também o "tornar pública a mensagem" de quem está morrendo. O back pode manter os campos sem uso.
- `docs/game/combate/efeitos-de-status.md`: "Pontos para sair" passa a **"Pontos para se recuperar"** (dono, 2026-12-28; só
  o nome muda, a Intensidade segue como está); "Conduta" fica (cai o "O que ele
  é obrigado a fazer"); o "?" é por campo, não por status (fecha a conversa "O botão ? nos status mais complexos").
  No Congelando, as tabelas abrem em "Ver tabela", não no "?" (dono, 2026-12-29).

### Mockup `f1-status-v1.html` (2026-12-26), feito com os componentes reais do site

Decisões do desenho [PD], para o dono confirmar:
- O "?" fica em Intensidade/CDV, Conduta, Irresistível e Quem vê.
- "Como sai": "Quando a causa passar", "Sozinho, com testes" (abre o número e o teste, padrão Tenacidade), "Só com tratamento".
- Preso: "Alguma coisa" (CD "A definir", "Número" ou "Rolar dados"; "Quem vê a CD": Todos, Todos após a tentativa, Só o
  mestre) ou "Alguém" (lista de quem segura).
- Somar: some o Apelido e o "Quem vê" (o servidor os ignora); o botão diz "Somar em Fulano".
- A família "Ar" vira "Sobrevivência" e recebe o Congelando, na cor da família (regra de 2026-12-19).
- Em aberto: Intensidade ou CDV; tablet em pé recolhido ou aberto. Congelando tem tela própria, ainda por combinar.

### Rodada 3 (2026-12-28): retorno do dono ao v1, e mockup `f1-status-v2.html`

Decidido pelo dono:
- Rótulos: "CD (Classe de Dificuldade)" para o número fixo e "CDV (Classe de Dificuldade Variável)" para o que desce. Sem
  quebra de linha: na meia coluna vira "CDV (CD Variável)". O "?" explica por extenso. Intensidade × CDV ainda vai ao
  designer: manter o texto num lugar só, fácil de trocar. O parêntese usa o estilo do "(opcional)".
- "Como sai": "Com testes", "Com tratamento". A terceira, "Fim da causa", é proposta [PD].
- "Alguma coisa" vira "Algo". "CD para sair" vira "CD para se recuperar" (o PD sugeriu "se soltar" no Preso; em aberto).
- Tablet em pé: campos abertos, como no computador. Só o celular recolhe.
- "Quem segura": caixa que abre a lista, como "Aplicar em".
- Somar: o mestre edita o apelido e quem vê na mesma tela (regra com a PO, pergunta 2).
- Lesionado: número só em Machucado (regra com a PO, pergunta 1).
- CD em dados: escolher vários, de tipos diferentes; rolar, ver, rolar de novo ou ajustar à mão (PO, pergunta 3).

Desenho [PD]:
- A seta do seletor de Teste e a dos campos recolhidos têm 42 × 32 px, a mesma do "Aplicar em"; o botão não cresce.
- "A definir" vira "Definir depois", com a frase do que acontece até lá. "Quem vê a CD" só aparece quando há CD.
- Anulado: somem Desvantagem e Penalidade (o servidor recusa as duas); "Como sai" fica.
- Dados: tocar no tipo põe na mesa; tocar no dado da mesa tira; "Limpar" esvazia; até 10 (limite do contrato). Mexer nos
  dados depois de rolar apaga o resultado. O resultado cai no seletor de número, que é a CD e aceita ajuste. Com "Dados"
  aberto e nada rolado, "Aplicar" fica desativado. A tela rola e manda `difficulty: { value }`. O mesmo componente serve
  às CDs das fases 2 e 3. O desenho dos dados é provisório (o designer pode trocar).
- "Quem segura" é escolha única: escolher fecha a caixa; sem escolha, "Aplicar" fica desativado. O próprio preso não
  entra na lista. A mesma caixa vale para "Quem controla" (Controlado), que hoje mostra a lista inteira.
- Somar em vários, com apelidos ou listas diferentes: o campo não mexido mantém o de cada um (a PO confirmou na rodada 5).
- O "?" do primeiro campo não pode ser cortado pelo topo da área que rola.
- Medido no protótipo: todos os rótulos cabem em uma linha a 360 px.
- As perguntas à PO estão em `2026-12-26-match-front-skill-tests-prompt-po-1.md`.

### Rodada 4 (2026-12-28): retorno do dono ao v2, e mockup `f1-status-v3.html`

Decidido pelo dono:
- "CD para se soltar" no Preso. "Para se recuperar" sai: nenhum outro status tem CD fixa (os demais usam CDV).
- O mestre pode aplicar sem rolar os dados.
- A seta do Teste usa o tamanho das de Penalidade e Como sai.
- O rodapé marrom do Aplicar sai. A escolha entre botão flutuante e botão no fim ficou com o PD.
- O nome que junta Desvantagem e Penalidade e o que o Anulado pesa vão à PO; as telas mudam na versão seguinte.

Desenho [PD]:
- **Botão no fim do conteúdo, em todas as telas** (folha e janela; aplicar, editar, Confira). Flutuante recusado: cobriria
  os campos, e no fim ele vem logo depois de "Aplicar em". O erro do servidor aparece junto dele. No computador, Cancelar e
  Aplicar ficam no fim da coluna do formulário; sem status escolhido, não há botão.
- **Tudo rola, inclusive o título** (hoje só no celular deitado); ficam fixos o Voltar e o X, e uma linha aparece embaixo
  deles depois de rolar. O conteúdo vai até a borda de baixo, sem a faixa de 14 px. A barra só aparece quando não cabe.
  Nas versões 1 e 2 ela não saiu porque a captura a escondia.
- **Dados:** o Aplicar nunca trava por causa deles. Mesa vazia = "Definir depois". Dados sem rolar: o botão vira "Rolar e
  aplicar em Fulano" e manda `difficulty: { dice }`; o servidor rola uma vez, a mesma CD para todos os que recebem. Rolado
  na tela: `{ value }`. "Quem vê a CD" aparece assim que há um dado na mesa. No limite de 10, os tipos ficam desativados.
  A linha dos escolhidos só quebra entre um dado e outro.
- **CDV e Teste** ficam um embaixo do outro no celular: lado a lado, "Autoconhecimento" e "Força de Vontade" batiam na
  seta. Assim o rótulo da CDV também cabe por extenso.
- A seta do Teste já tinha 42 × 32 px na v2; parecia maior por estar a 2 px da borda. Agora fica a 10 px, como as outras.

Link do v3: https://claude.ai/artifact/TwRSpoBggBTEo4GNZSYcSb

### Rodada 5 (2026-12-28): retorno do dono ao v3, respostas da PO, e mockup `f1-status-v4.html`

Respostas da PO (valem como regra):
1. **Lesionado, Inutilizada:** a tela não pede número. Pesa 3 níveis, ou os que tinha quando Machucada, se eram mais (1 → 3;
   5 → 5); conta quando o mestre deixa a ação passar. **Muda o back** numa próxima sessão.
2. **Somar:** o mestre troca o apelido e quem vê; o campo não mexido fica como está em cada personagem; a soma automática não
   mexe neles. **Muda o back** numa próxima sessão. O front não faz soma + edição para contornar.
3. **CD em dados:** valem os dois caminhos (rolar na tela e mandar `{ value }`, ou mandar `{ dice }` e o servidor rolar), também
   na CD do teste pedido e do teste dentro da ação.
4. **Anulado:** falha automática só nos testes do próprio sentido. Visão anulada: 1 de desvantagem em ataque, defesa e
   esquiva. Equilíbrio anulado: nesses três e no movimento. O mestre não escolhe, e a tela avisa.
5. O grupo de Desvantagem e Penalidade chama **"Peso nos testes"** ("Efeito" se confunde com efeito de status).
6. **Sem CDV.** Nomes: "CD para se soltar", "Pontos para sair" e "Intensidade", com o "?" explicando.

Decidido pelo dono:
- No máximo **8 dados**, em uma linha só no celular, justificada quando cheia; também no computador e no tablet.
- Texto ao lado da CD: "(o resultado que saiu nos dados; ajuste se quiser)".
- "Definir depois": **"Ele fica preso até você definir a CD ou tirar o status."**
- "Quem vê a CD": a opção do meio é **"Todos, depois do teste"**.
- Diminuir um pouco as setas de abrir. O tamanho sai do controle no fim do v4.

Desenho [PD]:
- **Dados:** 8 lugares fixos na largura da mesa; o dado cresce com a tela até 60 px (cerca de 38 no celular, 31 a 360 px, 50 no
  computador, 60 no tablet). Com menos de 8, ocupam os primeiros lugares sem mudar de tamanho. O contrato aceita 10; o limite
  de 8 é só da tela, e um status que já venha com 9 ou 10 dados mostra todos (quebra a linha).
- **Peso nos testes:** no celular, duas linhas (nome à esquerda, seletor à direita, como no Lesionado); no tablet e no
  computador, lado a lado. A Penalidade não fica mais recolhida no celular: ocupa a mesma altura. Vale para sentidos e
  Debilitado. O Lento tem um campo só e fica "Desvantagem".
- **Anulado:** no lugar dos seletores, "Testes de visão: falham sozinhos." e "Ataque, defesa e esquiva: 1 de desvantagem."
  (no equilíbrio, também o movimento; nos outros sentidos, só a primeira linha).
- **Inutilizado:** "Desvantagem: 3, se você deixar a ação passar" (na edição, o maior entre 3 e o que tinha).
- "Definir depois" só existe no Preso por algo, então a frase específica serve. Com vários personagens: "Eles ficam presos até
  você definir a CD ou tirar o status."
- **Setas:** hoje todas têm 42 × 32 px nos três aparelhos (Como sai, Teste, CD do Preso, Aplicar em); a de "Digitar" tem 26 px e
  não muda. Sugestão: 36 × 27 px, alinhadas à direita. A área de toque não diminui. Nas caixas que abrem com lista, a coluna
  das marcações acompanha o centro da seta.

Link do v4: https://claude.ai/artifact/6snZxjPhPigEawFW5wC3ww

### Rodada 6 (2026-12-28): retorno do dono ao v4, e mockup `f1-status-v5.html`

Onde esta rodada difere das anteriores, vale esta.

Decidido pelo dono:
- **Desvantagem e Penalidade lado a lado**, nesta ordem, nos três aparelhos.
- **Campo que aberto ocupa quase a mesma altura não fica recolhido**, em qualquer tela.
- **"Pontos para se recuperar"**, por não ser a Intensidade. Conferido nas regras: são números diferentes, e nenhum status tem
  os dois. Pontos: Atordoado, Paralisado, Atônito, e sentido e Debilitado que saem com testes. Intensidade: Sangrando,
  Queimando, Envenenado (e o frio do Congelando).
- **Setas de abrir: 36 × 27 px, alinhadas à direita, nos três aparelhos.** A de "Digitar" fica com 26 px.
- Pontos e Teste um embaixo do outro no celular: confirmado.

Desenho [PD]:
- **Nenhum campo do formulário fica recolhido no celular.** Medido a 427 px, recolher economizava 20 px em "Como sai" e 37 px
  na CD do Preso. Com os valores padrão, a Visão prejudicada cabe sem rolar até em 360 × 740 px. As telas ficam
  iguais nos três aparelhos, e a linha recolhida (título + valor + seta) não precisa ser construída.
- **O rótulo "Peso nos testes" sai de cima dos dois campos**: cada um já diz o que é. O nome fica só no aviso do Anulado, onde os
  dois somem, e é o nome a usar sempre que a tela falar dos dois juntos.

Link do v5: https://claude.ai/artifact/C9JLdJWQrriZrUmA36gKRz

**v5 aprovado pelo dono em 2026-12-28.** A parte A está fechada.

## Entrega (recomendação do PD, 2026-12-28)

Despachar **por fase**: fechar a fase 1 inteira (faltam relógio e Congelando), escrever a seção dela no spec e despachar; a
implementação corre enquanto se desenha a fase 2. Não despachar a parte A sozinha: o Congelando mexe no mesmo formulário. As
duas mudanças do back (peso da Inutilizada; apelido e quem vê ao somar) podem ir antes.

## Fase 1, parte B: o relógio (proposta de 2026-12-28; aprovada em 2026-12-29)

Hoje o front descarta as quatro mensagens: o avanço que tiraria Vida não acontece e a tela não diz nada.

- **Avançar e alguém perderia Vida** [PD]: janela por cima, só para o mestre, com o trecho (de, até) e cada personagem: quanto
  perde, com quanto fica, "Morre", quais status saem. Quem morre vem primeiro. "Voltar" e "Avançar" (na troca de cena ou de mapa,
  o botão diz a troca). A mesma janela serve às quatro origens (`adjust_clock`, `set_clock`, `change_scene`, `change_map`).
  Se a conta ficou velha (`clock_preview_stale`, ou `invalid_payload` da prévia trocada), o front pede de novo sozinho, sem
  `confirmPreview`, e mostra a conta nova dizendo que a situação mudou.
- **Voltar sobre um trecho que tirou Vida** [PD]: a mesma janela, com quanto volta a cada um e quem volta a viver. Saídas:
  "Devolver a Vida" (avançar de novo tira Vida de novo, com dados novos), "Só voltar o relógio" (esse trecho não tira Vida
  outra vez) e Cancelar.
- **Tempo real parado 1 segundo antes de uma morte** [PD]: aviso no topo que fica até o tempo voltar a andar (não some em 6 s),
  sem travar a tela. Diz quem morre no próximo segundo. "Avisar os jogadores" (`announce_dying`, chega a quem enxerga o
  personagem) e "Continuar" (▶, a morte entra). Volta na reconexão por `match_full_state.dyingWarning`.
- **Jogadores** [PD]: "O tempo parou, esperando o mestre."; depois do anúncio, "Fulano está morrendo." como aviso comum (6 s; o
  servidor não guarda essa mensagem).

### Relógio, rodada 1 (2026-12-28): resposta do dono, e mockup `f1-relogio-v1.html`

Onde difere da proposta acima, vale esta.

Decidido pelo dono:
- **Voltar no tempo tem duas saídas:** volta e devolve (`refundHp: true`), ou cancela. "Só voltar o relógio" (`refundHp: false`) sai
  da tela. O contrato não muda.
- **Aviso de morte sem travar a mesa.** "Avisar os jogadores" sai: o front não usa `announce_dying` nem `character_dying`. O mestre
  continua o tempo ou muda antes o que quiser.
- A entrega por fase e o resto da proposta: de acordo.

Desenho [PD]:
- **Janela no centro em todos os aparelhos**, como as outras do relógio (salto longo, hora inicial, encerrar), por cima de
  qualquer diálogo aberto (troca de cena ou de mapa). A lista rola por dentro; título e botões ficam à vista.
- **O botão que desiste diz "Cancelar"**, e o que confirma leva o tamanho ("Avançar 1 min", "Voltar 1 min"): "Voltar", aqui, é
  voltar no tempo. O `LongSkipConfirm`, que hoje usa "Voltar" para desistir, muda junto.
- Ordem da lista: quem morre, depois quem perde mais Vida, por último quem só tem status saindo. `hpLost: 0` com `dies: true`
  é "Morre de frio", sem números. O trecho em dias diferentes mostra a data.
- O avanço de mais de 2 dias pergunta primeiro pelos dias de treino (já existe) e depois mostra a conta.
- Na janela de voltar: "Os status que já saíram e as ações canceladas não voltam."
- **Aviso de morte:** diz o que aconteceu ("O tempo real parou 1 segundo antes de Capanga morrer."), e não o que vai acontecer,
  porque o servidor não retira o aviso se o mestre salvar o personagem. Por isso tem X. "Continuar" manda `play_clock`. Não
  some sozinho; some com `play_clock`, ajuste ou troca de cena. Substitui o "O tempo real pausou" daquele momento.
- **Jogadores** (`reason: "awaitingMaster"`): "O tempo parou, esperando o mestre.", aviso comum. Para o mestre esse motivo é
  silencioso: a janela já está na frente. Depois de responder, o tempo real continua parado até ele ligar.
- No histórico, `dying` (mestre): "O tempo real parou antes de uma morte"; `awaitingMaster`: "O tempo real parou, esperando o mestre".

Link: https://claude.ai/artifact/WSpD8621dJfPLDmFzu7a9m

**Voltar no tempo, fechado (dono, 2026-12-29):** segue a regra de hoje. Volta a Vida e quem morreu; não voltam os status que
saíram, os pontos, os testes nem as ações canceladas. Desfazer tudo fica para depois.

### Relógio, rodada 2 (2026-12-29): o botão "Continuar" no aviso de morte

O dono aprovou o resto do v1 e perguntou se um botão no aviso é um bom caminho. Avaliação [PD], **aceita por ele no mesmo dia**:
- Contra: o `play_clock` dali cobra o segundo e **mata**, e "Continuar" não diz isso; o aviso aparece sozinho, logo abaixo da
  pílula, onde o mestre pode estar tocando; voltar 1 s não traz as ações canceladas nem desfaz a morte por frio; oferece só um dos
  caminhos (deixar morrer); nenhum aviso do palco tem botão além do X, e toda outra pausa se retoma no painel do relógio.
- A favor: um toque em vez de dois, num momento raro.
- Proposta: o aviso só informa e tem X. A frase "O tempo real parou 1 segundo antes de Capanga morrer." aparece também no painel
  do relógio, junto do botão "Tempo real", enquanto houver `dyingWarning`: aberto, o painel (z 52) cobre o aviso (z 50), e quem já
  fechou o aviso ainda lê a frase antes de ligar. Sem confirmação extra.

Mockup `f1-relogio-v2.html`, link https://claude.ai/artifact/4pPLdDk7F9naPNfw2UDpY8. O que mudou do v1 [PD]:
- O aviso é o `StageNotice` forte que já existe (`tone` de perigo, `durationMs` nulo), sem componente novo.
- A frase fica entre a data e o botão "Tempo real" do `ClockPanel`, enquanto houver `dyingWarning`, mesmo depois do X no aviso.
- Com o painel aberto o aviso some (diria a mesma coisa por trás dele) e volta ao fechar, se não foi fechado no X.

### O back andou (lido em 2026-12-29, `origin/main` 609b7da7)

- As duas mudanças que a PO pediu já estão no main (#155): a parte Inutilizada pesa no mínimo 3 níveis, e a soma do mestre aceita
  apelido e quem vê. Na edição, reenviar em `injuryLevels` os níveis guardados também da parte `disabled`; a tela só pede o
  número em `hurt`. Na soma, omitir o campo mantém o de cada personagem. Nada do back segura a fase 1 do front.
- A percepção (fase 5 do back, #148 a #154) também está no main, com contrato: Furtividade e busca, surpresa, quem acompanha as
  barras (`set_vital_viewers`), regras de percepção. Candidata a fase 7 do front; o dono decide.

### Congelando: proposta em texto (2026-12-29; aprovada no mesmo dia, em mockup)

- **Situação:** "No frio" / "Se aquecendo". O "?" mostra a tabela da situação escolhida.
- **No frio → "Intensidade do frio":** botões 1 a 5 e "Nen" numa linha; embaixo, o nome, o exemplo e em quanto tempo um personagem
  médio apaga (tabela de `efeitos-de-status.md`). "Nen" abre "A barra sobe 1 a cada N segundos". Já marcado: 1.
- **Se aquecendo → "Aquecimento":** Abrigado / Aquecido / Tratado, com o exemplo e o ritmo embaixo.
- **Só ao aplicar, "Ponto de partida":** "Barra de frio" (0) e "O que o frio já causou", lista com nomes no lugar do degrau 0 a 5
  (Nada ainda; Lento e Tato dormente; Corpo debilitado; Mente debilitada; Espírito debilitado; Inconsciente). O servidor aplica
  todos os degraus até ali. Recolhido no celular; abre sozinho em "Se aquecendo", que exige barra acima de 0.
- **Ao editar:** a barra e o que já causou só se leem (o servidor ignora os do pedido). No degrau 5, "N de 30 subidas até morrer"
  (`unconsciousRises`), só para o mestre. Com a barra em 0, "Se aquecendo" fica desativado (o servidor recusa: "Não há frio para retirar").
- **Etiqueta:** número = `cold.bar` (0 não aparece), com seta para cima no frio e para baixo ao se aquecer; na peça, só o número.
- **Aviso ao jogador:** ao entrar ("Você está congelando. Quanto mais tempo no frio, pior.") e quando passa a se aquecer ("Você está
  se aquecendo. Os efeitos do frio saem aos poucos.").
- **Tirar:** avisa "O que veio do frio sai junto. O Caído fica." Sem listar nomes: o vínculo de causa não vem no fio.
- **Histórico:** um salto gera um `edited` por ponto da barra; o front junta pelo `tickId` numa linha por personagem.
- Entrada por teste (Tenacidade contra a CD do mestre): fase 2, com este mesmo formulário na consequência da falha.

### Relógio v3 e Congelando v1 (2026-12-29)

Relógio, pedido do dono (v2 aprovado no resto), `f1-relogio-v3.html`, https://claude.ai/artifact/KwGTcPKtQVyPAxN6p9Qttu:
- A barra de rolagem do `ClockPanel` usa `scopedScrollbar(scrollbarPalettes.earth)`, com 12 px de respiro em cima e embaixo por
  causa dos cantos. Hoje herda a cinza global.
- "⋯ Mais" vira "Mais" + `ExpandButton` de 26 px (a do "Digitar"). O texto não muda ao abrir; a seta gira.

Congelando, `f1-congelando-v1.html`, https://claude.ai/artifact/8pzLZQhx82zSvDJUtkDyJf. Vale o texto da proposta acima, com estas
mudanças [PD]:
- **Tabela:** o dono deixou a escolha comigo. O "?" segue o balão padrão (no toque ele some em 6 s, curto para uma tabela). "Ver
  tabela", na linha do rótulo, abre as três tabelas (no frio, se aquecendo, o que o frio causa) numa `StatusLayer` em janela, por
  cima, com o X padrão, igual em todos os aparelhos. A linha da escolha atual vem marcada; a tabela é só leitura. Até 609 px o
  exemplo desce para baixo do nome.
- **Altura fixa** na caixa de exemplo da intensidade (a do maior texto), para o formulário não pular ao trocar de nível.
- **Etiqueta:** "Congelando 27 · se aquecendo" no lugar da seta: neste site a seta quer dizer "expandir".
- **Editar mostra tempo, não subidas:** "Morre de frio em 18 minutos" = (30 − `unconsciousRises`) × ritmo − `elapsed`;
  "Inconsciente sai em 8 minutos" = min(5 − `descents`, `bar`) × ritmo − `elapsed`. É a situação salva, não a que está sendo editada.
- **Se aquecendo ao aplicar:** a barra começa em branco e "Aplicar" fica desativado com o motivo ("Diga em quanto está a barra de frio.").
- **Nen** começa em 30 segundos (o ritmo do nível 5). **Tirar** só pergunta se o frio já causou algo (`step` > 0).
- Nomes dos efeitos iguais aos das etiquetas: "Tato prejudicado", não "dormente".
- **Celular deitado:** a folha de hoje, rolando inteira, com "Barra de frio" e "O que o frio já causou" lado a lado e sem recolher.
- Medido: sem rolagem a 427 px com os valores padrão, no tablet em pé e no computador; a 360 × 740 rola 20 px. A tabela cabe inteira
  no tablet em pé e em 1280 × 800.

Falta da fase 1: o aviso "Soltar" (`releaseSuggested`) e as linhas novas do histórico (`statusTick`). O dono prefere mockup direto a
proposta em texto.

### Relógio v4 e Congelando v2 (2026-12-29)

Relógio, `f1-relogio-v4.html`, https://claude.ai/artifact/GVPBPPDCAReAZaZ3jLaLR8 (dono: menos sobra embaixo com o "Mais" fechado;
seta maior; aberto está bom):
- Causa da sobra: o vão de 12 px entre blocos do `ClockPanel` valia também para o `Collapse` fechado, que não aparece. A correção tira
  esse vão e a folga do botão em volta da seta, e devolve os dois como respiro de cima dos chips. Aberto, nada muda de lugar.
- Seta do "Mais": 36 px, a mesma das caixas que abrem.

Congelando, `f1-congelando-v2.html`, https://claude.ai/artifact/KzwRDYuVRoegYJch1B8ruM (dono aprovou o v1 no resto; a tabela estava
"assustadora": manter toda a informação e usar cor). Só a "Tabela do frio" mudou [PD]:
- **Cor por assunto:** um quadradinho no título (o do seletor de status): azul no frio, laranja no aquecimento, o cinza do Congelando em
  "O que o frio causa".
- **Cor por força, num matiz só por tabela:** marca de 6 px à esquerda e um véu leve na linha, mais claros quanto mais forte. Em fundo
  escuro, o mais claro e opaco se lê como "mais" (Schloss e outros, 2019, "Mapping Color to Meaning in Colormap Data Visualizations"; lido pelo resumo); azul é frio e amarelo/laranja é quente em várias
  culturas. Alphas da marca sobre `surfaceRecessed`: frio .42/.55/.69/.84/1; calor .42/.68/1 (conferidos: um matiz, luz crescente,
  passos ≥ 0,06, ≥ 2:1 no fundo). Véu: .06/.10/.14/.19/.25 e .07/.12/.18.
- **A cor nunca informa sozinha** (WCAG 1.4.1): número, nome e tempos continuam escritos. O Nen fica sem cor: o ritmo é livre.
- **Os efeitos usam a `StatusTag` da mesa** (ícone e cor), porque o mestre já os reconhece na peça.
- **Escolha atual:** contorno verde de 2 px, para não brigar com as cores das linhas.
- **Peso do texto:** tempos e perícias em 600; exemplo em `textMuted`.
- Tokens novos, sem cor nova: `statusCold` (`blue400`) e `statusWarmth` (`gold300`).
- Cabe inteira no tablet em pé e em 1280 × 800; rola 117 px no celular de 427 px.

**Quem vê o Congelando** (dono, 2026-12-29: "achei que todos vissem"). A regra viva e o back dizem mestre e jogador do personagem. Foi à
PO em `2026-12-26-match-front-skill-tests-prompt-po-2.md`; os mockups seguem a regra de hoje até a resposta.

### Relógio v4 e Congelando v2 aprovados (dono, 2026-12-29)

A janela da conta vale também para a troca de mapa (`change_map`, #138 do front): reenviar o mesmo comando com `confirmPreview`.

**Resposta da PO sobre quem vê o Congelando** (`efeitos-de-status.md`, branch `docs/movimento-redesenho` do back, `e970d8c2`; ainda fora do main):
- Padrão "Todos": nome e situação ("Congelando · no frio" / "· se aquecendo"). Barra, degrau, intensidade e testes: só o mestre e
  o jogador do personagem. Os status dos degraus seguem o padrão de cada um.
- Quem o mestre deixou acompanhar as barras também vê a barra de frio (fase da percepção).
- **Muda o back**, ainda sem branch nem PR. No front: `freezing` entra em `PUBLIC_KINDS`; sem `cold.bar`, a etiqueta sai sem número.
  Os mockups do Congelando ainda mostram "Mestre e alvo" como padrão; vale "Todos".
- Ainda não vi anotado pela PO: `tempo.md` (recuo devolve ou cancela; sai o anúncio de quem morre), "?" por campo e "Ver tabela".
- O caso do recuo com marca única (PO, `3ae48a5d`) só existe recuando sem devolver, saída que a tela não oferece.

### Aviso "Soltar" e linhas do histórico, v1 (2026-12-29), aprovados em 2026-12-30

`f1-soltar-v1.html`, https://claude.ai/artifact/XTWLF1Be6LYHUMkVqbfdKX [PD]:
- Só o mestre. `StageNotice` na cor do Preso, sem tempo para sumir, um por preso, com botão "Soltar" e X.
- **Tem botão, ao contrário do aviso de morte:** a regra pede a opção, o rótulo diz o que acontece e dá para desfazer aplicando de novo.
- "Soltar" manda `remove_status_effect` e segue o caminho do "Tirar status": com ações perdidas, abre o mesmo diálogo.
- Motivos (`releaseSuggested`): `stunned` "está fora de ação", `prone` "está caído", `movedAway` "não está mais ao lado", juntos com
  "e"; `dead` "está morto", sozinho.
- Aparece quando a lista passa de vazia a cheia e no `match_full_state`; some quando esvazia ou o Preso sai. Fechado no X, não volta
  por um motivo a mais; volta se a lista esvaziar e encher de novo.
- Fechado o aviso, o motivo fica na edição do Preso, embaixo de "Quem segura".

`f1-historico-v1.html`, https://claude.ai/artifact/QsE6QN5xZmBkUWAhkL8TkN [PD]:
- **Um cartão por cobrança** (`statusTick`), com um bloco por personagem: Vida perdida, "Morreu", status que mudaram. Títulos: "Status no
  fim da rodada", "Status em 1 min", "Status em 42 s de tempo real". Faixa vermelha se alguém perdeu Vida ou morreu; marrom se não.
- **Tempo real:** o servidor grava uma cobrança por segundo. As seguidas, sem outra linha no meio, viram um cartão só, somadas.
  Uma cobrança devolvida não se junta com uma que vale.
- Os eventos de status com `tickId` saem da lista solta e entram no cartão; os `edited` do mesmo efeito viram uma linha. O número de antes é o
  de depois mais a soma dos testes (pontos) ou o do evento anterior; sem ele, mostrar só o de depois.
- Um teste só: na linha do status. Dois ou mais: "N testes" com a seta de 26 px, fechado.
- `leftover`: "Próximo ato: +13 de velocidade".
- `refundedAt`: cartão tracejado, números riscados, "O mestre devolveu a Vida." A parte que ficou é outro cartão.
- Cobrança sem nada a mostrar para o leitor não vira cartão. O "Revelar" continua na linha de cada status.
- **Golpe:** o teste (`turns[].automaticTests`) entra no cartão do turno e absorve o evento do Atordoado (`against`). Quem passou: "Capanga
  aguentou: Tenacidade 15 contra 9."
- Jogador: a mesma tela, só com o que o servidor mandou.
- Defeito de hoje que isso conserta: a linha ao vivo da Vida perdida some quando o histórico relê, porque `statusTick` não tem linha.

### Fase 1 fechada (2026-12-30)

- "Soltar" v1 e histórico v1 **aprovados** [dono].
- Confirmado pelo dono: no histórico, a linha "O tempo real parou antes de uma morte" é só do mestre; o jogador vê a Vida perdida e
  devolvida **só dos personagens dele** (o mestre vê a de todos).
- O spec da fase 1 é a §4 de `2026-12-26-match-front-skill-tests-po.md`. As decisões novas, que o dono ainda não viu, estão na §8 dele.
- `f1-status-final` (https://claude.ai/artifact/Q1tfVXxRKtDmoCDmphULyX): o conjunto final do formulário, porque as telas aprovadas estavam espalhadas
  nas versões 1 a 5. Já traz o Congelando com "Todos" como padrão e o que os outros jogadores veem.
- No mockup aprovado do relógio, "Jogador1 … Sai Queimando" é um exemplo errado: o Queimando só sai com tratamento. O desenho não muda.
- **As imagens dos mockups não vão ao repositório** [dono, 2026-12-30]: ficam na pasta local (ignorada pelo git) e nos links destas notas. Não
  afetam o site, mas pesariam para sempre no histórico e deixam o PR ilegível.
- Aviso de Vida ao jogador: "por segundo", não "por rodada" [dono, 2026-12-30]. Com a intensidade fora de um múltiplo de 10, "a cada 10 segundos",
  que é a conta exata.

## Fase 2: teste pedido pelo mestre

### v1 (2026-12-30), à espera do dono: `f2-teste-v1.html`

Link: https://claude.ai/artifact/C41xpsLGh16HLAbmsSwR1W. Decisões do PD, a confirmar:

- **Aba nova "Testes"** na navegação do mestre: "Pedir teste" em cima e os pedidos abertos embaixo. O número na aba conta as trocas que
  esperam o mestre. O ícone dela é um dado; por isso o de "Partida" (hoje o dado 🎲) vira pessoas à mesa.
- **Perícia primeiro, formulário depois**, como em Aplicar status (na janela, lado a lado). O nome do atributo é botão: testa o atributo.
  Tato entra três vezes. "Últimas que você pediu" fica no aparelho.
- **"Quem vê o teste"** junta duas coisas do contrato: Todos = `public: true`; Só quem testa = `public: false`; Só o mestre =
  `displayMode: "secret"` (some "Quem vê a CD"). Mandar `public` só se o mestre mexeu; o padrão segue `skillTestPrivateByDefault`.
  "Quem vê a CD": Todos = `explicit`; depois do teste = `afterRoll`; Só o mestre = `hidden`.
- No celular em pé, o que tem padrão fica recolhido (Quem vê, Rolagem, Se falhar, Ajuste por personagem); nas outras telas, aberto.
- O botão diz o que acontece: "Pedir a…" ou "Rolar agora por…" (só NPCs, ou secreto: o sistema resolve na hora).
- **O pedido fecha sozinho** quando todos têm resultado: o front manda `conclude_skill_test_batch` com a preferência guardada. O cartão
  fica na aba até o mestre tirar no X. "Concluir" só existe enquanto falta alguém. Na reconexão, um lote aberto sem ninguém
  pendente também é concluído.
- A troca pendente sobe para o topo do pedido. "Aceitar" e "Negar" valem no toque; "Mudar" abre perícia, CD e vantagem (perícia igual à
  pedida = `accept` com ajustes; outra = `replace`). Com outra aba aberta, um aviso sobre o mapa leva à decisão.
- **O cartão do jogador** fica sobre o mapa, sem X enquanto espera por ele; o resultado aparece no mesmo lugar. Quem não testa vê o cartão
  já com X. Em "Usar outra perícia", a lista mostra o valor dele em cada uma (da ficha), sem Nen para quem não despertou.
- O jogador não recebe o valor da perícia nem a consequência: o cartão mostra os dados, o total e o desfecho; status e Vida chegam pelos
  avisos que já existem.

### v2 (2026-12-30), respondida no mesmo dia: `f2-teste-v2.html`

Link: https://claude.ai/artifact/6BSHqM4eVrxusQoZYyJ8Rz. As telas que não aparecem nela continuam como na v1.

- **A lista de perícias vira diagrama** [dono], sempre o mesmo, para mestre e jogadores: pedir, "Mudar" a troca (sem lista suspensa), usar outra perícia
  e o campo "Teste" dos status da fase 1. Regras no spec, §6.1. Três arranjos: 1, tudo em volta do losango (o rascunho do dono, recomendado:
  mostra tudo de uma vez e resolve num toque); 2, um atributo de cada vez (a folha mais baixa, mas dois toques e nada à vista); 3, cartões
  (o mais fácil de ler, mas rola mais). Descartado: perícias por dentro do losango, porque os textos caíam em cima da luz.
- **Saem da v1:** Tato três vezes, "Últimas que você pediu" e a lista em colunas.
- **Corrige a v1:** o jogador vê o Nen inteiro. Foco, Força de Vontade e Autoconhecimento são de todos; só Controle de Aura pede o despertar, e o
  sistema ainda não trava isso.
- **"Todos os jogadores" e "Todos os NPCs" acendem quando for verdade** [dono], mesmo marcados um a um. Tocar no aceso desmarca o grupo; no apagado,
  marca, sem mexer no outro. Os dois podem estar acesos. Grupo vazio não tem botão. Se alguém novo entra na mesa, o botão apaga sozinho.
  O pedido novo já começa com todos os jogadores marcados [PD].
- **O resultado do jogador mostra a conta** [dono]: valor, "+", dado, "+", dado e o total. O "+" é branco, Roboto 900. No celular estreito tudo diminui;
  nome comprido quebra com hífen e, se nem assim couber, a conta desce para a linha de baixo. Crítico: "crítico: 29 × 2". Erro crítico:
  "erro crítico: metade de 11". Sem dados (passivo ou falha automática), só o total. Depende da L2.
- **"Tirar daqui" no lugar do X** quando todos rolaram [PD]: o dono não entendeu o X. O botão só tira o cartão da aba do mestre; o resultado fica no
  histórico e nada muda para os jogadores. O dano e os status da falha já valeram quando cada um rolou. Recarregar a página também tira os
  terminados da aba, porque o servidor só devolve os pedidos abertos.
- **"Quem vê o teste" começa no padrão da perícia** e muda junto com ela (e com o jeito do Tato), até o mestre mexer. Um status escondido em "Se falhar"
  também muda o padrão (contrato, §7).
- **A aba "Testes" fica, "por enquanto"** [dono]. O incômodo dele: pedir teste é o "Agir" do mestre. A ideia era pôr o pedido na aba Agir quando ele não age
  por um NPC com alvo, e ter a aba só no tablet em pé e no computador. Ficou porque é nela que o mestre espera os resultados. Rever depois do uso.
- **No computador,** o formulário já aparece antes da escolha, com o botão bloqueado ("Escolha o que testar.").
- **Regime com turno aberto** [PO]: a outra opção fica desligada, com o motivo. No spec da fase 1, §4.13.
- **Imagens** [dono]: fora dos repositórios. Regra no `CLAUDE.md` raiz e no `.gitignore` do front.

### Resposta do dono à v2 (2026-12-30)

- **Diagrama: opção 1, "no momento".** Ele vai fazer uma sessão com o designer para redesenhar a apresentação das perícias. Por isso o seletor é uma peça só, trocável sem mexer no
  resto. As opções 2 e 3 saem.
- **O resto da v2 está aprovado**, menos a aba Testes sem nenhum pedido, em que o botão "Pedir teste" aparece sozinho no topo: "melhor já vir de forma explícita". Ele também
  estranhou um botão de confirmar em cima da tela, porque os outros ficam embaixo, e deixou a decisão com o PD.
- **Fase 1 despachada em prompt** (`2026-12-26-match-front-skill-tests-prompt-f1.md`), com o pedido dele: a tela pronta igual ao mockup. O código dos mockups foi guardado fora do git, em
  `.local/prototipo-testes-de-pericia/`, com o endereço de cada imagem. O campo "Teste" ganhou o diagrama nos cinco aparelhos: `f1-teste-v1`,
  https://claude.ai/artifact/6Luzk7mMDB7PU4hfsdK1KQ.

### v3 (2026-12-30), aprovada no mesmo dia: `f2-teste-v3.html`

Link: https://claude.ai/artifact/CAipG1ARoiUmFwPWiHSXaa. Muda **só a aba Testes**; as outras telas continuam como na v2. O código está fora do git, em
`.local/prototipo-testes-de-pericia-f2/`.

- **O botão de confirmar vai para baixo** [PD]. O dono tinha razão. Em cima só faz sentido um botão que cria um item numa lista que cresce embaixo dele; o que
  confirma vem depois do que se confirma, porque a pessoa lê de cima para baixo e, no celular, é onde o polegar alcança. É também onde ficam "Enviar ação", "Aplicar" e
  "Concluir". Ele fica preso no pé do painel, à vista enquanto o resto rola: no caso comum, o mestre pede sem rolar nada.
- **A aba já abre no pedido**, como o "Agir". A folha "Pedir teste" das versões 1 e 2 deixa de existir; por cima só abre o diagrama, a partir do campo "O que testar" (o mesmo
  padrão do campo "Teste" da fase 1: folha no toque, janela de 800 no computador; escolher fecha, preenche e devolve o foco ao campo).
- **Ordem única em todas as telas:** O que testar, De que jeito (só Tato), Quem testa, CD, Quem vê, Rolagem, Se falhar, Ajuste por personagem. Obrigatório é só o primeiro; o
  resto já vem preenchido. Tudo aberto no tablet em pé (duas colunas; a segunda começa em Rolagem) e a partir de 1600 px; nas outras telas, de "Quem vê" para baixo
  são linhas que dizem o que vai valer. "Ajuste por personagem" é sempre linha. Em caixa de até 310 px, o rótulo fica em cima do valor.
- **CD num grupo só:** as seis prontas, "outra" e "dados". Na v2 eram três peças empilhadas (Número/Dados, atalhos e campo), que não cabem na coluna de 320. "Outra" mostra o
  número escolhido no próprio botão e abre o campo embaixo; "dados" abre a mesa de dados.
- **"Quem testa" diz o grupo** quando ele está inteiro ("Todos os jogadores", "Todos os NPCs", "Todos"), com os nomes embaixo numa linha; senão, os nomes. Grupo de um só
  usa o nome dele.
- **As abas "Pedir teste" e "Resultados"** só existem enquanto há algum pedido na aba; sem nenhum, é só o formulário. Pedir leva a "Resultados". Entrar em Testes abre
  "Resultados" se algum pedido ainda espera alguém, e "Pedir teste" se não. "Decidir", no aviso de troca, leva a "Resultados". O número (trocas esperando) aparece na aba e na navegação.
  O pedido mais novo fica em cima.
- **O rascunho sobrevive** à troca de aba e de seção. **Pedir limpa tudo**, para um dano ou um status de antes não entrar escondido no teste seguinte. Se o servidor recusar, nada
  se perde: o formulário volta como estava, com o erro.
- **Descartado:** pedidos em cima e formulário embaixo (a tela pularia a cada rolagem, e o formulário sairia de vista); o diagrama direto na aba (não cabe na coluna de 280 a 320 px
  com alvos de 44, e o desenho dele ainda vai mudar com o designer).

### Resposta do dono à v3 (2026-12-30)

- **Aprovada**, e o spec da fase 2 pode ser escrito.
- **Depois da fase 2 pronta, uma rodada de visual:** o dono redesenha as telas de teste com o designer, a partir do uso; o resultado volta para esta sessão, é refinado e vira
  outra fase. Sem pressa.

### v4 e o conjunto final (2026-12-30)

Ao preparar o spec, conferi cada resposta possível do contrato contra as telas aprovadas, e faltavam telas. A v4 completa o que faltava, sem mudar nada do que foi aprovado.

- `f2-teste-v4`, só as telas novas: https://claude.ai/artifact/LLvbzz6vXpxjmNuscvdMaS
- `f2-teste-final`, tudo num lugar só (111 telas), o que o implementador usa: https://claude.ai/artifact/MAVKMv2jQp7bLAhhn5bpRV
- Código: `.local/prototipo-testes-de-pericia-f2/`, com o endereço de cada imagem no `LEIA-ME.md`.

**O que faltava:** dois testes seguidos para o mesmo jogador; o resultado depois da decisão da troca; quem não rolou, quem falhou por um status e quem falhou por um status escondido; crítico, morte e
falha automática nos resultados; a escolha dos status da falha; o Passivo, o morto e a recusa do servidor no pedido; o teste dentro do cartão do turno.

**Decisões do PD** (as frases e os detalhes estão na §5 do spec; a lista para revisar, na §8):

- **Um cartão por vez, e só o toque do jogador o troca.** Descartado: empilhar os cartões (dois já cobrem o mapa do celular) e trocar sozinho (o resultado sumiria antes de ser lido, e um toque
  em andamento cairia no "Rolar" do próximo).
- **O cartão fica por cima da ficha enquanto espera a rolagem:** a mesa inteira está esperando por ele. Depois volta ao lugar de sempre.
- **"Status se falhar" é a mesma lista de aplicar status**, com o botão "Usar se falhar". "Aplicar" diria que o status já vale.
- **O segredo do status não vaza pelo teste:** o servidor já restringe o teste quando a falha aplica um status escondido; a tela mostra isso antes e diz por quê.
- **A tela nunca explica o que o jogador não pode saber:** falha por um status escondido vira "Por um efeito que você não conhece.".
- **"Todos rolaram" tem aviso, mas some em 10 s:** é notícia, não pede decisão. A troca pedida não some, porque alguém está esperando.
- **Status da falha no histórico do mestre** entram na linha da pessoa, para a mesma informação não aparecer duas vezes.

**Defeito do site achado no caminho:** o acento de "CONSCIÊNCIA E CORPO" sai cortado na folha de status do celular. O conserto está no spec (§5.16).
