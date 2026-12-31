# Status e relógio em dia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** Entregar a F1 dos testes de perícia na mesa para mestre e jogadores.

**Architecture** O servidor mantém o estado. O modelo puro traduz formulários em comandos, as telas conservam só o rascunho e o WS informa quando reler o histórico REST. As camadas da mesa existentes preservam o mapa.

**Tech Stack** React, TypeScript estrito, styled-components, React Query, Vitest e Chrome.

**Spec** `docs/superpowers/specs/2026-12-26-match-front-skill-tests-po.md` e prompt F1 no checkout do PR #139. Imagens em `2026-12-26-match-front-skill-tests-mockups/` e código em `.local/prototipo-testes-de-pericia/` do mesmo checkout.

## Global Constraints

- Front apenas. Contratos e regras de `origin/main` do back. Aplique §§4.2–4.13 e 6.1 do spec. Sem telas das fases seguintes.
- Português brasileiro na tela, nos comentários e nos docs. Inglês no código e títulos de testes. Sem imagens no git.
- Mesmas medidas, ordem, textos e tokens do protótipo. Toque mínimo 44 px, setas 36 × 27 a 10 px da direita, 26 px em Digitar e N testes. X e Voltar vazam 10 px. Barra marrom. Sem rodapé fixo nos formulários.
- Não inferir Vida, CD, frio ou motivo da pausa ausente. Congelando permanece escondido por padrão conforme contrato §3. Sem anúncio de morte nem recuo sem devolução.
- Props estáveis, memoização nas fronteiras, sem deslocar o mapa. Cada entrega inclui testes, revisão de contrato e qualidade, atualização dos docs vivos e commit por arquivos nomeados.

## Review Focus

- Edição de apelido com pontos que caem durante o preenchimento deve preservar o desconto.
- Uma CD já rolada com dez dados deve continuar visível e conservar o valor sem rerrolar.
- Reconexão com aviso dispensado e motivos novos deve manter o X até a lista esvaziar.
- Uma conta substituída durante a troca de mapa deve conservar revisão, cena e salto longo.
- Um recuo parcial tem duas cobranças no mesmo instante, só uma devolvida.

---

### Task 1: Formulário e protocolo de status

**Arquivos** Em `src/features/match/`, alterar `combat/combatMessages.ts`, `status/statusForm.ts`, `status/statusFormCatalog.ts`, `status/form/{ApplyStatusSheet,EditStatusSheet,ConfirmApplyStep,StatusFormFields,ApplyToBox,StatusLayer,RemoveStatusDialog}.tsx`, campos, controles e `useStatusCommand.ts`. Criar `skills/DifficultyDice.tsx` e auxiliares coesos onde necessário. Testes em `status/__tests__/statusForm.test.ts`, em `status/form/__tests__/` e nos consumidores afetados. Atualizar `docs/dev/match/status-aplicar.md`.

**Interfaces** Consumir `SkillSubject` e `subjectLabel(subject: SkillSubject): string` de `skills/skillSubjects.ts` e `SkillPicker` de `skills/SkillPicker.tsx` (default, value, onPick, place). Entregar `StatusEffectParams` e `StatusFormValues` com intensity, disadvantage numérica, exit, recoveryTest, injuryLevels, by, holderId, difficulty e cold. O formulário expõe coldMode, coldBar, coldStep, coldInterval e intensity. O efeito expõe releaseSuggested. A coordenação implementa em arquivos próprios o catálogo de nomes, diagrama, campos e tabela do frio, etiquetas, avisos e regime descritos abaixo.

- [ ] Escrever e rodar `npm run test -- statusForm` antes da troca. Esperar falha de `round trips status parameters` para cada tipo, incluindo `expect(toParams(fromEffect(nullified))).toEqual({level:"nullified",exit:"cause"})`, Tato e atributos, CD 0, nível guardado 5, aquecimento e Nen.
- [ ] Implementar §§4.2–4.3, 4.5 (modelo e remoção), 4.10. Na edição sobrepor campos tocados ao efeito vivo. Usar `toEditPayload` sem params para apelido, validar envio por resultado do efeito. Testar `expect(payload).not.toHaveProperty("params")` após queda de pontos, e recusa durante cobrança alheia. Em lote só enviar apelido ou visibilidade tocados na soma.
- [ ] Reproduzir `status.tsx`, `skillPicker.tsx`, `cold.tsx` e edição de `release-history.tsx` nas pastas f1-status-final, f1-teste-v1, f1-congelando-v2 e f1-soltar-v1. Testar seleção, retorno e foco, rolar local ou no servidor, `expect(saved.difficulty).toEqual({value:57})` com dez dados, zerar intensidade, ações perdidas e degrau acima de zero.
- [ ] Coordenação integra §§4.4, 4.5, 6.1 em `skills/{SkillPicker.tsx,skillSubjects.ts}`, `status/form/{ColdFields,ColdTable}.tsx`, `status/{statusCatalog,playerStatus,usePlayerStatusNotices}.ts`, `StatusTag.tsx`, tokens e `docs/dev/match/status-na-mesa.md`. Testar `expect(statusNumber(redacted)).toBeUndefined()`, intensidade 14 e 10, edição para aquecimento e os tempos de 18 e 8 minutos. Usar GlowDiagram aceso sem modificar a ficha.
- [ ] Coordenação liga §§4.7 e 4.13 em `status/{StageNotice,ReleaseNotices}.tsx`, `combat/MasterControls.tsx`, fila, `src/pages/GameMasterPage.tsx`, `docs/dev/match/{layout-da-mesa,status-destaque}.md`. Testar X → reconexão → mais um motivo → lista vazia → nova sugestão, morte prioritária, remoção com ações e `expect(inactive).toHaveAttribute("aria-disabled","true")` nos dois topos com turno aberto.
- [ ] Rodar `npm run test -- status SkillPicker MasterControls GameMasterPage GamePlayerPage`, confirmar verde e commitar os arquivos acima.

