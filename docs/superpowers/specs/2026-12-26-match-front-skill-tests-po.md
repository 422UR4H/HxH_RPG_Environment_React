# Testes de perícia na mesa (front): design de produto

> Escrito pela sessão de Product Design (2026-12-26 a 2026-12-30). É o documento que quem planeja e implementa o front lê.
> A **fase 1** (§4) foi despachada em 2026-12-30: prompt em `2026-12-26-match-front-skill-tests-prompt-f1.md`. A **fase 2** (§5) está escrita e espera a fase 1
> chegar ao `main`. As fases 3 a 6 têm escopo e ganham a seção delas antes de cada despacho. **Quem implementa uma fase não mexe no que é das outras.**
> Marcação: **[dono]** decidido pelo dono; **[PO]** regra respondida pela PO; **[PD]** desenho desta sessão, sem objeção do dono.
> Os itens **[PD, revisar]** nasceram ao escrever este documento, e o dono ainda não os viu (lista na §8).

## 1. Leitura obrigatória (nesta ordem)

1. Este documento, inteiro. As telas valem pela imagem; aqui está o que a imagem não diz. **A tela pronta tem de ficar igual ao mockup** [dono, 2026-12-30].
2. Os mockups que valem, **todas as imagens**. Abra pelo link ou, no computador do dono, o `.html` em `2026-12-26-match-front-skill-tests-mockups/`. **As imagens não
   vão ao repositório** [dono, 2026-12-30]:

   | Arquivo | O que mostra | Link |
   |---|---|---|
   | `f1-status-final` | aplicar status, todos os tipos que mudam | https://claude.ai/artifact/Q1tfVXxRKtDmoCDmphULyX |
   | `f1-congelando-v2` | Congelando: aplicar, tabela, editar, tirar, jogador | https://claude.ai/artifact/KzwRDYuVRoegYJch1B8ruM |
   | `f1-relogio-v4` | a conta do tempo, o aviso de morte, o painel | https://claude.ai/artifact/GVPBPPDCAReAZaZ3jLaLR8 |
   | `f1-soltar-v1` | o aviso "Soltar" | https://claude.ai/artifact/XTWLF1Be6LYHUMkVqbfdKX |
   | `f1-historico-v1` | os status no histórico | https://claude.ai/artifact/QsE6QN5xZmBkUWAhkL8TkN |
   | `f1-teste-v1` | o campo "Teste" e o diagrama de perícias que ele abre | https://claude.ai/artifact/6Luzk7mMDB7PU4hfsdK1KQ |
   | `f2-teste-v2` | **só a última seção**, "Trocar o regime com turno aberto" (§4.13); o resto foi substituído pelo `f2-teste-final` | https://claude.ai/artifact/6BSHqM4eVrxusQoZYyJ8Rz |
   | `f2-teste-final` | **fase 2 inteira** (§5): a aba Testes, os resultados, o cartão do jogador, o histórico | https://claude.ai/artifact/MAVKMv2jQp7bLAhhn5bpRV |

   O `f1-congelando-v2` mostra "Mestre e alvo" como padrão de "Quem vê". **Vale "Todos"** (§4.4), como no `f1-status-final`.
3. **O código dos mockups**, a fonte das medidas, das cores e dos textos, no computador do dono (fora do git). Fase 1:
   `System_X_System_React/.local/prototipo-testes-de-pericia/`. Fase 2: `System_X_System_React/.local/prototipo-testes-de-pericia-f2/`. Comece pelo `LEIA-ME.md`
   da sua: como rodar, o endereço de cada imagem, o que copiar e o que não copiar. `mudancas-no-front.diff` mostra o que mudou em arquivos que já existem.
4. O Design System (link em `src/styles/CLAUDE.md`) e os `CLAUDE.md` do front (raiz, `src/components/`, `src/styles/`, `src/pages/`).
5. Os docs vivos das telas que mudam, em `docs/dev/match/`: `status-aplicar.md`, `status-na-mesa.md`, `status-destaque.md`,
   `relogio-da-historia.md`, `troca-de-mapa.md`, `layout-da-mesa.md`. E `src/features/diagrams/CLAUDE.md`, para o diagrama.
6. Os contratos, em `System_X_System/docs/dev/api/`, lidos do `origin/main` do back. Cada seção abaixo diz a parte. **O contrato
   é a fonte do fio:** se faltar algo, liste e pare.
7. As notas (`2026-12-26-match-front-skill-tests-notas.md`) só para saber por que algo foi decidido. Em conflito, vale este documento.

## 2. Por que

O back já tem as fases 1 a 4 dos testes de perícia, e o front não mostra nada delas. Pior: o front ainda fala com o back na forma
antiga. Hoje, no `main`:

- aplicar Debilitado, sentido prejudicado, Lento ou Congelando é **recusado** pelo servidor;
- a intensidade escolhida para Sangrando, Queimando e Envenenado é **ignorada** (vale sempre 10);
- avançar o relógio quando alguém perderia Vida **não faz nada e não avisa**;
- a Vida perdida por status **some do histórico** depois que ele recarrega.

Por isso a fase 1 conserta o que existe antes de trazer telas novas.

## 3. As fases do front [dono]

| Fase | Entrega | Depende de |
|---|---|---|
| **1** | **Status e relógio em dia:** formulários na forma nova, Congelando, a conta antes de avançar o tempo, o aviso de morte, "Soltar", os status no histórico | nada que impeça começar (§4.9) |
| 2 | Teste pedido pelo mestre: pedir, rolar, trocar a perícia, concluir. Cria o card de teste, usado também nos testes automáticos | 1 |
| 3 | Testes na ação: o jogador monta e ordena, o mestre ajusta; CD oculta; tratar um status e sair do Preso por algo | 2 |
| 4 | Reação: testes na reação, "configurando a reação", repelir e contra-ataque com o painel preenchido | 3 |
| 5 | Agarrar e golpe carregado: agarrar, esmagar, sair, soltar, Carga, o dano que volta no soco | 4; lacuna L1 (§7) |
| 6 | Finta: alvo único, sequência, a Guarda aberta que só o alvo vê | 4 |

**Rodada de visual** [dono, 2026-12-30]: com a fase 2 funcionando, o dono redesenha as telas de teste com o designer, a partir do uso de verdade. O que sair dali volta para esta
sessão, é refinado e vira uma fase própria. O arranjo das perícias (§6.1) entra nessa rodada.

Cada fase leva a sua parte do histórico. Fora: o redesenho do movimento e a finta de movimento. A percepção (Furtividade, busca,
quem acompanha as barras) já tem contrato no back e é candidata a fase 7; o dono decide depois da 6.

## 4. Fase 1: status e relógio em dia

### 4.1 Objetivo e limites

O mestre aplica e edita todos os status na forma que o back entende, vê a conta antes de o tempo tirar Vida de alguém, e todos leem no
histórico o que o tempo fez.

**Fora desta fase:** o card de teste (fase 2; o `automatic_tests` ao vivo só recarrega o histórico); entrar no Congelando por teste
(fase 2); tratar um status e tentar sair do Preso (fase 3); o Atordoado previsto na conta do golpe do mestre (fase 4); barra de frio
junto das barras de Vida (percepção). `announce_dying` e `character_dying` não são usados [dono].

**Mude só o que este documento pede.** Texto, ícone ou espaço mexido sem pedido conta como regressão.

### 4.2 O que vale em todas as telas

- **Botão no fim do conteúdo** [PD]. Em aplicar, editar e "Confira", folha ou janela, não há mais rodapé fixo: o botão é o último item e
  rola junto. Só o Voltar e o X ficam fixos; uma linha aparece embaixo deles depois de rolar. O título também rola. O erro do servidor
  aparece junto do botão.
- **Setas** [dono]: a de abrir caixa e a do seletor de Teste têm **36 × 27 px**, encostadas à direita com o mesmo respiro (10 px). A de
  "Digitar" e a de "N testes" têm 26 px. A área de toque não diminui.
- **Nada fica recolhido no formulário** [dono], menos o "Ponto de partida" do Congelando, no celular em pé.
- **Nomes dos números** [dono/PO]: "Pontos para se recuperar" e "Intensidade" nunca se misturam (§4.3). O rótulo não quebra nem
  é cortado: com o "?", o mais longo mede cerca de 190 px e não cabe nas colunas de 150 e 160 px que o formulário tem hoje. Onde não couber ao lado de
  outro campo, um vai embaixo do outro [PD, revisar].
- **"?"** [dono]: em Pontos, Intensidade, Conduta, Irresistível, Quem vê, Situação, Barra de frio e "Como está agora". **Nunca** em
  Desvantagem, Penalidade e CD. O texto do primeiro "?" não pode ser cortado pelo topo da área que rola.
- **A caixa de escolha única** (`ApplyToBox` com um só marcado): serve a "Quem segura" e a "Quem controla". Escolher fecha a caixa. Sem escolha,
  ela começa aberta e diz "escolha na lista".

### 4.3 Aplicar, editar e tirar status

Contrato: `match-status-effects.md` §4, §5, "Mudanças da fase 3, PR 1" e "PR 2". Código: `statusForm.ts` (`toParams`, `fromEffect`,
`validate`, `toEditPayload`, `alreadyHas`), `statusFormCatalog.ts`, `statusCatalog.ts` e `form/`.

