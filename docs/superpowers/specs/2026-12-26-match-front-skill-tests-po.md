# Testes de perícia na mesa (front): design de produto

> Escrito pela sessão de Product Design (2026-12-26 a 2026-12-30). É o documento que quem planeja e implementa o front lê.
> A **fase 1 está fechada e pode ser despachada inteira**: prompt em `2026-12-26-match-front-skill-tests-prompt-f1.md`. As fases 2 a 6 têm
> escopo e ganham a seção delas antes de cada despacho.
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
   | `f2-teste-v2` | **só a última seção**, "Trocar o regime com turno aberto" (§4.13); o resto é da fase 2 | https://claude.ai/artifact/6BSHqM4eVrxusQoZYyJ8Rz |

   O `f1-congelando-v2` mostra "Mestre e alvo" como padrão de "Quem vê". **Vale "Todos"** (§4.4), como no `f1-status-final`.
3. **O código dos mockups**, a fonte das medidas, das cores e dos textos: `System_X_System_React/.local/prototipo-testes-de-pericia/`, no computador do dono (fora do git).
   Comece pelo `LEIA-ME.md`: como rodar, o endereço de cada imagem, o que copiar e o que não copiar. `mudancas-no-front.diff` mostra o que mudou em arquivos que já existem.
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

## 5. Fases 2 a 6

O escopo está na §3. Cada uma ganha a sua seção aqui, com mockups aprovados, antes de ser despachada.

## 6. O que já está decidido para as próximas

- A CD em dados é a mesma tela do Preso, com os dois caminhos: rolar e ver, ou mandar os dados [PO].
- Entrar no Congelando por teste usa o formulário da §4.5 na consequência da falha.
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
- **L2 (fase 2):** o resultado do jogador deve mostrar o número que se somou aos dados [dono, 2026-12-30], e o contrato não o manda a ele. Ver as notas.

## 8. Decisões novas deste documento, para o dono revisar

Não travam o começo; todas são fáceis de trocar.

1. A etiqueta mostra um número só: o que falta para sair. A penalidade aparece com sinal ("−3"), e a desvantagem não aparece.
2. "Preso · CD 25" na etiqueta, para quem pode ver a CD.
3. A linha "Os outros veem só o nome e se ele está no frio ou se aquecendo." no formulário do Congelando.
4. ~~O aviso de Vida sem número~~: respondida pelo dono em 2026-12-30, vale a perda por segundo (§4.4).
5. A frase do Lento ao jogador, os textos do "Confira", o motivo do Aplicar bloqueado.
6. Somar em vários de uma vez: uma linha por pessoa e "cada um mantém o seu".
7. Campos lado a lado viram um embaixo do outro onde "Pontos para se recuperar" não cabe.