### Task 2: Conta do relógio, recuo e pausa

**Arquivos** Em `src/features/match/`, alterar `combat/{combatMessages,combatReducer,useMatchCombat}.ts`, `combat/{MapChangeDialog,MasterControls}.tsx`, `clock/{ClockPanel,ClockNotice,LongSkipConfirm}.tsx`, tipos, normalização e fluxo de cena conforme necessário, `src/hooks/useMatchWs.ts`, páginas mestre e jogador. Criar `clock/ClockAccount.tsx` e modelo da conta. Atualizar `docs/dev/match/{relogio-da-historia,troca-de-mapa}.md`.

**Interfaces** Guardar união discriminada dos comandos reais com payload original. `confirmPreview?: string` ou `refundHp?: true`. Aceitar os quatro eventos da §4.6 em COMBAT_TYPES. Usar `StageNoticeBox` e `storyTime.ts`. Histórico da tarefa 3 lê os motivos novos.

- [ ] Escrever e rodar testes focados em `combat/__tests__/useMatchCombat.test.ts` e `clock/__tests__/ClockPanel.test.tsx`. Esperar falha para os quatro comandos, prévia substituída e cancelamento. Conferir `expect(sent).toEqual({...original,confirmPreview:id})`, depois do erro `expect(retried).toEqual(original)`, inclusive revisão e confirmLongSkip. Recuar envia só refundHp true. Cancelar conserva o diálogo editável.
- [ ] Implementar §4.6 completa, inclusive ordem das pistas de pausa e aviso, reconexão, desligar ao ajustar, cena ou play, 6 s do jogador, e reapresentar conta velha sem banner. Provar o caminho de mapa e de cena nos testes dos diálogos e páginas. Reproduzir f1-relogio-v4 a partir de `clock.tsx` e do diff.
- [ ] Rodar `npm run test -- clock useMatchWs useMatchCombat MapChangeDialog GameMasterPage GamePlayerPage`, confirmar verde, rever docs e commitar.

### Task 3: Histórico das cobranças

**Arquivos** `src/types/matchHistory.ts`, `src/services/normalizeMatchHistory.ts`, `src/features/match/combat/{historyRows,historyLines,useMatchCombat}.ts`, `HistoryCard.tsx` e novo `StatusTickCard.tsx` com modelo puro, testes em `combat/__tests__/`, `docs/dev/match/status-destaque.md`.

**Interfaces** Ler `statusTick`, `tickId`, `automaticTests` e `refundedAt` do REST. Consumir `subjectLabel`, `statusLabel`, `statusNumber` e tempo ingênuo. WS recarrega em lotes.

- [ ] Escrever e rodar `npm run test -- historyRows historyLines useMatchCombat`. Esperar falha para `expect(cards).toHaveLength(2)` no recuo parcial com createdAt igual, `expect(total).toBe(47)` ao juntar segundos seguidos, separação por outro evento, zero Vida com morte por frio e ausência de linha vazia.
- [ ] Implementar §4.8 completa conforme f1-historico-v1 e `release-history.tsx`. Preservar Revelar, testes agrupados por personagem, promover teste de golpe no turno sem duplicar o evento, não completar campos omitidos. Usar janela de 5 s durante tempo real, recarga ao pausar, cancelar temporizadores ao sair. Provar com tempo simulado.
- [ ] Rodar `npm run test -- history History useMatchCombat`, confirmar verde, rever doc e commitar.

## Conferência e entrega

- [ ] Executar §4.11 com seed isolado nos seis tamanhos e dois papéis, comparar os 97 pares DPR 2 fora do git, medir CPU 4× no diagrama e recargas. Corrigir e recapturar diferenças.
- [ ] Rodar lint, suíte, build e revisão de toda a branch. PR único com #139, tabela e limites. Encerrar só os processos da verificação. Sem dev-checkout.