| Status | Campos | O que vai no fio |
|---|---|---|
| Atordoado, Atônito | Pontos para se recuperar (em branco = não sai sozinho) | `points`, ausente se em branco |
| Paralisado | Pontos; o que está travado (como hoje) | `points`, `domains` |
| Sangrando, Queimando, Envenenado | Intensidade, começa em 10 | `intensity` ≥ 1; na edição, ≥ 0 |
| Lento | Desvantagem, 1 a 10, começa em 1 | `disadvantage` |
| Sentido prejudicado, Debilitado | Desvantagem (0 a 10, começa em 1) e Penalidade (começa em 0), lado a lado; Como sai | `disadvantage`, `penalty`, `exit`… |
| Sentido anulado | o aviso "Peso nos testes"; Como sai | sem `disadvantage` nem `penalty`, **nem 0** |
| Lesionado | por parte: Nada, Machucado (com Desvantagem, 1 a 10) ou Inutilizado | `injuries`, `injuryLevels` |
| Inconsciente | "O Caído vem junto", marcado | desmarcado: `bringAlong: { "prone": false }` |
| Compelido | Conduta, Irresistível (como hoje) | sem mudança |
| Preso | por algo (CD) ou por alguém (quem segura) | abaixo |

**Sentido e Debilitado**
- Desvantagem e Penalidade não podem estar as duas em 0: bloqueie o Aplicar com o motivo "Escolha uma desvantagem ou uma penalidade."
  [PD, revisar].
- "Como sai": **Fim da causa** (`cause`, padrão), **Com testes** (`recovery`), **Com tratamento** (`treatment`). `points` e `recoveryTest` só
  vão com "Com testes".
- **Teste** (`recoveryTest`): Tenacidade já escolhida. O campo é um botão com o nome e a seta; tocar abre o **diagrama de perícias** (§6.1) [dono,
  2026-12-30], com o título "Teste para se recuperar". Não é mais uma lista suspensa.
  - Na folha, o diagrama é um passo da mesma folha: Voltar devolve ao formulário sem mudar nada, e o X fecha tudo. Na janela, abre outra de 800 px por cima, e o X fecha só ela.
  - Escolher aplica na hora e volta ao formulário, que está como o mestre deixou: campos, rolagem e foco no campo "Teste".
  - Com Tato, "De que jeito" aparece embaixo do campo: Toque (`face: "touch"`, padrão), Equilíbrio (`balance`), Preempção (`preemption`).
  - Um atributo vai como `{ "attribute": "Resilience" }`; uma perícia, como `{ "skill": "Tenacity" }`.
- **Os nomes das perícias em português não existem no front.** Crie um lugar só para eles, a partir de `System_X_System/docs/game/ficha-de-personagem/pericias.md`
  (a coluna "Na ficha" é o nome do fio) e de `match-skill-tests.md` §3, "Assunto". As fases 2 e 3 usam o mesmo.
- **Anulado**, embaixo de "Peso nos testes" [PO]: "Testes de visão: **falham sozinhos**." e, só na Visão, "Ataque, defesa e esquiva: **1 de
  desvantagem**.". No Tato, a primeira linha fala das faces marcadas; com o equilíbrio marcado, a segunda diz "Ataque, defesa, esquiva e
  movimento". Os outros sentidos têm só a primeira.

**Lesionado** [PO]
- A tela só pede o número em Machucado. Em Inutilizado, diz "3, se você deixar a ação passar", ou o número que a parte já tinha, se era maior.
- Na edição, reenvie em `injuryLevels` o número guardado de **toda** parte marcada, inclusive a inutilizada. Sem isso, um 5 vira 3.

**Preso**
- **Preso por:** "Algo" (`by: "thing"`, padrão) ou "Alguém" (`by: "character"`).
- **Algo, "CD para se soltar":**
  - **Definir depois** (padrão): sem `difficulty`. Embaixo: "Ele fica preso até você definir a CD ou tirar o status." Com vários: "Eles ficam presos até…".
  - **Número:** 0 a 999, começa em 25.
  - **Dados:** tocar num tipo põe na mesa, tocar num dado da mesa tira, "Limpar" esvazia. Até **8**, numa linha só [dono]. Com 8, os tipos ficam desativados.
    Os dados ocupam oito lugares fixos e não mudam de tamanho com a quantidade.
  - Dados na mesa **sem rolar**: o botão vira "Rolar e aplicar em Fulano" e manda `{ "dice": […] }`; o servidor rola uma vez, a mesma CD para todos.
  - Dados **rolados** na tela: o resultado cai no campo CD, que aceita ajuste, e vai `{ "value": n }`. Mexer nos dados apaga o resultado.
  - Mesa vazia vale "Definir depois". Dados nunca travam o Aplicar.
  - Um status que chega com 9 ou 10 dados mostra todos, quebrando a linha.
- **Quem vê a CD** (só quando há CD ou dado na mesa): "Todos" (`explicit`), "Todos, depois do teste" (`afterRoll`, padrão), "Só o mestre" (`hidden`).
- **Alguém, "Quem segura":** obrigatório. O próprio preso não entra na lista; se quem segura também está em "Aplicar em", bloqueie com o motivo.
- **Editar:** `params` substitui tudo. Para manter a CD, reenvie `{ "value": <a de agora> }`.
- A mesa de dados vira um componente próprio: as CDs das fases 2 e 3 são a mesma tela.

**Somar** (Sangrando, Queimando, Envenenado e Atordoado, em quem já tem) [PO]
- Esses quatro deixam de aparecer como "já aplicado". A tela mostra quanto a pessoa tem e com quanto fica, e o botão diz "Somar em Fulano".
- Apelido e Quem vê vêm preenchidos com os dela. **Campo não mexido não vai no fio**: cada um mantém o seu.
- Vários de uma vez [PD, revisar]: uma linha "tem / fica com" por pessoa. Se os apelidos ou as listas diferem, o campo começa vazio e
  diz "cada um mantém o seu". Se só parte já tem o status, o botão continua "Aplicar em…".
- Atordoado sem pontos conta como 0.

**Editar**
- **Os números mudam sozinhos com a tela aberta** (o tempo desconta pontos e intensidade). Campo que o mestre não tocou acompanha o valor novo, e
  `params` só vai se ele mexeu em algum campo do tipo. Senão, corrigir um apelido devolveria os pontos já descontados.
- Intensidade 0 tira o status com o último desconto de Vida; o "?" já diz "Em zero, o status sai."

**Confira** (`paramSummary`) [PD, revisar]: "12 pontos para se recuperar"; "intensidade 10"; "desvantagem 2"; "penalidade 3"; "sai com testes de
Tenacidade"; "sai com tratamento"; "ataque machucado (2 de desvantagem)"; "por algo, CD 25"; "por algo, CD em D4 + 2 D10"; "seguro por Guarda";
"no frio, intensidade 3"; "se aquecendo, abrigado, barra em 27"; "o Caído vem junto". Só o que foi preenchido.

**Textos do catálogo**
- Família "Ar" vira **"Sobrevivência"** e recebe o Congelando [dono].
- Lento: "Desvantagem nos testes de Agilidade e Celeridade." Congelando: "O frio piora com o tempo: deixa lento, enfraquece, apaga e pode matar."
- "?" de Pontos: "A cada round, o sistema rola {teste} e desconta o resultado daqui. Em zero, o status sai. Em branco, ele não sai sozinho."
- "?" de Intensidade: "Cada 10 tira 1 de Vida por round. Tratar faz descer. Em zero, o status sai."

### 4.4 O status na mesa: etiqueta, peça e avisos

- **Um número só por etiqueta, com um sentido só** [PD, revisar]: pontos, intensidade ou barra de frio, ou seja, o que falta para sair ou o que
  cresce. Penalidade aparece com sinal ("Visão prejudicada −3") e só quando não há pontos. Desvantagem não aparece na etiqueta. Na peça, o mesmo número.
