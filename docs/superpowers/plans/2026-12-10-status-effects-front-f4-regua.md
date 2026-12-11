# F4 — seletor de régua no estilo escolhido (2026-12-10)

Branch: `feat/status-effects-apply-f4` (PR #128). Sem spec novo: a fonte é a escolha do dono sobre os mockups,
registrada abaixo e nas notas `docs/superpowers/specs/2026-12-04-status-effects-front-f4-f5-notas.md`.

## Escolha do dono

Mockup: https://claude.ai/artifact/4NCN64KQqcE5CG6Ahyfx6h, **opção I** (a J, com botões coloridos, fica registrada
mas não vai para a mesa por enquanto).

- **Roda deitada:** os números vizinhos ficam numa roda vista de lado, encolhem e somem para as pontas
  (posição `x = c + R·sin(a)`, escala `(cos a, 0,78 + 0,22·cos a)`, opacidade `0,12 + 0,88·cos³a`,
  `R = 0,92·c`, `c` = metade da largura da faixa). Os números andam com o dedo (a régua de hoje: esquerda aumenta).
- **Marcador verde:** setinha verde no topo e tracinho verde (2 × 9 px) embaixo, no centro. Sem caixa
  arredondada, sem sublinhado.
- **Fundo e botões:** faixa no fundo rebaixado (`surfaceRecessed`) com sombra interna `inset 0 2px 4px` preta a 40%.
- **Número do centro em verde** (`green500`, 7,3:1 sobre o fundo), em negrito. **O "—" (não definida) também
  fica verde quando está no centro**: é uma escolha válida.
- **Botões neutros (os da opção E):** fundo `surfaceInputHover`, glifo `textPrimary`, hover `surfaceInput`, apertado
  `surfaceRecessed`. Desativado: fundo `surfaceDisabled` e glifo `textDisabledOnDark` (não `opacity`).
  (Correção do dono em 2026-12-10: os botões coloridos da J ficaram só no mockup.)
- **Seletor estreito (faixa < 120 px):** vizinhos mais perto do centro. Passo entre vizinhos
  `sp = W < 120 ? max(20, dígitos·9 + 4) : max(34, dígitos·9 + 10)` (dígitos do valor do centro), e o ângulo
  `asin(min(0,95, sp / R))`.
- **Teto 1000** na Intensidade: o ＋ desativa em 1000, o arrasto para em 1000, o campo de digitar não passa de 1000.
- Altura do controle: 40 px.

## Global Constraints

- Código e títulos de teste em inglês; comentários, UI e docs em português.
- Cores só por token de `src/styles/tokens.ts`; seguir `src/styles/CLAUDE.md` (cor nova = palette + semântica, com
  comentário de uso). Não usar `alpha()` de cor de marca para imitar desativado.
- `prefers-reduced-motion: reduce`: sem animação de assentamento (o valor pula direto).
- Não regredir: o arrasto atual (ganho por velocidade, `emitted`, entrada por "não definida" via
  `emptyEntryBounds`, teclado direita/cima aumenta) segue igual; só muda o desenho da faixa.
- O computador (ponteiro fino) segue com o número digitável; ganha a mesma caixa (botões neutros, fundo rebaixado,
  número verde, 40 px) e o foco verde que já tem.
- Commits por nome de arquivo, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Task 1 — régua no estilo escolhido e teto 1000

Arquivos: `src/features/match/status/form/NumberStepper.tsx`, `numberStepperMath.ts`, `IntensityStepper.tsx`,
`src/styles/tokens.ts` (se faltar token de hover/ativo), testes em `src/features/match/status/form/__tests__/`.

1. `NumberStepper` (toque): troque o conteúdo da `Strip` (riscos + `‹ ›`) pela roda da referência. Renderize os
   rótulos de `round(fase) − 7` a `round(fase) + 7`, limitados a `[lowerBound, max]`; o rótulo de cada posição vem de
   `fromPosition` ("—" quando é `undefined`). A função de layout da roda (posição, escala, opacidade, passo pelos
   dígitos) fica pura em `numberStepperMath.ts` com teste. Largura da faixa medida com `ResizeObserver`.
2. Assentamento: fora do arrasto, quando o valor muda (botão, teclado, soltar o dedo no meio de um degrau), a roda
   desliza até o valor (rAF, `shown += (alvo − shown)·0,28`, para abaixo de 0,01); com redução de movimento, pula.
3. Botões neutros e caixa como em "Escolha do dono", nos dois modos (toque e computador). Altura 40 px.
4. `IntensityStepper`: `max={1000}` (constante nomeada, comentário em PT dizendo que é teto do front, o contrato não
   dá). Atualize o comentário "Sem teto no front".
5. Testes: layout da roda (centro em `c`, vizinhos mais perto na faixa estreita, passo cresce com os dígitos); teto
   (＋ desativado em 1000, digitar 5000 vira 1000, arrasto para em 1000); "—" com a cor do centro; ＋/− nos tokens neutros. Rode a suíte completa, `npx tsc --noEmit` e o lint.
6. Docs: em `docs/dev/match/status-aplicar.md`, descreva o novo visual e o teto; nas notas, adicione a decisão 54
   (estilo escolhido, links dos mockups, teto 1000 só no front).
