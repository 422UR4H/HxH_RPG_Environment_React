# Prompt: implementar a fase 1 dos testes de perícia no front

Você é o implementador do front do System X System. Responda sempre em português: o dono não lê inglês. Código, nomes de arquivo e títulos de teste em inglês; textos de
tela e comentários em português.

Raiz do projeto: `/home/azzurah/Documentos/HxH_RPG_Environment_Project/System_X_System_Project`. Os caminhos abaixo partem dela.

## 1. O trabalho

Implemente a **fase 1, "Status e relógio em dia"**, inteira, num PR só, no front (`System_X_System_React`). O back já está pronto no `main`, e você não mexe nele.

O dono aprovou os mockups tela por tela. **A tela pronta tem de ficar igual ao mockup**: mesmas medidas, cores, textos, ordem e alinhamento, em todos os aparelhos. Não redesenhe,
não simplifique e não acrescente nada. Se algo do mockup não funcionar na tela de verdade, diga no PR o que mudou e por quê.

| Entrega | Seção do spec | Mockup |
|---|---|---|
| Aplicar, editar, somar e tirar status na forma nova | §4.2 e §4.3 | `f1-status-final` |
| O campo "Teste" e o diagrama de perícias | §4.3 e §6.1 | `f1-teste-v1` |
| O número na etiqueta e na peça, e os avisos ao jogador | §4.4 | `f1-status-final`, `f1-congelando-v2` |
| Congelando, com a tabela do frio | §4.5 | `f1-congelando-v2` |
| A conta antes de o tempo andar ou voltar, o aviso de morte, o painel do relógio | §4.6 | `f1-relogio-v4` |
| O aviso "Soltar" | §4.7 | `f1-soltar-v1` |
| Os status no histórico | §4.8 | `f1-historico-v1` |
| O botão de regime desligado com turno aberto | §4.13 | última seção do `f2-teste-v2` |

## 2. Leia antes, nesta ordem