- **Preso com CD:** "Preso · CD 25" para quem recebe `difficulty` (o mestre sempre; o jogador só com "Todos") [PD, revisar]. Na peça, sem número.
- **Congelando:** "Congelando 19" no frio; "Congelando 27 · se aquecendo". A barra em 0 não aparece.
- **Quem vê o Congelando** [dono, regra da PO]: por padrão, **todos** veem o nome e a situação ("Congelando · no frio", "Congelando · se
  aquecendo"). A barra, o que o frio já causou, a intensidade e os testes são só do mestre e do jogador do personagem. O servidor corta; o front mostra o que vier e não
  deduz o que falta: sem `cold.bar`, sem número.
- No formulário do Congelando, com "Todos" ou "Escolher", uma linha embaixo de "Quem vê": "Os outros veem só o nome e se ele está no frio ou se
  aquecendo." [PD, revisar]
- **Avisos ao jogador** (`playerStatus.ts`):
  - Sangrando, Queimando e Envenenado dizem a perda **por segundo** [dono, 2026-12-30], a partir da `intensity`. Múltiplo de 10: "Perde 1 de vida por
    segundo." Nos outros, o servidor alterna (14 tira 1, 1, 2, 1, 2…), e a conta exata é "Perde 14 de vida a cada 10 segundos." O Sangrando termina com
    "até ser socorrido". Sem `intensity`, a frase sem número que já existe, também "por segundo".
  - Lento: "Você está **lento**. Seus testes de agilidade e celeridade ficam mais difíceis." [PD, revisar]
  - Congelando, ao entrar: "Você está **congelando**. Quanto mais tempo no frio, pior." Ao passar a se aquecer, que é edição e não ganho: "Você está
    **se aquecendo**. Os efeitos do frio saem aos poucos."

### 4.5 Congelando

Contrato: `match-status-effects.md`, "Barra de frio". Regra: `docs/game/combate/efeitos-de-status.md`, "Sobrevivência".

- **Situação:** "No frio" ou "Se aquecendo".
- **Intensidade do frio:** 1 a 5 (`intensity`) ou **Nen** (`cold.intervalSeconds`, começa em 30). Começa em 1. A caixa de exemplo tem altura fixa, para o
  formulário não pular ao trocar.
- **Aquecimento:** Abrigado (`sheltered`), Aquecido (`warmed`), Tratado (`treated`). Vai em `cold.mode`, sem `intensity` nem intervalo.
- **Ponto de partida** (só ao aplicar): barra e o que o frio já causou (`cold.bar`, `cold.step` de 0 a 5, com nomes e nunca com o número do degrau). Recolhido só no
  celular em pé, e abre sozinho em "Se aquecendo". Aquecer pede barra acima de 0: começa em branco, com o Aplicar bloqueado ("Diga em quanto está a barra de frio.").
- **Ver tabela** [dono]: abre a "Tabela do frio" por cima, em janela, com X, em todos os aparelhos. É só leitura; o contorno verde marca a escolha atual.
  - Cor por assunto (azul no frio, laranja no aquecimento) e por força, num matiz só: marca de 6 px e véu na linha, mais claros quanto mais forte.
    Tokens novos em `colors`, **sem cor nova na palette**: `statusCold` (`blue400`) e `statusWarmth` (`gold300`). Alphas da marca: frio
    .42 .55 .69 .84 1; calor .42 .68 1. Véu: .06 .10 .14 .19 .25 e .07 .12 .18. O Nen fica sem cor.
  - Os efeitos usam a `StatusTag` da mesa. A cor nunca informa sozinha: nome e tempos continuam escritos.
- **Editar:** "Como está agora" mostra a barra, o que já causou e um tempo, sempre do status **salvo**, nunca do que está sendo editado:
  - inconsciente e no frio: "Morre de frio em X" = (30 − `unconsciousRises`) × ritmo − `elapsed`;
  - se aquecendo: "{último efeito} sai em X" = menor(5 − `descents`, `bar`) × ritmo − `elapsed`.
  - Refaça a conta a cada `status_effects_updated`; não conte no relógio local.
  - Com a barra em 0, "Se aquecendo" fica desativado ("Não há frio para retirar.").
  - Mande `params` só se a situação ou o ritmo mudou.
- **Tirar:** pergunta só se o frio já causou algo (`step` > 0): "Tirar Congelando de Fulano?", "O que veio do frio sai junto. Se ele estiver Caído, continua no chão."
  Com ações perdidas, é o mesmo diálogo de hoje mais essa frase.

### 4.6 O relógio

Contrato: `match-clock.md`, "Mudanças da fase 3, PR 2". Código: `COMBAT_TYPES` em `useMatchWs.ts` descarta hoje as quatro mensagens (`clock_jump_preview`,
`clock_rewind_question`, `dying_warning`, `automatic_tests`): acrescente-as.

**Avançar quando alguém perderia Vida** (`clock_jump_preview`)
- O servidor segura o comando e manda a conta. Abre a janela, **só no mestre**, no centro em todos os aparelhos, por cima do diálogo que estiver aberto.
- Vale para os quatro comandos: ajuste (`adjust_clock`), hora exata (`set_clock`), troca de cena (`change_scene`) e **troca de mapa** (`change_map`).
- **Confirmar** reenvia **o mesmo comando, com os mesmos campos**, mais `confirmPreview`. O front precisa guardar o último comando enviado: a mensagem não diz qual foi.
- Títulos e botões: "Avançar 1 min?" / "Avançar 1 min"; "Trocar de cena e avançar 1 min?" / "Trocar de cena"; "Trocar de mapa e avançar 1 min?" / "Trocar de mapa".
- Ordem da lista: quem morre; depois quem perde mais Vida; por último, quem só tem status saindo. `hpLost: 0` com `dies: true` é "Morre de frio", sem números.
- **Cancelar** não manda nada. O diálogo de baixo volta com os campos intactos e o botão ativo (o `MapChangeDialog` fica em `pending` depois de enviar: destrave).
- **Conta velha** (`clock_preview_stale`, ou `invalid_payload` em resposta a um `confirmPreview`): reenvie sozinho sem `confirmPreview` e mostre a conta nova com
  "Algo mudou na mesa. Esta é a conta nova.". Se ninguém mais perde Vida, o tempo anda direto. Esse erro não vai ao banner.
- Avanço de mais de 2 dias: primeiro a pergunta dos dias de treino, que já existe; depois a conta, com `confirmLongSkip` nos dois envios.
- Se ninguém perde Vida nem morre, não há janela: o tempo anda como hoje.

**Voltar por um tempo que tirou Vida** (`clock_rewind_question`) [dono]
- A mesma janela. "Voltar 1 min" reenvia o comando com `refundHp: true`; "Cancelar" não manda nada. **Não há** "só voltar o relógio" (`refundHp: false`).
- Frase fixa: "Os status que já saíram e as ações canceladas não voltam."

**O botão que desiste diz "Cancelar"**, também no `LongSkipConfirm` (hoje "Voltar", que aqui se confunde com voltar no tempo).

**O tempo real parou antes de uma morte** (`dying_warning`)
- **Mestre:** `StageNotice` forte, com X e **sem botão** [dono], que não some sozinho: "O tempo real parou 1 segundo antes de **Capanga** morrer." (dois: "…de **Capanga** e **Jogador1** morrerem."). Substitui o "O tempo real pausou" daquele momento.
- A mesma frase fica no `ClockPanel`, em vermelho, junto do botão "Tempo real", mesmo depois do X. Com o painel aberto, o aviso some; ao fechar, volta, se não foi fechado no X.
- Some com `play_clock`, ajuste ou troca de cena. Volta na reconexão por `match_full_state.dyingWarning`.
- Ligar o tempo de novo cobra aquele segundo, e a morte entra. Sem confirmação extra.
- **Jogadores:** só "O tempo parou, esperando o mestre." (`pause.reason: "awaitingMaster"`), por 6 s. **O front não conta a eles que alguém morre** [dono].
- No mestre, `awaitingMaster` é silencioso: a janela já está na frente. Depois de responder, o tempo real continua parado até ele ligar.

**O painel do relógio** [dono]
- Barra de rolagem `scopedScrollbar(scrollbarPalettes.earth)`, com 12 px de respiro nas pontas.
- "⋯ Mais" vira "Mais" com `ExpandButton` de 36 px; o texto não muda ao abrir. Fechado, não sobra espaço embaixo: o vão de 12 px entre blocos também vale para o `Collapse` fechado, e é essa a sobra. Aberto, nada muda de lugar.

### 4.7 O aviso "Soltar"

Contrato: `match-status-effects.md` §8, "`releaseSuggested`".

- **Só o mestre.** `StageNotice` na cor do Preso, sem tempo para sumir, um por preso, com o botão "Soltar" (`aria-label` "Soltar Fulano") e o X, que mantém preso.
  O `StageNoticeBox` ganha um `action` opcional.
- Texto: "**Capanga** segura **Jogador1**, mas está caído." Motivos: `stunned` "está fora de ação"; `prone` "está caído"; `movedAway` "não está mais ao lado"; juntos com "e" ("está fora de ação e caído"). `dead` é "está morto", sozinho.
- "Soltar" segue o caminho do "Tirar status" (`remove_status_effect`): com ações perdidas, abre o mesmo diálogo.
- Aparece quando a lista passa de vazia a cheia e no `match_full_state`. Some quando esvazia ou o Preso sai. Fechado no X, não volta por um motivo a mais nem por reconexão; volta se a lista esvaziar e encher de novo.
- O motivo continua na edição do Preso, embaixo de "Quem segura": "**Capanga** está caído. Para soltar Jogador1, tire o status."

### 4.8 O histórico

Contrato: `match-history.md`, "Mudanças da fase 3, PR 2". Código: `matchHistory.ts`, `normalizeMatchHistory.ts`, `historyRows.ts`, `historyLines.ts`, `HistoryCard.tsx`, `useMatchCombat.ts`.

- **Um cartão por cobrança** (`kind: "statusTick"`), com um bloco por personagem: Vida perdida, "Morreu", os status que mudaram, os testes.
- Títulos: "Status no fim da rodada" (`round`), "Status em 1 min" (`clock`), "Status em 42 s de tempo real" (`realTime`). Faixa vermelha se alguém perdeu Vida ou morreu; marrom se não.
- **Os eventos de status com `tickId` saem da lista solta e entram no cartão.** Vários `edited` do mesmo status viram uma linha ("Atordoado 34 → 0, saiu"). O número de antes vem do evento anterior ou, nos pontos, do número de depois mais a soma dos testes; sem nenhum dos dois, mostre só o de depois. O "Revelar" continua na linha do status.
- **Tempo real:** o servidor grava uma cobrança por segundo. Junte num cartão só as seguidas, sem outra linha no meio, somando. Uma cobrança devolvida não se junta com uma que vale.
- Um teste: na linha do status ("Tenacidade 21"). Dois ou mais: "N testes", fechado. Com CD: "Tenacidade 8 contra 10: falhou". `leftover`: "Próximo ato: +13 de velocidade".
- **Vida devolvida** (`refundedAt`): cartão tracejado, números riscados, "O mestre devolveu a Vida.".
- Cobrança sem nada a mostrar para quem lê não vira cartão.
- **Atordoado pelo golpe** (`turns[].automaticTests`): no cartão do turno, no lugar do evento de status que ele criou (`against`): "Guarda ficou atordoado: Tenacidade 12 contra 20 (Atordoado 8)." ou "Capanga aguentou: Tenacidade 15 contra 9."
- **Pausas** (`clockRealTime.reason`): mestre, "O tempo real parou antes de uma morte" (`dying`); jogador, "O tempo real parou, esperando o mestre" (`awaitingMaster`).

**Quem vê o quê** [confirmado pelo dono em 2026-12-30]: o servidor já manda o histórico cortado; não filtre nem complete no cliente.
- A linha da parada antes de uma morte é **só do mestre**. O jogador lê "esperando o mestre".
- O mestre vê a Vida perdida e devolvida de todos. O jogador, **só a dos personagens dele**.

**Recarregar:** acrescente `automatic_tests` e `character_hp_changed` a `HISTORY_TYPES`. Com o tempo real ligado, chega uma cobrança **por segundo**: não busque o histórico a cada uma. Junte os pedidos (sugestão: um a cada 5 s e um ao pausar) e meça no celular fraco.

### 4.9 Dependências para despachar

1. **Nada impede começar.** O back do `main` (conferido até `27ac56af`) já tem tudo desta fase, menos o item 2. Rode as migrações (`make migrate-up`) antes de testar.
2. **Congelando visível a todos:** o back ainda usa o padrão "mestre e jogador do personagem", e essa mudança **não tem branch nem PR**. `freezing` só entra em `PUBLIC_KINDS` quando ela chegar ao `main`; antes disso, a tela diria "Todos" e o servidor esconderia. O resto do Congelando não espera.
3. **PO:** `docs/game/tempo.md` ainda descreve o "não devolveu" e o anúncio de quem está morrendo. Enquanto não mudar, vale o que está aqui [dono].

### 4.10 Armadilhas

- `params` na edição **substitui tudo**. Teste ida e volta (`fromEffect` → `toParams`) de cada status.
- `sense` anulado com `disadvantage: 0` é recusado: omita o campo. Lento não aceita mais `penalty`.
- `EditStatusSheet`: `NO_PARAMS` contém `restrained`; tire. `needsRemoveDialog` precisa do Congelando com `step` > 0.
- `useStatusCommand` entende como sucesso qualquer mudança na lista do personagem. Com o tempo cobrando sozinho, a tela pode fechar antes da resposta do comando dela. Confira pelo efeito aplicado, não só pela troca da lista.
- `dying_warning` e `clock_changed` vêm por pistas diferentes, sem ordem garantida.
- Horas da história são texto ingênuo (`storyTime.ts`), nunca `Date`.

### 4.11 Como provar

- Mesa do `go run ./cmd/devseed` (`System_X_System/docs/dev/seed.md`), com **mestre e jogador**, nas contas do seed. Nunca derrubar a aba do dono.
- Larguras: **427 × 907**, **360 × 740**, **753 × 1205** (o Tab S9 do dono em pé), **907 × 427**, **1280 × 800**, **1920 × 1080**.
- **Igual ao mockup:** para cada imagem dos mockups desta fase, capture a mesma tela, com o mesmo tamanho e a densidade 2, e olhe as duas lado a lado. Medida, cor, texto,
  alinhamento ou espaço diferente se corrige; se não der, vai para o PR com o motivo. O fundo do mockup (topo, mapa e navegação lisos) não conta.
- **As capturas ficam fora do repositório**, no disco ou num artefato com link no PR.
- **Status:** aplicar e editar cada tipo da tabela da §4.3 contra o servidor real, inclusive Preso nos quatro caminhos da CD e somar em dois personagens com apelidos diferentes.
- **Avançar:** Sangrando com intensidade 600 num NPC e +1 min: a conta mostra a morte. Cancelar, confirmar, voltar e devolver. Repetir pela troca de cena e pela de mapa. Com a conta aberta, mudar um status por uma segunda conexão do mestre: a conta se refaz.
- **Tempo real:** deixar um NPC a poucos segundos de morrer e ligar o tempo. Conferir o aviso, o painel, a tela do jogador e o F5 do mestre.
- **Congelando:** Nen de 1 segundo e o tempo real ligado percorrem a escada em segundos.
- **Soltar:** Preso por alguém; derrubar quem segura; depois afastar a peça.
- **Histórico:** os casos do mockup, com mestre e jogador lado a lado, e a Vida perdida ainda lá depois de recarregar.
- **Testes automatizados:** `toParams` e `fromEffect` de cada tipo; o fluxo da conta (confirmar, cancelar, conta velha); a junção das cobranças; os textos dos motivos.
- **Não regredir:** o que as fases dos status já entregaram (folha e janela, arrastar para fechar, o X, o mapa parado) e o painel do relógio.
- **A validação manual do dono é só no fim de todas as fases** [dono]. Liste no PR o que ele deve olhar.

### 4.12 Docs vivos a atualizar no mesmo PR

`status-aplicar.md` (campos, somar, dados da CD, botão no fim), `status-na-mesa.md` (número da etiqueta, quem vê o Congelando), `status-destaque.md` (avisos,
"Soltar", cartão da cobrança), `relogio-da-historia.md` (a conta, a volta, a parada antes da morte, o painel) e `troca-de-mapa.md` (a conta na troca).
Os tokens novos (§4.5) entram também no Design System, que é o espelho deles.

### 4.13 O botão de regime com turno aberto [PO, 2026-12-30]

O servidor recusa a troca Livre ↔ Disputado com turno aberto, até para repetir o regime atual (PR #161 do back, já no `main`; contrato: `match-combat-ws.md`,
`change_round_mode`).

- Com turno aberto (`openTurn`, inclusive na reconexão), a opção que **não** está valendo fica desligada; a que vale continua acesa.
- Padrão dos botões desligados da mesa: `aria-disabled` e `Tooltip`, no toque e no mouse, com "Feche o turno antes de trocar o regime.".
- Vale nos dois lugares do `RoundModeSwitch`: o topo da mesa (`HeaderRound`) e o topo da Fila, no celular em pé.
- Fechar um turno e abrir o seguinte no mesmo comando não religa o botão, nem por um instante.
- O erro do servidor ("Feche o turno aberto antes de trocar o regime do round.") continua no banner, para o caso de os dois se cruzarem.
- Doc vivo: `docs/dev/match/layout-da-mesa.md`. Mockup: a última seção do `f2-teste-v2`, no celular e no computador.

## 5. Fase 2: teste pedido pelo mestre

### 5.1 Objetivo e limites

O mestre pede um teste a um ou mais personagens. Cada jogador rola o do seu num cartão sobre o mapa. O mestre acompanha, decide as trocas de perícia e conclui. Cada um lê
no histórico o que lhe cabe.

**Fora desta fase:** testes dentro da ação e da reação (fases 3 e 4); Furtividade, busca e `perception_updated` (percepção); cartão ao vivo para os testes que o sistema
rola sozinho, que só entram no histórico, como na fase 1. A exceção é o Atordoado que vem do dano de uma falha (§5.7).

**O servidor não faz, e a tela não oferece:** cancelar um pedido, editar um pedido já enviado, tempo-limite, mostrar um teste a mais gente depois.

**O visual ainda vai mudar** [dono, 2026-12-30]. Com esta fase funcionando, o dono redesenha as telas com o designer, e isso vira uma fase própria (§3). Por isso:
- a lógica mora em módulos puros, com teste: montar o pedido, os textos do resultado, a fila do cartão, a conclusão automática, as linhas do histórico. O componente só
  desenha;
- isso **não** afrouxa a tela desta fase, que fica **igual ao mockup**, como na fase 1.

Os desenhos das versões 1 a 3 foram aprovados pelo dono. O que nasceu depois está marcado [PD, revisar] e listado na §8.

### 5.2 O que vale em todas as telas

- **Mockup: `f2-teste-final`** (§1). É o único conjunto que vale. As versões 1 a 4 são a história de como se chegou nele. O código que o desenhou está em
  `.local/prototipo-testes-de-pericia-f2/`: comece pelo `LEIA-ME.md`.
- **Contrato:** `match-skill-tests.md`, §§1 a 15 e "Mudanças da fase 3, PR 2"; `match-history.md`, "Testes de perícia no histórico".
- **Reaproveite da fase 1** (nomes da branch em 2026-12-30; confira no `main`): `skills/` (`SkillPicker`, `skillSubjects`, `DifficultyDice`), o jeito do
  `useRecoveryPicker` (o diagrama por cima, com o foco devolvido), os formulários de status, `useStatusCommand` como modelo de comando pendente, `touchArea` e o `action`
  do `StageNoticeBox`.
- **Nenhuma cor nova.** Todos os tokens usados já existem.
- **Botão que envia** fica desligado do toque até a resposta (o lote ou o erro). Sem conexão, fica desligado com "Sem conexão com a mesa.". Todo botão desligado usa
  `aria-disabled` e `Tooltip` com o motivo, no toque e no mouse.
- **Alvo de toque de 44 px** em tudo. Onde o desenho é menor (botões de grupo, "＋ status", Aceitar, Negar, Mudar, Concluir, "Tirar daqui", "Os outros"), a área cresce sem
  mudar o desenho.
- **Largura do painel, não da tela** [PD, revisar]: duas colunas ou linhas que recolhem dependem da largura do próprio painel, porque em pé, de 900 a 1279, a Fila toma
  320 px ao lado dele. O protótipo mede a tela; não copie essa parte.
- **Nomes de perícia e atributo** saem de `skillSubjects`. Tato diz o jeito, menos no Toque: "Tato (equilíbrio)", "Tato (preempção)" [PD, revisar].
- **Nomes de personagem** passam pelo `nameOf` da página: quem o jogador não conhece é "Desconhecido".

### 5.3 A aba Testes do mestre

- **Navegação:** item novo "Testes" (`GiD10`) logo antes de "Partida", no arranjo dividido e no empilhado. A ordem dos outros não muda. "Partida" troca o 🎲 por
  `GiTabletopPlayers`, para o dado ser só dos testes. A aba é "por enquanto" [dono]: deixe o conteúdo num componente só, fácil de mudar de lugar.
- **Sem nenhum pedido na aba,** o painel é o formulário [dono], sem faixa. **Com um pedido,** aparece a faixa "Pedir teste" | "Resultados".
- **Ao entrar na aba:** abre "Resultados" se algum pedido ainda espera alguém; senão, "Pedir teste". Pedir leva a "Resultados". Com a aba aberta, ela não troca de lado
  sozinha.
- **O número** na navegação e em "Resultados" conta as trocas que esperam a decisão do mestre. Sem troca, não há número.
- **O rascunho sobrevive**, enquanto a página estiver aberta, a trocar de aba, abrir uma ficha e ter o pedido recusado. Só o pedido aceito limpa o formulário, inteiro,
  para um dano ou status de antes não entrar escondido no próximo.

### 5.4 O pedido

**Ordem, igual em todas as telas:** O que testar · De que jeito (só com Tato) · Quem testa · CD · Quem vê · Rolagem · Se falhar · Ajuste por personagem. O botão fica
preso no pé do painel [dono]. Só "O que testar" começa vazio.

**Aberto ou em linha**
- **Painel de 600 px ou mais** (o tablet em pé): tudo aberto em duas colunas. A segunda começa na Rolagem, e o botão se alinha a ela. **Tela de 1600 px ou mais:** tudo
  aberto numa coluna.
- Nas outras, de "Quem vê" para baixo cada grupo é uma linha que recolhe e já diz o que vai valer. "Ajuste por personagem" é sempre linha, e só existe com dois ou mais
  marcados.
- Abrir uma linha não fecha as outras. Em caixa de até 310 px, o rótulo fica em cima do resumo.

| Linha | O que ela diz fechada |
|---|---|
| Quem vê | "todos; a CD, depois do teste" · "quem testa; a CD, só o mestre" · "todos; a CD, antes do teste" · "só o mestre" |
| Rolagem | "normal" · "1 de vantagem, +2" · "passivo" |
| Se falhar | "nada acontece" · "Caído e D6 + 8 de dano" · "Caído, Sangrando e 10 de dano" |
| Ajuste por personagem | "todos iguais" · "1 diferente" · "2 diferentes" |

**Campos**

| Campo | Na tela | No fio |
|---|---|---|
| O que testar | botão que abre o diagrama (§6.1): folha no toque, janela de 800 com mouse. Escolher fecha, preenche e devolve o foco ao campo | `subject` |
| De que jeito | Toque (padrão), Equilíbrio, Preempção | `subject.face`: `touch`, `balance`, `preemption` |
| Quem testa | começa com todos os jogadores marcados | `characters[].characterId`, na ordem da lista |
| CD | 10, 15, **20** (padrão), 25, 30, 40, "outra" (0 a 999, começa no número que estava marcado) ou "dados" | `difficulty: { value }` ou `{ dice }` |
| Vantagem | Desvantagem, Normal, Vantagem; fora do Normal, 1 a 10 | `bias`: negativo, 0 ou positivo |
| Modificador | começa em 0, aceita negativo | `modifier` |
| Dados | Rola (padrão) ou Passivo | `passive` |

**Quem testa**
- É a `ApplyToBox`, com a coluna "Testa" e dois botões em cima da lista. "Todos os jogadores" e "Todos os NPCs" **acendem quando isso é verdade** [dono], mesmo marcados
  um a um. Tocar no aceso desmarca o grupo; no apagado, marca, sem mexer no outro. Grupo vazio não tem botão. Quem entra depois na mesa não entra marcado, e o botão do
  grupo apaga.
- Fechada, diz o grupo quando ele está inteiro e sozinho ("Todos os jogadores", "Todos os NPCs", "Todos"), com os nomes embaixo; senão, os nomes.
- **Mortos** ficam no fim da lista, desmarcados e fora dos dois grupos, mas podem ser marcados [PD, revisar].

**CD em dados** [PO]: a mesa do Preso (fase 1), com dois caminhos. O texto da mesa vazia passa a vir de quem usa o componente.
- Mesa vazia: "Toque nos dados para juntar até 8." (com mouse, "Clique").
- **Sem rolar na tela:** vai `{ dice }`. Embaixo: "Sem rolar aqui, o sistema rola uma vez, ao pedir. O número vale para todos."
- **Rolados na tela:** o número toma o lugar do ícone no botão "dados", cai no campo "CD (o resultado que saiu nos dados; ajuste se quiser)" e vai `{ value }`.

**Quem vê o teste**

| Opção | No fio | Linha embaixo |
|---|---|---|
| Todos | `public: true` | "Quem não enxerga o personagem no mapa não vê o teste dele." |
| Só quem testa | `public: false` | "Cada jogador vê só o teste do próprio personagem." Só com NPCs marcados: "NPC não tem jogador: só você vê." [PD, revisar] |
| Só o mestre | `displayMode: "secret"` | "O sistema rola por todos agora, e os jogadores nem sabem que houve teste." |

- **O começo segue a perícia** e muda junto com ela, com o jeito do Tato e com os status da falha, até o mestre tocar no campo. A regra é a da §7 do contrato, com a
  tabela `skillTestPrivateByDefault` e a visibilidade padrão dos status (a mesma do formulário deles). Serve só para mostrar: **mande `public` apenas se o mestre tocou**,
  e o servidor calcula.
- Quando é um status da falha que muda o começo para "Só quem testa", uma linha embaixo dos status diz por quê [PD, revisar]: "Os outros não veem Sangrando, então só quem
  testa vê este teste. Mude em Quem vê, se quiser."

**Quem vê a CD** (some em "Só o mestre")

| Opção | Quando o teste é de "Só quem testa" | `displayMode` |
|---|---|---|
| Todos | Quem testa | `explicit` |
| **Todos, depois do teste** (padrão) | Quem testa, depois do teste | `afterRoll` |
| Só o mestre | Só o mestre | `hidden` |

Em "Só o mestre", a linha embaixo: "Os jogadores veem o total e se passou, nunca a CD."

**Passivo**
- O "?": "Passivo não rola: usa o valor base dos dados. Serve para quando o personagem não sabe do teste."
- Desliga a Vantagem, aqui e nos ajustes: com ela, o servidor rolaria.
- Com jogador entre os que testam e fora do "Só o mestre", uma linha avisa [PD, revisar]: "Ninguém rola, mas os jogadores veem o resultado. Para nem saberem do teste,
  escolha “Só o mestre” em Quem vê."

**O botão diz o que acontece**

| Quando | Botão |
|---|---|
| Algum jogador vai rolar | "Pedir a Jogador1" · "Pedir a 3 personagens" |
| Só NPCs, ou "Só o mestre": o sistema rola na hora | "Rolar agora por Capanga" · "Rolar agora por 2 personagens" |
| Passivo | "Testar Jogador1 agora" · "Testar 3 personagens agora" |
| Ninguém marcado | "Pedir teste", desligado |

Motivos do botão desligado, nesta ordem: "Escolha o que testar." · "Escolha quem testa." · "Escolha a CD." ("outra" apagada) · "Escolha os dados da CD." (mesa vazia) ·
"Quem segura não pode estar entre os que testam." (§5.5).

### 5.5 Se falhar, e o ajuste por personagem

**Status** [PD, revisar]
- "＋ status" abre **"Status se falhar"**: a mesma lista e os mesmos formulários de Aplicar status, folha ou janela, **sem** "Aplicar em", sem "Confira" e sem o Morto. O
  botão é "Usar se falhar". Entrar no Congelando por um teste é isto: o formulário da §4.5, sem mudança.
- Cada escolhido vira uma etiqueta (`StatusTag`). Tocar nela abre a edição, com "Tirar" e "Salvar". Escolher na lista um que já está lá também abre a edição dele: não se
  repete.
- No fio, cada item é o `apply_status_effect` sem `characterIds` e sem `actionId`. Use o mesmo `toParams`, com `visibility`, `alias` e `bringAlong`.
- **Uma linha no fim do formulário:** "Em quem já tem este status, soma." (Sangrando, Queimando, Envenenado, Atordoado) ou "Quem já tem este status fica como está." (os
  outros).
- **Preso por algo:** em "Definir depois", "Quem falhar fica preso até você definir a CD ou tirar o status."; nos dados sem rolar, "Sem rolar aqui, o sistema rola quando
  alguém falhar, uma vez para cada um."
- **Preso por alguém:** quem está marcado em "Quem testa" aparece desligado em "Quem segura", com o motivo. Se o mestre marcar depois, "Pedir" trava com a frase do
  servidor.

**Dano**
- Nenhum (padrão), Número (começa em 10, mínimo 1) ou Dados (até 8, mais "Somar aos dados"). Vai `damage: { value, dice, defendable }`. O bruto é a soma dos dois.
- "A Defesa reduz este dano" começa **marcado**. O padrão do servidor é o contrário: mande sempre `defendable`.
- Aqui não se rola na tela: o servidor rola uma vez, no pedido, e o número vale para todos. Mesa vazia com 0 para somar é o mesmo que Nenhum.

**Ajuste por personagem**
- Uma linha por marcado: "igual a todos" ou o que muda ("CD 25, 1 de vantagem"). Aberta: CD, Modificador, Vantagem, Se falhar e "Voltar a ficar igual a todos".
- **"Se falhar":** Igual a todos (não vai no fio), **Nada acontece** (`failure: {}`), **Outra coisa** (o `failure` inteiro: troca o status **e** o dano do lote, não
  soma).
- Só vai no fio o campo que é diferente. Valor próprio igual ao de todos não é diferença e não conta no resumo. CD vazia vale a de todos, e é como começa quando a CD do
  lote está em dados ainda não rolados.
- Se o mestre muda o valor de todos depois, os iguais acompanham e os ajustados ficam. Desmarcar e marcar de novo não perde o ajuste.

### 5.6 Enviar o pedido

- **Deu certo** é o primeiro lote com um `id` que a tela não conhecia; **não deu** é um `error` de `request_skill_test`. Se a conexão cair no meio, decida pelo
  `match_full_state`: veio um lote novo, deu certo; não veio, o botão volta com o rascunho intacto.
- **Recusa:** a frase do servidor num `ErrorBox` em cima do botão, e o formulário como estava. Some no próximo envio. Não vai ao banner.
- **NPC, "Só o mestre", passivo e falha automática já voltam resolvidos.** Um pedido em que todos são assim nasce terminado.

### 5.7 Os resultados

O mais novo fica em cima. Um pedido em que ninguém espera mais nada já se mostra como terminado, mesmo antes do `concludedAt`.

**Cabeçalho**
- **Título:** o lote não tem assunto próprio. Use o que mais aparece em `tests[]` (empate: o do primeiro) [PD, revisar].
- **CD:** a que mais aparece. Quem tem outra mostra a sua ao lado do nome ("CD 25"). Se foi o sistema que a rolou, uma linha mostra os dados: "CD rolada: 5 + 6 + 6" [PD,
  revisar].
- **"Se falhar: Caído e 14 de dano"**, com o dano já somado. Sem consequência, sem linha.
- **Quem vê** [PD, revisar]:

| `displayMode` | `public: true` | `public: false` |
|---|---|---|
| `explicit` | "Todos veem a CD" | "Quem testa vê a CD" |
| `afterRoll` | "Todos veem; a CD, depois do teste" | "Quem testa vê; a CD, depois do teste" |
| `hidden` | "Todos veem; a CD, só você" | "Quem testa vê; a CD, só você" |
| `secret`, ou `public: false` só com NPCs | "Só você vê", com o olho riscado | idem |

**Linhas:** quem espera decisão sobe para o topo; os outros, na ordem de `tests[]`.

| Estado | À direita | Embaixo do nome |
|---|---|---|
| `awaiting` | "ainda não rolou" | |
| `swapRequested` | "pediu outra perícia" | a caixa da troca (§5.8) |
| `rolled` | o total; "passou por 2", "falhou por 6" ou "passou, igual à CD" | "Acrobacia 9 + 8 + 5" |
| passivo (`outcome.passive`) | idem | "Visão 9 + 11 (passivo)" |
| falha automática (`outcome.autoFailed`) | "—"; "falhou sozinho" | a causa, de `autoFailedBy`: "Inconsciente", "Visão anulada" |
| `notRolled` | "—"; "falhou" | "não rolou" |

- **A conta** é `skillValue` + os dados de `dice` (só os que valem; no passivo, `diceTotal`) e, quando houver, ", modificador +2", ", 1 de vantagem" ou ", 2 de
  desvantagem" (os líquidos de `outcome`), ", crítico: 29 × 2", ", erro crítico: metade de 10". O `total` já vem dobrado ou pela metade.
- A conta quebra só entre um pedaço e outro, nunca no meio de um.

**O que a falha causou** (`consequence`), numa linha embaixo:
- "−5 de Vida (14 de dano, Defesa 9)"; sem `defendable`, só "−14 de Vida"; dano final 0, "sem perder Vida (14 de dano, Defesa 16)"; com `defenseRoll` rolado, "Defesa
  rolada 9".
- **Status aplicados**, com ícone e nome. `applied` traz ids: procure na lista de status do personagem; se o efeito já não estiver lá, use os de `failure.statuses` menos
  os `skipped`.
- **Já tinha** (`skipped`): "já estava Caído"; nos sentidos, "já estava com Visão prejudicada".
- **`died`:** o ícone do Morto e "Morreu".
- **Atordoado pelo dano:** vem à parte, em `automatic_tests`, com `cause: "skillTest"`, `batchId` e `characterId`. Junte na linha da pessoa: "Atordoado 3 (Tenacidade 6
  contra 9)". Quem aguentou não ganha linha. Essa mensagem não volta na reconexão: depois de recarregar, só o histórico mostra.

