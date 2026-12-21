# Arquitetura do frontend

> Visão geral para quem chega no projeto — ou volta a ele depois de um tempo fora.
> Este documento não substitui os `CLAUDE.md` espalhados pelo repo; ele é o ponto de
> entrada que aponta para eles. Se uma seção aqui e o `CLAUDE.md` mais específico
> divergirem, o `CLAUDE.md` específico está certo — atualize este arquivo para
> apontar pra lá.

## Visão geral: de onde vêm os dados até a tela

```
pages/  →  features/<feature>/  ↘
                                   components/{ions,atoms,molecules,organisms,templates}
hooks/ (React Query)  →  services/ (Axios, fronteira HTTP)  →  backend Go
```

- **`src/pages/`** — uma página por rota. Buscam dados via hooks e compõem
  templates + organisms. Objetivo: "thin orchestrators", sem styled-components
  de layout próprio nem lógica de negócio pesada — mas isso é uma meta, não um
  fato consumado; várias páginas (`HomePage`, `CampaignPage`, `GamePage`,
  `LobbyPage`, `EditMapPage`) ainda definem styled-components próprios. Ver
  `src/pages/CLAUDE.md` para o padrão de erro de API e o loading guard usado em
  formulários que dependem de query.
- **`src/features/<feature>/`** — UI e lógica específicas de uma única feature
  (`campaign`, `match`, `sheet`, `tactical-map`). Se um componente daqui passa a
  ser importado por uma 2ª feature, ele deve ser promovido para `components/` —
  não duplicado.
- **`src/components/`** — o UI Kit compartilhado, em 5 camadas Atomic Design
  (`ions` → `atoms` → `molecules` → `organisms` → `templates`). **Leia
  `src/components/CLAUDE.md` inteiro** antes de adicionar ou mover componente
  — ele documenta a regra `components/` vs `features/`, a regra de migração
  ("promote, don't duplicate", com o exemplo real de `CharacterSidebarItem` e
  `AdaptiveActionButton`), o que cada camada contém, os templates disponíveis e
  os tokens de design.
- **`src/hooks/`** — React Query por cima de `src/services/`. Ver seção seguinte.
- **`src/services/`** — a fronteira HTTP. Chamadas Axios cruas, sem lógica de UI.

## Sessão na entrada da mesa

Ao chegar a `GamePage` pelo lobby ou pelo botão de entrar, `useTableEntry` espera os
detalhes da partida e prepara a sessão com `POST /matches/{uuid}/session`. O servidor
verifica o acesso e a janela de 48 horas. Se houver troca de token, o contexto e o
armazenamento recebem o novo valor antes de montar a mesa, abrir o WebSocket e
consultar o histórico. O lobby não solicita renovação. Uma falha temporária oferece
nova tentativa.

`sessionStorage["tableEntry"]` associa partida, usuário, a data do login original e o fim da janela. Só uma recarga na mesma aba dentro da janela pula o POST.
Uma renovação em outra aba preserva o prazo da primeira mesa se o novo token cobrir a janela.
Os servidores ainda validam o acesso. Sair da mesa pelo aplicativo, trocar de conta
ou perder a sessão limpa a referência. A reconexão de rede usa o token da mesa.

Na mesa, o interceptor de 401 ou 428 da preparação direciona ao login com `?mesa=`.
O mesmo ocorre ao abrir a rota com uma credencial já vencida. O login aceita apenas
caminhos internos de mesa e retorna à partida para verificar o acesso outra vez.
Uma resposta atrasada de uma credencial anterior não substitui nem apaga o novo login.

## Como os dados entram: hooks + services

Todo hook de leitura em `src/hooks/` segue o mesmo padrão. Exemplo real,
`src/hooks/useMatchDetails.ts`:

```ts
export function useMatchDetails(token: string | null, matchId?: string) {
  return useQuery<Match>({
    queryKey: ["matchDetails", token, matchId],
    queryFn: () => matchService.getMatchDetails(token!, matchId!),
    enabled: !!token && !!matchId,
    retry: 1,
  });
}
```

Três invariantes que valem para (praticamente) todo hook do diretório:

1. **`queryKey` inclui `token` e o id do recurso** — assim o cache invalida
   sozinho em logout/troca de sessão/troca de recurso.
2. **`enabled: !!token`** (e `&& !!id` quando o hook depende de um id) — a query
   não dispara sem os pré-requisitos.
3. **`retry: 1`** — em todo hook, e é também o default global em `main.tsx`.

Exceção: `useWeaponDamage` (catálogo público `GET /rules/weapons`, estático) não leva token na
`queryKey` nem `enabled`, e usa `staleTime: Infinity`.

React Query é só para estado de servidor. Estado de UI local continua em
`useState`/context.

### `src/services/`: sem conversão de case

Backend e frontend falam **camelCase dos dois lados** desde a Fase 8
(2026-08) — o backend Go reescreveu as tags `json` de `internal/app/**` para
camelCase; o frontend simplesmente parou de converter. `src/utils/caseConverter.ts`
(as antigas `objToSnakeCase`/`objToCamelCase`) foi deletado e **não existe
mais** — não reintroduza um conversor genérico.