Tudo está no disco. O PR de docs (#139 do front) não precisa ser mergeado para você começar.

1. **O spec, inteiro:** `System_X_System_React/docs/superpowers/specs/2026-12-26-match-front-skill-tests-po.md`. Ele decide; este prompt só organiza o trabalho.
2. **Todas as imagens dos mockups:** `System_X_System_React/docs/superpowers/specs/2026-12-26-match-front-skill-tests-mockups/`, nas pastas da tabela acima. Olhe cada imagem, uma por uma,
   antes de planejar. Os links estão na §1 do spec. As outras pastas (`f1-status-v1` a `v5`, `f1-relogio-v1` a `v3`, `f1-congelando-v1`, `f2-teste-v1`) são versões velhas: ignore.
3. **O código dos mockups:** `System_X_System_React/.local/prototipo-testes-de-pericia/`. Comece pelo `LEIA-ME.md`: como rodar, o endereço de cada imagem, o que copiar e o que não copiar. Leia
   `src/status.tsx`, `src/skillPicker.tsx`, `src/cold.tsx`, `src/clock.tsx`, `src/release-history.tsx` e `mudancas-no-front.diff`. É dali que saem as medidas, as cores e os
   textos. Não adivinhe pela imagem o que o código diz.
4. **O Design System** (link em `System_X_System_React/src/styles/CLAUDE.md`) e os `CLAUDE.md` do front: raiz, `src/components/`, `src/styles/`, `src/pages/` e `src/features/diagrams/`.
5. **Os docs vivos das telas que mudam**, em `System_X_System_React/docs/dev/match/`: `status-aplicar.md`, `status-na-mesa.md`, `status-destaque.md`, `relogio-da-historia.md`,
   `troca-de-mapa.md`, `layout-da-mesa.md`.
6. **Os contratos**, sempre do `main` do back: `git -C System_X_System show origin/main:docs/dev/api/<arquivo>`. São `match-status-effects.md`, `match-clock.md`, `match-history.md`,
   `match-combat-ws.md` (`change_round_mode`) e `match-skill-tests.md` (§3, "Assunto": os nomes das perícias no fio). As regras do jogo estão em `docs/game/`, no mesmo `origin/main`.

## 3. Onde trabalhar

- **Os checkouts principais são de outras sessões.** O do front está em `docs/skill-tests-front-po`, e o do back em `feat/match-session-window`. Só leitura: não troque a branch, não escreva,
  não faça stash.
- Crie a sua worktree: `git -C System_X_System_React fetch origin` e `git -C System_X_System_React worktree add .worktrees/skill-tests-f1 -b feat/skill-tests-front-f1 origin/main`.
  Ela nasce sem `.env` e sem `node_modules`: copie o `.env` do checkout principal e rode `npm ci`. O protótipo e as imagens não vão junto; leia pelo caminho do checkout principal.
- Para testar com o servidor real, suba o back do `origin/main` numa worktree sua (`.env` copiado do checkout principal do back). O banco de dev é compartilhado e pode ter migrações de outra
  branch: use um banco só seu (`PG_DB_NAME=…` no `make migrate-up` e nos servidores).
- **As portas 5173 e 5000 estão com servidores de outra sessão** (`~/.local/share/sxs-map-136`). Não os derrube. Use portas suas: `SERVER_ADDR=localhost:5001`,
  `GAME_SERVER_ADDR=localhost:8082`, `ALLOWED_ORIGINS` com a origem do seu Vite, e o Vite com `VITE_API_URL` e `VITE_WS_URL` apontando para elas.
- Mesa de teste: `go run ./cmd/devseed -api http://localhost:5001 -ws ws://localhost:8082` (`docs/dev/seed.md` do back). **Só contas do seed**: entrar com uma conta do dono derruba a aba dele.
- Encerre pelo id só os processos que você abriu, e feche o Chrome sem janela ao fim de cada verificação. Um Chrome esquecido já travou o computador dele.

## 4. Como trabalhar

- `superpowers:writing-plans` para o plano e `superpowers:subagent-driven-development` para executar, com revisão a cada tarefa. Os agentes `implementer` dos repos não carregam da raiz: use
  `general-purpose`. Em cada tarefa de tela, passe ao subagente a seção do spec, o caminho das imagens e o arquivo do protótipo; quem não vê a imagem, inventa.
- Ordem sugerida, da base para as telas:
  1. os nomes das perícias num lugar só, e os parâmetros de cada status (`toParams`, `fromEffect`, `validate`, `toEditPayload`), com teste de ida e volta de cada tipo;
  2. as peças novas: o diagrama de perícias, a mesa de dados da CD, a caixa de escolha única, o botão no aviso;
  3. aplicar, somar, editar e tirar; depois a etiqueta, a peça e os avisos ao jogador;
  4. Congelando;
  5. o relógio: as quatro mensagens novas, a conta, a volta, o aviso de morte, o painel;
  6. o aviso "Soltar", o histórico e o botão de regime;
  7. a conferência com os mockups e os docs vivos.
- Consertar leva o refactor junto: tire a duplicação na mesma mudança. Fora do que o spec pede, não mexa: texto, ícone ou espaço mudado sem pedido conta como regressão.
- **Falta de regra, de contrato ou de desenho:** liste, siga com o que não depende dela e devolva ao dono, que leva a quem escreveu o spec. Não decida sozinho, e não pergunte o que o spec já responde.

## 5. Igual ao mockup

Para **cada** imagem das pastas da tabela da §1 (no `f2-teste-v2`, só as duas do regime):

1. abra a imagem e o trecho do protótipo que a desenha (o `LEIA-ME.md` liga um ao outro);
2. implemente com os componentes do front, copiando as medidas, os tokens e os textos;
3. capture a **sua** tela no mesmo tamanho e com densidade 2. O `capturar.mjs` do protótipo aceita outra lista de endereços;
4. ponha as duas lado a lado e olhe de verdade: largura, altura, vão, alinhamento das setas e dos rótulos, tamanho de fonte, cor, texto, quebra de linha, o que fica fixo e o que rola;
5. corrija e capture de novo, até não haver diferença, ou até a diferença ter um motivo escrito.

Só não contam o fundo liso do mockup, os nomes e os números de exemplo. Guarde os pares fora do repositório (disco, ou um artefato com o link no PR), e ponha no PR uma tabela com cada
imagem e o resultado: igual, ou diferente e por quê.

**O que o dono já corrigiu nestas telas, para não voltar:**

- Não existe rodapé marrom fixo com o botão. O botão é o último item e rola junto, sem faixa atrás.
- Nada fica recolhido no formulário. A única exceção é o "Ponto de partida" do Congelando, no celular em pé.
- As setas de abrir caixa têm 36 × 27 e ficam na mesma linha vertical, com 10 px de respiro à direita. A de "Digitar" tem 26.
- "Pontos para se recuperar" e "Intensidade" são coisas diferentes. "CD para se soltar" só existe no Preso por algo, nunca no Preso por alguém.
- O "?" nunca aparece em Desvantagem, Penalidade e CD, e a dica nunca sai cortada.
- Ao escolher os dados da CD, são no máximo oito, numa linha só, em oito lugares fixos, sem encolher nem quebrar.
- Desvantagem e Penalidade ficam lado a lado, nesta ordem, inclusive no celular de 360.
- O X e o Voltar são os da mesa, vazando 10 px, e não um botão miúdo encaixado.
- A barra de rolagem é a marrom (`scrollbarPalettes.earth`), inclusive no painel do relógio.
- "Mais", no painel do relógio, usa o botão de expandir do site, e fechado não sobra vão embaixo dele.
- O aviso de morte não tem botão, só o X, e **só o mestre** o vê. O jogador lê apenas "O tempo parou, esperando o mestre."
- A tabela do frio abre por cima, com X, e a cor nunca informa sozinha.
- Todo alvo de toque tem pelo menos 44 px, mesmo que o desenho seja menor.
- O mapa não se desloca quando algo abre ou fecha.

## 6. Cuidados

- **Congelando visível a todos:** o back ainda não mudou. Antes de pôr `freezing` em `PUBLIC_KINDS`, veja a tabela de `kind` na §3 do `match-status-effects.md` do `main`. Enquanto disser "escondido",
  deixe como está e registre no PR; o resto do Congelando segue normal.
- **O diagrama de perícias é provisório:** o dono vai redesenhar a apresentação com o designer. Faça dele uma peça só, que recebe a escolhida e devolve a nova. Nenhuma outra tela conhece o arranjo.
- **Cor só por token.** Entram dois em `colors`, `statusCold` e `statusWarmth`, sobre cores que já existem. Cor nova na `palette` é decisão do designer: pare e pergunte.
- **O jogador não pode descobrir o que é do mestre:** nem quem vai morrer, nem a Vida perdida ou devolvida dos outros, nem a CD escondida. O servidor já corta: campo ausente não se deduz nem se completa.
- Não use `announce_dying` nem `character_dying`, e não ofereça "só voltar o relógio" (`refundHp: false`).
- Leia as armadilhas da §4.10 antes de mexer em `EditStatusSheet`, `useStatusCommand` e `COMBAT_TYPES`.
- A mesa roda em celular fraco. Siga "Desempenho" em `layout-da-mesa.md` (props estáveis, `memo`), meça o diagrama abrindo com CPU 4× mais lenta e junte as recargas do histórico no tempo real (§4.8).

## 7. Prove

- Siga a §4.11: mestre **e** jogador contra o servidor real, nas seis larguras, com cada tipo de status aplicado, editado e tirado.
- `npm run lint`, `npm run test` e `npm run build` limpos, com testes para o que a §4.11 lista.
- O dono só valida na mão no fim de **todas** as fases. Não rode o `dev-checkout.sh` nem espere por ele; escreva no PR o que ele deve olhar.

## 8. Entregue

- Um PR no front, em português, com link para o PR #139, dizendo: o que foi verificado e como; **o que não foi verificado**; a tabela dos mockups; as decisões que você tomou; o que o dono deve olhar no fim.
- No mesmo PR, os docs vivos da §4.12 e da §4.13. O spec, as notas e este prompt não mudam mais.
- `statusCold` e `statusWarmth` entram também no Design System, que espelha os tokens (regra no fim de `src/styles/CLAUDE.md`).
- **Nenhuma imagem no repositório**: só texto e links.
- Peça uma revisão (`superpowers:requesting-code-review`) antes de abrir o PR e corrija o que ela achar.
- Ao terminar, encerre os seus servidores e diga quais worktrees ficaram.