**Terminados:** ficam na aba até o mestre tocar em **"Tirar daqui"**, no máximo 5 (o mais antigo sai sozinho) [PD, revisar]. Tirar só limpa a aba do mestre: não manda
nada, e nada muda para os jogadores. Ao lado: "O resultado fica no histórico." ou, se foi pedido com um turno que ainda está aberto, "Vai para o histórico quando o turno
fechar.". Recarregar a página também os tira, porque o servidor só devolve os abertos.

### 5.8 Decidir a troca

- **Aceitar** manda `accept`; **Negar**, `deny`. Os dois valem no toque, sem confirmação.
- **Mudar** abre "Jogador2 testa com", folha ou janela de 800: o diagrama com a perícia pedida já escolhida e a original apagada, a CD e a Vantagem de agora (−10 a 10) e
  o botão "Usar Evasão". Com Tato, "De que jeito" fica no pé, junto dos números.
- No fio: se a escolhida é a que o jogador pediu, `accept`; se é outra, `replace` com `subject`. `difficulty` e `bias` só vão se o mestre mexeu neles.
- Os dados são os que já caíram: nenhuma decisão rola de novo, e a tela diz isso.
- Se o teste sair de `swapRequested` com a folha aberta, ela fecha.

### 5.9 Concluir

- **Automático:** quando ninguém mais espera nada, a página do mestre manda `conclude_skill_test_batch` sozinha. Vale para o pedido que já nasce resolvido e para um
  aberto que volta no `match_full_state` nessa situação (o mestre estava fora quando o último rolou). Sem isso, o lote voltaria aberto para sempre.
  - `rollMissing` leva a preferência guardada (`skillTestRollMissing`), não a caixinha da tela: concluir grava a escolha como preferência.
  - **Uma vez por lote** a cada conexão, por `sendUntracked`: pelo `sendRaw`, um erro de outro comando do mestre seria atribuído a este.