Um service típico é um passthrough direto, sem tradução nenhuma. Exemplo real,
`src/services/matchService.ts`:

```ts
getMatchDetails: (token: string, matchId: string): Promise<Match> =>
  httpClient
    .get<{ match: Match }>(`/matches/${matchId}`, config(token))
    .then(({ data }) => data.match),
```

Não há DTO por endpoint nem camada de mapeamento — `src/types/` declara o
shape 1:1 do que o wire manda, e o service lê `data.<chave>` direto.

Para o mapa completo endpoint ↔ struct Go ↔ type do front ↔ service, com
achados de bugs estruturais reais (não de case) encontrados na auditoria, veja
**`docs/dev/http-boundary-inventory.md`**.

**Uma exceção pontual:** `src/utils/lowercaseFirstKeys.ts`, usada por
`characterSheetsService.ts`/`characterClassesService.ts`, faz lowercase da
primeira letra das chaves de um punhado de mapas de resposta (`abilities`,
`physicalAttributes`, `commonProficiencies` etc.). Essas chaves são valores de
enum Go via `String()` (ex.: `"Resistance"`), não nomes de campo de struct —
a migração de tags da Fase 8 não tinha como alcançá-las, porque não são
schema, são valor de runtime. Não é uma reencarnação do conversor genérico:
é deliberadamente estreita (só chaves de topo do `Record` recebido, sem
recursão) e vive nos dois pontos exatos da fronteira onde esse mismatch
acontece. Leia o cabeçalho do próprio arquivo antes de mexer nele.

### Datas: nunca `new Date()` em cima de string do wire

O backend manda datas ISO (`"2026-08-09T14:30:00Z"` ou `"2026-08-09"`) já no
dia que o usuário deve ver. `new Date(iso)` converte para o timezone local do
navegador, o que pode **deslocar o dia** — `"2026-08-09T23:00:00Z"` vira 10/08
em timezones à frente de UTC. `src/utils/date.ts` centraliza a formatação
lendo os dígitos direto da string (`formatDateBR`, `formatDateTimeBR`,
`toDateInputValue`, `toDateTimeLocalValue`); nenhuma delas passa por `Date`.
Essa regra só vive hoje como comentário no topo do arquivo — é fácil alguém
"melhorar" um desses call sites trocando por `toLocaleDateString` e quebrar em
silêncio (sem erro de tipo, sem teste falhando fora do timezone de quem
escreveu). Antes de tocar em `date.ts`, leia o comentário do arquivo inteiro.

## Como erros de API são tratados

O backend usa huma, que responde no formato RFC7807 (`problem+json`): o campo
com a mensagem específica do erro é `detail` — não existe `data.message`.
`src/utils/apiError.ts` exporta `getApiErrorDetail(err)`, que:

- confirma que é um erro Axios e que há `response`;
- confirma que `response.data` é um objeto e que `detail` é uma string não-vazia;
- devolve `null` se o corpo tem um array `errors` não-vazio: é a validação da própria
  biblioteca HTTP (inglês, ex.: "validation failed"), não frase de tela — o fallback do
  chamador aparece (exceção inalcançável: "request body is required", sem `errors`);
- devolve essa string, ou `null` quando não há mensagem aproveitável — para o
  chamador aplicar o próprio fallback com `??`.

É a forma única de ler erro de API no front hoje — 7 call sites hoje, quase
todos em páginas (+ `TacticalMapEditor`, em `src/features/tactical-map/`),
todos no mesmo formato:

```tsx
// src/pages/LoginPage.tsx:45
setError(getApiErrorDetail(err) ?? "Erro ao fazer login");
```

```tsx
// src/pages/EditCampaignPage.tsx
return getApiErrorDetail(err) ?? "Erro ao salvar campanha. Tente novamente.";
```

Desde o back #115, o `detail` já é a frase de tela em português: o front o mostra
como veio e só usa texto próprio (fallback) quando não há `detail` (rede caiu,
resposta sem corpo). Não há dicionário de tradução. Nunca se decide
comportamento comparando o texto do `detail`: use o status com `isApiError(err,
status)`. Ver `src/pages/CLAUDE.md` para o padrão de página completo, incluindo o
loading guard para formulários dependentes de query.

## Servidor que dorme (Render)

O sistema online roda num plano gratuito que dorme: o primeiro acesso depois de um tempo parado leva de
segundos a um minuto (dono, 2026-10-26). Três peças cuidam disso, e os textos moram num lugar só
(`src/services/serverWake.ts`):

- **Aquecer cedo.** Ao abrir o app e a cada troca de rota (`ServerWarmUp` em `App.tsx`), em qualquer página, com ou sem sessão, `warmUpServers()`
  dispara em segundo plano `GET /readiness` na API (que toca o banco) e `GET /health` no servidor do
  jogo (origem HTTP derivada do `VITE_WS_URL`), em `no-cors`, sem esperar resposta, no máximo uma vez a
  cada 5 min por aba.
