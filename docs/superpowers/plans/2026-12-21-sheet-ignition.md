# Plano de implementação da entrada da ficha

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo** — Levar a V4 à ficha e uniformizar as folhas da mesa.

**Arquitetura** — Separar o desenho temporário do ciclo de exibição e do desenho definitivo. A mesa compartilha medidas no template. React 19, TypeScript estrito, Canvas 2D, styled-components, Vitest.

**Spec** — [Entrada da ficha](../specs/2026-12-21-sheet-ignition-design.md)

## Restrições globais

Sem dependências novas. Código em inglês, comentários e documentos em português. Preservar interação, pintura, animação contínua e orçamento de 4 px por σ. Apenas seed, porta 5173.

## Foco da revisão

1. Retorno de display none reinicia junto sem trabalho escondido.
2. Redução de movimento inclusive em tempo de execução mostra a ficha completa.
3. Círculo e nós coincidem no último quadro e em repouso.
4. Histórico encaixado não desloca o cartão em relação à ficha.
5. Mudança de tamanho ou pintura cancela recursos antigos.

### Task 1: Desenho temporário

- [ ] Em `src/features/diagrams/__tests__/ignition.test.ts`, testar `expect(rx).toBe(ry)`, erro de raio dos seis nós abaixo de 0,001, fechamento por contato e sincronia. Rodar `npx vitest run src/features/diagrams/__tests__/ignition.test.ts` e confirmar falha.
- [ ] Implementar em `geometry.ts` e `ignition.ts` a geometria e o desenho V4 por tempo absoluto. Exportar `createIgnition(canvas: HTMLCanvasElement, geometry: DiagramGeometry, color: DiagramColor): { duration: number; draw(ms: number): boolean } | undefined`. Retornar verdadeiro no fechamento. O chamador mede e dimensiona o canvas em pixels reais.
- [ ] Repetir o teste até passar, conferir curvas no Chrome e commitar por caminho.

### Task 2: Mesa

- [ ] Testar em `src/components/templates/__tests__/MatchStageTemplate.test.tsx` e `src/features/match/combat/__tests__/RailNav.test.tsx` margens 12/16, barra 66 com e sem envio e área da ficha. Rodar os dois arquivos no Vitest e confirmar falha.
- [ ] Ajustar `MatchStageTemplate.styles.ts`, `cardSheet.ts`, `RailNav.tsx` e `railNotch.ts`, mantendo as funções de altura e gestos. Conferir status e espaço do envio e atualizar os documentos vivos de layout e painel de ação.
- [ ] Rodar os testes dos dois diretórios e commitar a mudança isolada.

### Task 3: Preparação da luz

- [ ] Testar em `src/features/diagrams/__tests__/glowBitmaps.test.ts` que cancelar durante uma espera revoga as URLs criadas e não inicia outro desenho. Rodar no Vitest e confirmar a falha.
- [ ] Em `glowBitmaps.ts` manter a assinatura de `makeGlowImages`, repartir trabalho e decodificação entre diagramas, guardar perfis de máscara repetidos. Medir no Chrome com o mesmo SVG.
- [ ] Repetir testes de bitmaps e commitar por caminho.

### Task 4: Integração

- [ ] Testar em `src/features/diagrams/__tests__/GlowDiagram.test.tsx` entrada, pausa, reabertura, movimento reduzido e descarte. Rodar `npx vitest run src/features/diagrams` antes e depois.
- [ ] Integrar o relógio comum e liberação em `GlowDiagram.tsx` e `useIgnition.ts`. Respeitar as pinturas parciais e manter o SVG como alternativa. Usar transição de 1470 ms sem redesenho do canvas. Atualizar o CLAUDE.md do módulo e commitar.
- [ ] Rodar build, lint, testes e verificar ficha avulsa e ambos os papéis no Chrome. Comparar primeira abertura intercalada (8 pares), reabertura, luz congelada e memória, registrar limites no PR e preparar validação manual.