- **Na mão:** enquanto falta alguém, o pé do pedido tem "Rolar por quem falta" (começa na preferência guardada) e "Concluir". A linha embaixo diz o que acontece:

| Caixinha | Sem troca pendente | Com troca pendente |
|---|---|---|
| marcada | sem linha | "A troca pendente fica negada." |
| desmarcada | "Quem não rolou falha." | "Quem não rolou falha. A troca pendente fica negada." |

### 5.10 Os avisos do mestre

Só quando ele **não** está vendo "Resultados". São `StageNotice`, na pilha de avisos do palco.

- **Troca pedida:** "**Jogador2** rolou Acrobacia e quer usar **Evasão**.", com o botão "Decidir", que abre "Resultados" naquele pedido. Não some sozinho. Com mais de
  uma, um aviso só: "**2 jogadores** querem usar outra perícia." [PD, revisar]. O X fecha o aviso, o número continua na aba, e ele só volta com uma troca nova.
- **Todos rolaram** [PD, revisar]: "**Acrobacia**: todos rolaram. 4 passaram e 1 falhou.", por 10 s. Variações: "Todos passaram.", "Todos falharam."; com um personagem
  só, "**Acrobacia**: Jogador1 rolou e passou.". Não aparece no pedido que nasceu resolvido nem no que o próprio mestre concluiu na mão.