- **Avisar.** Carregando há mais de 3 s, a tela mostra o aviso `SERVER_WAKING_HINT` ("O servidor está
  acordando. Isso pode levar até um minuto."): no `PageLoading` do `PageState` (pelo próprio
  `useDelayedFlag(WAKING_HINT_DELAY_MS)`) e embaixo do "Entrar" do login (pelo átomo `ServerWakingHint`).
- **Reconectar por tempo, não por tentativas.** `useLobbyWs` e `useMatchWs` usam a mesma política
  (`src/hooks/reconnectPolicy.ts`): espera que dobra a partir de 500 ms com teto de 5 s, por até 3 min
  contados da primeira queda, dizendo `GAME_SERVER_WAKING` ("Acordando o servidor da mesa… pode levar até um minuto."). Esgotado o tempo, o lobby mostra
  "Não foi possível conectar ao servidor da mesa." com "Tentar de novo" e a mesa fica em "Desconectado"
  com "Reconectar". Os fechamentos com significado (lobby não aberto, outra aba, expulso, lobby
  encerrado, sala do mestre fechada) não entram na política.

## Campanha na capa da ficha

`CharacterSheetHeader` monta o `SheetCampaignLabel` quando recebe `campaignUuid`.
Só passam esse identificador o card da lista pessoal e a ficha fora da partida,
inclusive na edição. Uma submissão pendente não cria vínculo. As listas da
campanha, da partida e do lobby e a ficha embutida na mesa omitem o selo.

O livro fechado dourado identifica a campanha. O nome vem de
`useCampaignDetails` porque a listagem de campanhas do mestre não cobre
as fichas de jogador. Há uma consulta por campanha distinta fora do cache.
Cards e ficha compartilham a chave com o detalhe da campanha. Sem nome
disponível, a ficha continua utilizável e a capa fica sem selo.
Ao abrir a visualização avulsa, a página revalida a ficha mesmo com cache
recente para refletir um aceite ocorrido desde a última leitura. A edição
e a mesa mantêm sua política de cache.

O selo fica sobre a capa. A ficha reserva espaço para Voltar e, na edição,
para a câmera. Nomes longos quebram linha sem deslocar a classe e as barras.

## Zona pixel-tuned — não mexer sem motivo

Um punhado de arquivos tem valores de CSS ajustados **na mão, pixel a pixel**,
para compensar SVGs geometricamente imperfeitos (bordas vazias, falta de
centralização):

- `src/components/molecules/CharacterSheetHeader.tsx`
- `src/features/sheet/MentalsDiagram.tsx`
- `src/features/sheet/PhysicalsDiagram.tsx`
- `src/features/sheet/NenPrinciplesDiagram.tsx`

Substituir esses valores por tokens, padronizar padding ou "limpar" números
que parecem arbitrários **quebra o alinhamento visual** — eles não são
arbitrários, são a compensação para o SVG específico. Lista completa e
racional em `src/components/CLAUDE.md` (seção "Zona pixel-tuned"); consulte
lá antes de tocar em qualquer um desses arquivos.

## A camada Pixi do mapa tático: sem cobertura de teste

Toda a pilha Pixi do mapa tático vive em `src/features/tactical-map/`
(`TacticalMapStage`, `MapHandlesLayer`, `WallsLayer`, `PieceSprite` e o resto).

`src/test/setup.ts` mocka `@pixi/react` (todo componente Pixi vira uma
`<div>`) e `ResizeObserver` com dimensão zero — então essa camada inteira
**não é coberta por teste automatizado**. Mudança ali exige **verificação
visual no browser**, não só passar `npm test`.

## Rodando o projeto

```bash
npm run dev            # Vite dev server (HMR)
npm run build           # tsc -b && vite build — erro de TS quebra o build
npm run lint             # eslint .
npm test                # vitest run — suíte completa
npm run test:watch       # vitest em watch
npm run test:coverage    # vitest run --coverage
npm run preview          # serve o build de produção localmente
```

## Onde ir a partir daqui

- `src/components/CLAUDE.md` — arquitetura completa do UI Kit (5 camadas,
  regra `components/` vs `features/`, tokens, zona pixel-tuned).
- `src/pages/CLAUDE.md` — padrão de erro de API e loading guard em formulário.
- `src/features/sheet/CLAUDE.md` — convenções específicas da ficha de
  personagem (factories, distribute utils, `SheetMode`).
- `docs/dev/match/layout-da-mesa.md`, "Desempenho" — o que pode re-renderizar a mesa
  (`/game`): `memo` no mapa, ficha, Histórico e painel, e a disciplina de props estáveis.
- `docs/dev/tactical-map/` — a pilha Pixi do mapa tático em detalhe
  (`overview`, `pixi-stack`, `coordinates`, `state-management`,
  `sync-and-delta`, `testing`).
- `docs/dev/http-boundary-inventory.md` — mapa completo endpoint ↔ struct Go
  ↔ type do front ↔ service, com os bugs estruturais conhecidos da fronteira.
- `CLAUDE.md` (raiz deste repo) — auth/sessão, convenções de TypeScript,
  styling, e o resto que não cabe aqui.
