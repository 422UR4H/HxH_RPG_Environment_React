# Desempenho da `/game` e Histórico em cards — design (2026-12-03)

Aprovado pelo dono na conversa de 2026-12-03. Duas entregas, dois PRs no front, nesta ordem:
1. **Histórico em cards** (pequeno, primeiro).
2. **Desempenho da `/game`** (mestre e jogador), refatorando só o que a otimização toca.

O back não muda.

## Intenção

A página `/game` "laga" ao abrir e fechar a ficha, o Histórico e as outras gavetas — sentido no PC,
no Tab S9 e no celular. O código foi escrito feature após feature, nunca refatorado nem otimizado. O
dono quer **consumir só o recurso que a página precisa**, sem otimizar além da conta, e sem nenhuma
regressão. O mapa ainda vai crescer (luzes estilo FoundryVTT): a base precisa estar limpa antes disso.

O Histórico hoje é uma lista de "tópicos" (linhas com ▶ ■ ♥), que o dono acha feia. No futuro o
Histórico será cards de ação/reação dentro de turnos, dentro de rounds; agora é só preparar o terreno.

## 1. Histórico em cards

### O que muda
- Cada linha de `EventStream` (`src/features/match/combat/EventStream.tsx`) vira um **card**.
- **Sem ▶, ■ nem nenhum glifo de quadrado/triângulo** — é isso que o dono chamou de "tópico". O tipo
  do evento é dito pela **cor do card**.
- **Tons de marrom diferentes por tipo de card, com contraste entre eles** — nada de cinza genérico. Só
  tokens existentes de `src/styles/tokens.ts` (`palette.brown500…950`, mais acentos já existentes da
  paleta se fizerem sentido como detalhe — ex.: ouro do `brandAccent`, vermelho/verde de HP). Palette
  nova é decisão do designer: **não criar**. Alias semântico novo em `colors` é permitido (fluxo em
  `src/styles/CLAUDE.md`).
- Seguir o padrão do site: o card de referência é `cardSurface` (`src/styles/card.ts`, o de campanha).
  O card do Histórico é menor e não é clicável — herda a linguagem (raio, borda, sombra), não o hover
  de "subir" (não é botão).
- As master actions de dentro de um turno (`details`) aparecem **dentro** do card daquele turno.
- O card é um **componente próprio** (ex.: `HistoryCard`), separado da lista, para depois virar
  ação/reação dentro de turno/round sem retrabalho. O mapeamento evento → conteúdo (`eventLine` etc.)
  continua sendo uma função pura; o card só desenha.
- Textos, ordem, fixação no fim (`pinKey`), rodapé (`DeclaredActions`), aviso de falha e estado vazio:
  **iguais** (o rodapé de ações declaradas não é escopo, a não ser que precise casar o visual).
- Coluna estreita (encaixada a 200 px) precisa continuar legível.

### Fora do escopo
Agrupar por turno/round, cards de ação/reação, mudar textos.

### Liberdade do implementador
Layout interno do card, tipografia, quais tons de marrom para quais tipos — desde que tenha contraste
real entre os tipos e respeite os tokens. Capricho visual é requisito ("não de qualquer jeito").

## 2. Desempenho da `/game`

### Causas encontradas (a confirmar e quantificar na medição)
1. **Re-render da página inteira.** `GameMasterPage` (~1.470 linhas) e `GamePlayerPage` (~700) não
   isolam nada: sem `React.memo`, sem React Compiler. O relógio da história (`useStoryClock`) faz
   `setTick` a cada segundo enquanto corre → a página toda, o mapa Pixi (`TacticalMapViewer` recebe
   `map={{ ...map, ... }}` novo a cada render), a ficha escondida e o Histórico re-renderizam a cada
   segundo. Abrir/fechar gavetas (cada fase do `usePresence`) também re-renderiza tudo.
2. **A ficha fica montada escondida** (`SheetZone` com `display: none`). Ao abrir, o navegador faz o
   layout da ficha inteira e reinicia as animações dos diagramas no mesmo quadro em que a gaveta
   começa a deslizar.
3. **Diagramas (`src/features/diagrams/GlowDiagram.tsx`)**: 4 camadas de `feGaussianBlur` (até
   stdDeviation 55) por diagrama, com respiração infinita da opacidade de cada camada e de cada bolinha
   *dentro* das camadas borradas. Filtro SVG com conteúdo animado é re-rasterizado na CPU a cada
   quadro, enquanto a ficha está à vista — custo contínuo, não só na abertura.
4. **"Adicionar à partida"** (`AddNpcPicker`, `MasterControls.tsx`): os cards ficam montados com a
   lista fechada (`Collapse`).
5. Menores: props de objeto/array/função novas a cada render para a camada Pixi (`filters={[...]}`,
   callbacks inline), styled-components com props que mudam a cada fase de animação.

### Ordem do trabalho
**Medir → otimizar refatorando só o que a otimização toca, na mesma mudança → medir de novo.**
- Medição no Chrome (trace de desempenho) com CPU 4× mais lenta (simula aparelho fraco), nos dois
  papéis, cenários: abrir/fechar ficha, abrir/fechar Histórico, relógio correndo parado ~10 s, ficha
  aberta parada ~10 s. Números de antes e depois vão no PR.
- Não há meta numérica: a meta é não gastar recurso à toa, com bom senso.

### Regras invioláveis
- **Zero regressão de comportamento e de visual.** Qualquer troca "fica mais rápido, mas muda X" é
  anotada no PR, não decidida sozinho.
- **Respiração individual de cada bolinha do diagrama fica**, em todo lugar. Pode ficar mais barata,
  desde que o visual fique idêntico.
- **Exceção única, só na ficha dentro da `/game`:** se, *depois* das outras otimizações, a medição
  ainda mostrar custo relevante dos diagramas, entra um modo leve **adaptativo** — a página mede se
  os quadros estão atrasando com a ficha aberta e, só nesse aparelho, passa a uma animação mais leve.
  Aparelho que renderiza bem e a ficha fora da `/game` nunca mudam. (Specs do aparelho — núcleos,
  `deviceMemory` — não decidem: PC bom com RAM cheia trava igual.)
- Cortar a ignição (animação de entrada) dos diagramas na `/game` só se a medição mostrar ganho
  significativo; avisar no PR.
- A camada Pixi não tem teste: toda mudança ali é verificada no browser.

### Direções (o implementador escolhe o como, medindo)
- Isolar a página em blocos que só re-renderizam quando os próprios dados mudam: relógio (o tick fica
  dentro dos componentes que mostram o relógio), mapa (props estáveis + `memo`), ficha, Histórico,
  painel. Refatorar `GameMasterPage`/`GamePlayerPage` em hooks/componentes por responsabilidade
  quando isso é o que permite isolar.
- Ficha: não manter montada escondida, ou montar de forma que abrir não custe o layout inteiro no
  quadro do deslize (decidir medindo; não pode regredir o movimento de abrir/fechar).
- Diagramas: rasterizar o desfoque uma vez e animar só propriedades de compositor (opacidade/
  transform em camadas próprias), mantendo a respiração por bolinha.
- `AddNpcPicker`: montar os cards só enquanto a lista está aberta (ou fechando).