### 5.11 O cartão do jogador

É o primeiro item da pilha de avisos do palco (`StageNotices`), com a largura dela. **Não existe aba nova para o jogador.**

**Um de cada vez** [PD, revisar]
- Cada teste de um personagem dele é um item. Dois personagens no mesmo pedido são dois itens. A ordem é a dos lotes (`createdAt`) e, dentro do lote, a de `tests[]`.
- **O cartão só muda quando o jogador manda**, nunca porque chegou outra coisa. No resultado, o botão "Próximo teste: Visão" (ou "Próximo resultado: Visão") e o X fazem o
  mesmo: fecham este e mostram o seguinte. Enquanto ele ainda vai rolar, uma linha avisa: "Depois deste: Reflexo" ou "Depois deste: Reflexo e mais 1". Se o próximo é de
  outro personagem dele, o nome vem na frente: "Próximo teste: Kurt, Visão".
- Esperando o mestre decidir a troca, o mesmo "Próximo teste" deixa o item de lado; ele volta à fila como resultado quando o mestre decidir.
- Ao trocar de item, ignore toques por 400 ms: o "Rolar" do seguinte nasce onde o dedo acabou de tocar.
- **Não tem X enquanto espera o jogador rolar ou o mestre decidir.** O próprio resultado fica até ele fechar. Fechado, não volta, e aquele lote acabou para ele, mesmo que
  outros ainda rolem.
- **Ao entrar na mesa,** só entram na fila os testes dele ainda sem desfecho. Numa queda de conexão sem recarregar, o que ele deixou esperando e já se resolveu entra como
  resultado. Se o lote não voltou no `match_full_state`, foi concluído enquanto ele estava fora: o item sai, e o resultado está no histórico.

**Camada** [PD, revisar]: enquanto o cartão espera a rolagem, a pilha `StageNotices` sobe para **61**, acima da ficha, do painel e da gaveta do Histórico, porque a mesa
está esperando por ele. Depois de rolar, volta a 50. Volta também com "Usar outra perícia" aberta, para o cartão ficar atrás do véu dela. Acrescente à pilha comentada em
`MatchStageTemplate.styles.ts`.

**O que ele mostra**

| Estado | Em cima | Embaixo da perícia | Botões |
|---|---|---|---|
| `awaiting` | "Jogador1, faça um teste" | "CD 20" (`explicit`), "A CD aparece depois de rolar" (`afterRoll`) ou "A CD é segredo" (`hidden`) | "Rolar", "Usar outra perícia" |
| `swapRequested` | "Jogador1 já rolou" | "O mestre decide se vale Evasão. O resultado aparece em seguida." | |
| `rolled`, `notRolled` | "Jogador1" | "CD 20" ou "A CD é segredo" | X; "Próximo teste…" se houver |

- **O resultado:** os dados, o total e "Passou por 2", "Falhou por 4" ou "Passou, igual à CD". Em `hidden`, só "Passou" ou "Falhou". Falha automática é "Falhou sozinho",
  **sem número** (o `total` vem 0). Borda e texto verdes ou vermelhos, sempre com a palavra.
- **A conta** [dono]: a imagem mostra "9 + 8 + 5 = 22", e o 9 depende da L2 (§7). **Sem a resposta da PO,** desenhe os dados lado a lado, sem "+", e o total. Não calcule
  o 9 por subtração. No crítico, "crítico: total dobrado" e "erro crítico: total pela metade"; com a L2, "crítico: 29 × 2" e "erro crítico: metade de 11".
- No celular estreito tudo diminui. Nome comprido quebra com hífen ("Autoconhe-cimento"); se nem assim couber, a conta desce para a linha de baixo.

**A nota** [PD, revisar], uma por linha, nesta ordem:

| Quando | Texto |
|---|---|
| a troca foi decidida | "O mestre aceitou Evasão no lugar de Acrobacia." · "O mestre não aceitou Evasão." · "O mestre trocou Evasão por Reflexo." |
| `producer: "system"`, com `dice` | "O sistema rolou por você." |
| `notRolled` | "O mestre fechou o pedido antes de você rolar." |
| passivo: `producer: "system"`, com `total`, sem `dice` e sem `autoFailed` | "Teste passivo: ninguém rola, vale o valor base dos dados." |
| `autoFailedBy` com nomes | "Por causa de", com as etiquetas dos status |
| `autoFailedBy: []` | "Por um efeito que você não conhece." |

A nota da troca sai da comparação com o que a tela mostrava antes: o contrato não a repete. Depois de recarregar, não há nota.

**Os outros** (só se ele lê o teste de mais alguém no mesmo lote): "Os outros: 2 de 4 rolaram" ("1 de 1 rolou"), fechado, com a seta. Conta quem já tem desfecho. Cada
linha tem nome, total e "passou por 4", "ainda não rolou", "esperando o mestre", "não rolou, falhou" ou "falhou sozinho"; em `hidden`, só "passou" ou "falhou".

**Quem só assiste** [PD, revisar]: um lote em que ele não testa vira um cartão com título, CD e a mesma lista. Tem X desde o começo, some 10 s depois do último resultado
(com o anel dos avisos, que segurar pausa) e só aparece quando não há cartão próprio. Vários, um de cada vez, na ordem de chegada. Ao entrar na mesa, só volta se alguém
ainda vai rolar.

**Leitor de tela:** o cartão é uma região `aria-live="polite"`. **Não leve o foco sozinho ao "Rolar":** quem estivesse digitando rolaria sem querer.

### 5.12 Usar outra perícia

- Folha no toque, janela de 800 com mouse, com o diagrama. A perícia original fica apagada, e cada uma mostra **o valor da ficha dele** (`useCharacterSheet`: `.value` nas
  perícias, `.power` nos atributos; as chaves vêm com a primeira letra minúscula).
- Abre sem nada escolhido, com o botão desligado: "Escolha o que usar." [PD, revisar]. Depois, "Rolar e pedir Evasão" manda `roll_skill_test` com `swapTo`. Com Tato, "De
  que jeito" fica no pé.
- O texto diz a ordem das coisas: "Você já rola com ela. O mestre decide se vale no lugar de Acrobacia, e só depois você vê o resultado."
- Se o teste sair de `awaiting` com a folha aberta (o mestre concluiu), ela fecha, e o cartão mostra o que houve.

### 5.13 O histórico

- **Onde entra:** pedido sem turno aberto, cartão próprio (`kind: "skillTestBatch"`); com turno aberto, dentro do cartão do turno (`turns[].skillTestBatches`), embaixo
  das linhas dele. O segundo só existe depois que o turno fecha.
- **Mestre:** "Teste de Acrobacia" e a CD; uma linha por pessoa com total e desfecho; embaixo, só o que foge do comum: "CD 25", "crítico", "erro crítico", a causa da
  falha automática, "com Evasão, no lugar de Acrobacia" e o que a falha causou. O `secret` leva o olho riscado e "Só você vê.".
- **"no lugar de Acrobacia"** só quando a maioria do lote testou a mesma coisa; sem maioria, "com Evasão". Num lote de uma pessoa só, uma troca aceita não aparece como
  troca: o histórico não guarda a perícia original.
- **Jogador:** as mesmas linhas, com o que o servidor mandou. Nunca a Vida nem os status da falha, menos o Atordoado, se ele o lê (`automaticTests`). Um lote pode vir com
  `tests: []` e só o `automaticTests`. `autoFailedBy` vem sempre `[]` no histórico: escreva só "falhou sozinho".
- **Sem número:** quem não rolou é "não rolou, falhou", e quem falhou por um status, "falhou sozinho". **Lote ainda aberto** mostra "ainda não rolou" em quem falta.
- **Os eventos de status que a falha criou** [PD, revisar]: no mestre, o `applied` cujo efeito está em `consequence.applied` já aparece na linha da pessoa; tire-o da
  lista solta, a não ser que ele tenha "Revelar". Os `edited` (soma) e, no jogador, todos, continuam soltos.
- **A Vida perdida com turno aberto:** o servidor só grava o lote quando o turno fecha, mas a linha ao vivo de `hp_changed` some na primeira vez que o histórico recarrega
  (`REST_COVERED`, em `historyRows.ts`). Com turno aberto, mantenha essa linha até um histórico buscado depois do `turn_closed`.
- **Recarregar:** `skill_test_batch_updated` entra em `HISTORY_TYPES`, com a mesma junção de pedidos da fase 1.

### 5.14 O fio

- `skill_test_batch_updated` entra em `COMBAT_TYPES` (`useMatchWs.ts`), junto do `automatic_tests` que a fase 1 acrescentou.
- **O lote vem inteiro: substitua o de mesmo `id`**, sem mesclar. Mestre e jogador recebem formas diferentes no mesmo `type` (no mestre, `difficulty` é objeto; no
  jogador, número): dois tipos, escolhidos pelo papel.
- **Campo ausente é "ele não vê".** Não complete, não calcule e não mostre um zero no lugar.
- **Ordem de chegada:** o lote, a Vida, as ações canceladas, a peça, os status e, por último, os testes automáticos. Nenhuma tela pode depender de tudo chegar junto.
- **Reconexão** (`match_full_state`): `skillTestBatches` traz só os abertos e **substitui** os abertos da tela. No mestre, os terminados que estão na aba ficam, e um
  aberto que não veio sai: foi concluído, e está no histórico. `skillTestRollMissing` e `skillTestPrivateByDefault` vêm só para o mestre.

| Recusa | O que a tela faz |
|---|---|
| `skill_test_state` ou `skill_test_not_found`, de qualquer comando | nada: o teste já foi resolvido, e a mensagem do lote diz o que houve. A folha "Mudar" fecha |
| qualquer outra de `request_skill_test` | `ErrorBox` em cima do botão (§5.6) |
| qualquer outra de `decide_skill_test_swap` | `ErrorBox` na folha "Mudar", se aberta; senão, banner |
| as demais | banner, e o botão volta a funcionar |

Decida pelo `code` e pelo `sentType`, nunca pelo texto. A `message` já é a frase da tela. Acrescente a `bySentType` (`combatErrorMessages.ts`): "Não foi possível rolar o
teste", "Não foi possível decidir a troca", "Não foi possível concluir o pedido".

### 5.15 Dependências para despachar

1. **A fase 1 mergeada.** Esta fase usa o diagrama, os nomes, a mesa de dados e os formulários dela.
2. **O dono olhar as decisões novas** (§8, do nº 8 em diante).
3. **L2 e L3 não travam** (§7). Cada seção diz o que fazer sem elas.
4. O back do `main` (conferido até `27ac56af`) já tem todo o resto. Rode as migrações antes de testar.

### 5.16 Armadilhas

- **`total: 0` da falha automática** não é um resultado: nunca mostre o número.
- **`subject` muda** quando a troca é aceita ou trocada. Quem precisa do original (a nota do jogador) guarda antes de substituir o lote.
- **`skipped` traz só o tipo**, não qual sentido. Com dois sentidos na mesma falha, use os ids de `applied`.
- **O padrão de `public` depende também do Congelando:** enquanto `freezing` não estiver em `PUBLIC_KINDS` (§4.9), ele conta como escondido, igual no servidor.
- **O lote muda a cada clique de qualquer jogador.** O mapa não pode redesenhar por isso: confira com o Profiler, no celular fraco.
- **O X da ficha pode ficar atrás do cartão** no celular em pé. A ficha tem de continuar fechando pelo arrasto e pelo toque fora.
- **O acento de "CONSCIÊNCIA E CORPO"** sai cortado hoje na folha de status, no celular: é um defeito do site (`StatusBottomSheet`). Se a fase 1 não o corrigiu, corrija
  aqui: `DragZone` com 8 px embaixo e `ScrollBody` com `padding-top` de 4 px (está em `mudancas-no-front.diff`).

### 5.17 Como provar

- Mesa do `go run ./cmd/devseed`, com **mestre e jogador**, nas contas do seed. Nunca derrubar a aba do dono. As larguras são as da §4.11, mais **1600 × 900**.
- **Igual ao mockup:** cada imagem do `f2-teste-final` ao lado da tela pronta, no mesmo tamanho e com densidade 2. O fundo (topo, mapa e navegação lisos) não conta. As
  capturas ficam fora do repositório.
- **O segredo, no fio e na tela:** com o teste em "Só o mestre", o jogador não recebe quadro nenhum; com a CD em "Só o mestre", o quadro dele não tem `difficulty` nem
  `margin`. Confira nos quadros do WebSocket.
- **Os caminhos do pedido:** só NPC; NPC e jogador juntos; passivo; "Só o mestre"; um personagem com CD e consequência próprias; Preso por alguém que também testa;
  Sangrando, que muda o padrão de quem vê.
- **As três respostas à troca**, e "Mudar" com CD nova. Concluir com troca pendente, com a caixinha marcada e desmarcada.
- **Dois pedidos seguidos** ao mesmo jogador, e um pedido com dois personagens dele: a fila, a ordem e o toque duplo no "Rolar".
- **F5 em cada passo**, no mestre e no jogador. Fechar a página do mestre, o último jogador rolar, e o mestre voltar: o pedido se conclui sozinho.
- **Com turno aberto:** o dano da falha, a linha ao vivo da Vida e, depois de fechar, o lote dentro do cartão do turno.
- **Falha que derruba, atordoa e mata**, para ver a linha da consequência e a fila sem as ações perdidas.
- **Com a ficha aberta no celular,** o cartão aparece por cima, e a ficha ainda fecha.
- **Testes automatizados:** o montador do pedido (cada linha das tabelas da §5.4, `public` ausente, `failure: {}`, só as diferenças do ajuste); os textos do resultado; a
  fila (chegada, troca pendente, reconexão, dois personagens); as notas; a conclusão automática uma vez só; as linhas do histórico.
- **Não regredir:** aplicar e editar status, os avisos da fase 1, a navegação e o mapa parado.
- **A validação manual do dono é só no fim de todas as fases** [dono]. Liste no PR o que ele deve olhar.

### 5.18 Docs vivos a atualizar no mesmo PR

`docs/dev/match/testes-de-pericia.md`, **novo**: a aba, o pedido, os resultados, o cartão e a fila, a conclusão automática, o histórico (com uma linha no `CLAUDE.md` do
front). `layout-da-mesa.md` (o item novo da navegação e a camada 61), `status-aplicar.md` ("Status se falhar") e `status-destaque.md` (os avisos do mestre).

## 6. O que já está decidido para as próximas

O escopo das fases 3 a 6 está na §3. Cada uma ganha a sua seção aqui, com mockups aprovados, antes de ser despachada.

- A CD em dados é sempre a mesma mesa, com os dois caminhos: rolar e ver, ou mandar os dados [PO].
- O cartão do jogador (§5.11) serve também aos testes da ação e da reação.
- O painel vem preenchido ao trocar entre repelir e ataque; a finta aceita um alvo só, travado no front [dono].

### 6.1 O diagrama de perícias [dono, 2026-12-30]

**Um componente só, para mestre e jogadores, em todo lugar em que se escolhe um teste:** o campo "Teste" dos status (fase 1), o pedido do mestre, mudar a troca, usar
outra perícia (fase 2) e os testes da ação (fase 3). Nasce na fase 1. Mockup: `f1-teste-v1`. Código: `skillPicker.tsx` do protótipo.

- **Arranjo: "tudo em volta"** [dono, 2026-12-30], com as perícias em volta do losango. **É provisório:** o dono vai redesenhar a apresentação com o designer. Por isso, quem usa
  o componente só passa a escolhida e recebe a nova; ninguém de fora conhece o losango, a ordem nem as listas. Trocar o desenho depois é trocar um arquivo.
- **Ordem, a do rascunho do dono:** RES: Vitalidade, Energia, Defesa. Con: Tenacidade, Curar, Respiração. SEN: Visão, Audição, Olfato, Tato, Paladar. Dex: Reflexo,
  Furtividade, Precisão. FLX: Acrobacia, Evasão, Deslizar. Cel: Ligeireza, Repelir, Finta. AGI: Aceleração, Freio, Rapidez. Str: Agarrar, Forçar, Carga.
- **Em lista:** Mental (Resiliência, Adaptabilidade, Julgamento, Criatividade) e Nen (Foco, Força de Vontade, Autoconhecimento, Controle de Aura), só com o título "Nen".
  MOP e AOP não fazem teste. Os atributos mentais intermediários ficam fora até o desenho do diagrama mental fechar.
- Todo atributo também se testa: tocar nele escolhe o atributo.
- **Tato aparece uma vez.** Depois de escolhido, a tela pergunta o jeito: Toque (padrão), Equilíbrio ou Preempção.
- O losango é o `GlowDiagram` com a geometria física, já aceso, sem a animação de entrada. As siglas são as da ficha. A ficha não muda.
- A escolhida fica no verde de selecionado e o atributo dela ganha o contorno verde. A que está sendo trocada fica apagada e não se toca. Para o jogador, cada uma mostra o valor
  da ficha dele.
- Linhas de 44 px no toque, em qualquer tela; 34 px só com mouse. Ao abrir com uma já escolhida, a tela rola até ela.
- **Leitor de tela:** cada sigla tem o nome inteiro do atributo ("Constituição"), e a escolhida diz que está escolhida.

**Medidas** (as do protótipo; px, salvo quando dito):

| Peça | Medida |
|---|---|
| Colunas | três: Str, AGI, Cel à esquerda, alinhadas à direita; RES, losango, FLX no meio, centralizados; Con, SEN, Dex à direita, alinhadas à esquerda. Vão de 4; o meio tem no máximo 320 (262 com mouse) |
| Grupo de um atributo | raio 10, fundo `alpha(surfaceRecessed, .62)` |
| Linha | fonte 14,5 e margem interna 7; até 399 de largura, 13,5 e 5; com mouse, 14. Raio 8, peso 500. Escolhida: `brandAccent` com borda de 1 `actionConfirm`. Desligada: opacidade .4 |
| Losango | `PHYSICAL_GEOMETRY` recortada em `174 46 932 932`, tudo pintado de `physical` |
| Sigla | botão quadrado girado 45°, 18,6% da largura do losango, raio 18%; centro em (50%, 50,3%) + posição × 14,1%: RES (0, −2), Con (1, −1), SEN (2, 0), Dex (1, 1), FLX (0, 2), Cel (−1, 1), AGI (−2, 0), Str (−1, −1). Fundo `alpha(textPrimary, .045)`; fonte `min(7,4cqi, 24px)`, peso 700 |
| Sigla escolhida | `brandAccent` com contorno interno de 1 `actionConfirm`. O atributo da perícia escolhida: `alpha(brandAccent, .4)` com o mesmo contorno |
| Raios que saem dos lados | quatro, em degradê de `diagramLight` a `diagramPhysical` transparente; coordenadas e espessuras no protótipo |
| Mental e Nen | título de 28 de altura, `surfaceInput`, faixa de 3 em `diagramMental` ou `diagramNen`, fonte 13,5 e peso 700 |
| Onde ficam as listas | embaixo, em duas colunas, no celular em pé; ao lado, numa coluna de 210 (164 no celular deitado), a partir de 610 de largura e na janela de 800 |
| Celular deitado (até 540 de altura) | losango de 226; RES e FLX numa linha só; os outros grupos em duas colunas; o título sobe para a faixa do Voltar e do X |

## 7. Lacunas para a PO

- **L1 (fase 5):** o limite da Carga desconta as penalidades de status, inclusive de um status que o jogador não vê. Se a tela mostrar o limite da ficha, a recusa do
  servidor denuncia o status escondido. Adiada pelo dono para a fase 5.
- **L2 (fase 2):** o resultado do jogador deve mostrar o número que se somou aos dados [dono, 2026-12-30], e o contrato não o manda a ele. Falta também a PO dizer se a
  penalidade de um status que ele não vê pode aparecer nesse número. Sem a resposta, o cartão mostra só os dados e o total (§5.11).
- **L3 (fase 2):** o jogador não fica sabendo que foi o teste que tirou a Vida dele. Ao vivo, o dono do personagem recebe a perda (`character_hp_changed`), mas sem a causa.
  No histórico relido, ela some, porque a `consequence` é só do mestre. Sugestão: mandar ao dono do personagem o dano final no teste dele, ao vivo e no histórico. Sem a
  resposta, a Vida cai com o brilho de sempre na borda do mapa, o cartão não fala dela, e o histórico dele não a conta.

## 8. Decisões novas deste documento, para o dono revisar

Não travam o começo; todas são fáceis de trocar.

1. A etiqueta mostra um número só: o que falta para sair. A penalidade aparece com sinal ("−3"), e a desvantagem não aparece.
2. "Preso · CD 25" na etiqueta, para quem pode ver a CD.
3. A linha "Os outros veem só o nome e se ele está no frio ou se aquecendo." no formulário do Congelando.
4. ~~O aviso de Vida sem número~~: respondida pelo dono em 2026-12-30, vale a perda por segundo (§4.4).
5. A frase do Lento ao jogador, os textos do "Confira", o motivo do Aplicar bloqueado.
6. Somar em vários de uma vez: uma linha por pessoa e "cada um mantém o seu".
7. Campos lado a lado viram um embaixo do outro onde "Pontos para se recuperar" não cabe.

**Da fase 2** (nº 8 a 19), nascidas ao completar o desenho depois da v3:

8. **Um teste de cada vez** no cartão do jogador, e ele só dá lugar ao próximo quando o jogador toca (§5.11).
9. Enquanto espera a rolagem, o cartão fica por cima da ficha, do painel e do histórico (§5.11).
10. Quem só assiste a um pedido vê um cartão com X, que some 10 s depois do último resultado (§5.11).
11. As frases do cartão: por que falhou sozinho, quem rolou por ele, o que o mestre decidiu da troca (§5.11).
12. "Status se falhar": a mesma lista de aplicar status, sem "Aplicar em" e com o botão "Usar se falhar". A linha que diz se soma ou se fica como está (§5.5).
13. Um status escondido na falha deixa o teste só com quem testa, e uma linha diz por quê. O aviso do Passivo e a frase dos NPCs (§5.4).
14. Mortos no fim da lista e fora dos grupos, mas o mestre pode marcar (§5.4).
15. O aviso "todos rolaram", por 10 s, e um aviso só quando há várias trocas (§5.10).
16. No cabeçalho do pedido, a perícia e a CD da maioria, as frases de quem vê e "CD rolada: 5 + 6 + 6". No máximo 5 pedidos terminados na aba (§5.7).
17. No histórico do mestre, o status que a falha causou aparece na linha da pessoa, e não solto (§5.13).
18. "Usar outra perícia" abre sem nada escolhido (§5.12). Tato diz o jeito, "Tato (equilíbrio)" (§5.2).
19. Duas colunas no pedido pela largura do painel, não da tela (§5.2).
