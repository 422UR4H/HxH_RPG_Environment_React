# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Frontend for an HxH (Hunter x Hunter) RPG system — character sheets, campaigns, matches. Backend at `VITE_API_URL` (default `http://localhost:5000`). UI copy is Brazilian Portuguese (rule below).

**Language rule:** code is English — identifiers (variables, functions, types, file names) and test titles (`describe`/`it`). Portuguese is for UI copy (and assertions on it), code comments, and the guard tests' failure messages (`noRawColors`, `noRawFonts`). Older test titles in Portuguese predate this rule; don't add new ones.

**Idioma da tela** (dono, 2026-12-15): o texto da interface é em português. Termo de regra do jogo
(nome de perícia, atributo, status, ação) segue `System_X_System/docs/game/`, a fonte do vocabulário
(ex.: "Aptidões", "Forçar", "round livre"); o resto da interface é em português, sem jargão de RPG em
inglês fora desse vocabulário. Telas antigas que ainda misturam inglês mudam quando forem tocadas.

## Commands

- `npm run dev` — Vite dev server (HMR)
- `npm run build` — `tsc -b && vite build` (TS errors fail the build)
- `npm run lint` — `eslint .`
- `npm run test` — `vitest run` (suíte completa)
- `npm run test:watch` — vitest em watch
- `npm run test:coverage` — vitest com cobertura
- `npm run preview` — serve production build locally

Vercel SPA rewrite in `vercel.json`.

Testar no tablet/celular pela rede local: `docs/dev/rede-local.md`.

**New to this codebase?** See `docs/dev/frontend-architecture.md` for a full walkthrough (layers, data flow, error handling, pixel-tuned zone, Pixi coverage gap) — this file assumes it.

> **Cobertura:** `src/test/setup.ts` mocka `@pixi/react` (tudo vira `<div>`) e
> `ResizeObserver` com dimensão zero, então `TacticalMapStage` e toda a camada Pixi
> (`MapHandlesLayer`, `WallsLayer`, `PieceSprite`) **não são cobertos por teste**.
> Mudança nessa camada exige verificação visual no browser.

## Documentos: vivo × registro (dono, 2026-12-13)

A mesma regra do back (`System_X_System/.github/instructions/docs-workflow.instructions.md`), com as
pastas daqui:

- **Vivos** (sempre atuais, atualizados no mesmo PR ou conversa que muda a regra): `docs/dev/` (como
  a tela e o código funcionam, por feature) e os `CLAUDE.md` (este e os de `src/`). Regra de jogo
  não mora aqui: mora em `System_X_System/docs/game/`, e o contrato do fio em
  `System_X_System/docs/dev/api/`.
- **Registro, por definição:** tudo em `docs/superpowers/` (specs, planos, notas, prompts ao PO). O
  spec se edita enquanto é desenhado; aprovado, não se atualiza mais. **Não anote nenhum spec como
  histórico**: esta regra já diz isso.
- **Decisão nova vai para o doc vivo**, nunca de volta para um spec aprovado: regra de tela em
  `docs/dev/`, convenção de código no `CLAUDE.md` da camada, e a descrição do PR. Rodada de ajustes
  do dono que muda o comportamento atualiza o doc vivo da feature no mesmo PR.
- **Em conflito, o vivo vale.** Um doc vivo aponta para docs vivos; cita um spec só como "por que
  foi decidido".
- Regra ainda em conversa com o dono mora na seção "Em construção" da página viva de regras do back
  (ex.: `System_X_System/docs/game/combate/efeitos-de-status.md`), não numa nota daqui.

## TypeScript

`verbatimModuleSyntax` is on — type-only imports **must** use `import type { … }`. Mixing values and types in a plain `import` fails the build. Also enabled: `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`.

## Auth & session

Two parallel contexts, each hydrated from `localStorage` on mount:

- `TokenContext` — JWT under `localStorage["token"]` (JSON `Auth`). Use via `useToken()`.
- `UserContext` — current user under `localStorage["user"]` (JSON `UserStorage`). Use via `useUser()`.

`src/services/httpClient.ts` has a 401 interceptor that clears **both** localStorage keys and hard-redirects to `/` — it bypasses both contexts. If you add another auth-related key, update that interceptor too.

Table entry also handles 428 on POST /matches/{uuid}/session. Both cases clear sessionStorage["tableEntry"] and preserve the table path via `/?mesa=...`. See `docs/dev/frontend-architecture.md` for the 48-hour window. A stale bearer response cannot clear a newer login.

It only fires when a token was already stored. A failed login also returns 401, and firing there would wipe the error message before the page could render it.

When it fires (and when `TokenProvider` drops an already-expired JWT on start, read via `src/utils/jwt.ts`), it also writes `sessionStorage["sessionExpired"]` through `expireSession()` in `src/features/auth/sessionNotice.ts`; `LoginPage` is the only consumer (shows the notice once, then erases the key). A module flag keeps parallel 401s from redirecting twice. Test helper `renderWithProviders` plants a real unexpired JWT (`src/test/fakeJwt.ts`) because unreadable tokens count as expired.

Pages self-guard with `if (!token) return <Navigate to="/" replace />`. No route wrapper.

## API boundary: camelCase end-to-end

Backend and frontend both speak camelCase natively — there is no conversion layer at the HTTP boundary. `src/utils/caseConverter.ts` (`objToSnakeCase`/`objToCamelCase`) was deleted in Fase 8; services in `src/services/` pass request/response bodies straight through, and `src/types/` declarations are the direct 1:1 shape of what the wire sends. Do not reintroduce a generic converter.

One narrow, intentional exception: `src/utils/lowercaseFirstKeys.ts`, used by `characterSheetsService.ts`/`characterClassesService.ts`, lowercases the first letter of keys in a handful of response maps (`abilities`, `physicalAttributes`, `commonProficiencies`, etc.) whose keys are Go enum `String()` values (e.g. `"Resistance"`), not struct field names — the backend's camelCase json-tag migration has nothing to rename there. Read that file's header comment for the full rationale and field list before touching it.

## React Query (`src/hooks/`)

- Include `token` (and any resource id) in `queryKey` so caches invalidate on logout/switch.
- Guard with `enabled: !!token` (and `&& !!id`).
- `retry: 1` everywhere; global default in `main.tsx` is also `retry: 1`.
- React Query is for server state only; local UI state stays in `useState`/context.

## Components: Atomic Design

`src/components/` layers: `ions/` (primitives) → `atoms/` (small composed UI) → `molecules/` → `organisms/` (large UI pieces) → `templates/` (page shells). Place new shared UI at the lowest layer that fits; promote upward only when reused across layers.

**See `src/components/CLAUDE.md`** for the full architecture: `components/` vs `features/` rule, the migration policy, the available templates, design-token rules, and the pixel-tuned do-not-normalize zone.

## Design tokens

Cor só existe em `src/styles/tokens.ts` (duas camadas: `palette` × `colors` semântico). Componente nunca escreve hex/rgba/`0x`/`white`: um teste falha. Cor nova? Leia `src/styles/CLAUDE.md` antes — o fluxo manda reutilizar token, e **palette nova é decisão do designer: pare e pergunte**.

## Styling

`styled-components` only — no separate CSS files. `CharacterSheetTemplate` and its children use CSS container queries (`container-type: inline-size` + `cqi` units) heavily; child typography scales off container width, so be careful when resizing those components.

## Feature: character sheet

See `src/features/sheet/CLAUDE.md` for sheet-specific conventions (factories, distribute utils, SheetMode pattern, live preview).

The sheet assembly is **mirrored from the Go backend** in `src/features/sheet/engine/` (self-contained, see its `CLAUDE.md`) to preview create/edit live; the backend stays the source of truth. Parity is enforced by a golden file generated in the backend — after a backend sheet-rule change run `npm run sync:sheet-fixtures` then `npm run test`.

## PWA and fullscreen

The site is an installable PWA (`public/manifest.webmanifest`, `display: "fullscreen"`, no service worker on purpose) and the match top bar has a "Tela cheia" button (Fullscreen API). Why, icons, and limits: `docs/dev/pwa.md`.

## Feature: match combat

See `docs/dev/match/combate-fase-6.md` for the combat-loop architecture (reducer, `useMatchCombat`, the hold gesture, ghost, stacking cascade) delivered in Fase 6, and `docs/dev/match/combate-fechamento-fase-6.md` for what the closure changed (WS-notifies/REST-fetches invalidation, history overlay, declared-action reconciliation, the master's board modes, the server-owned board, inheriting a board), and `docs/dev/match/combate-fase-7.md` for the Fase 7 reactions (reaction buttons/dialog, escape-square pick, balloons and the HTML layer anchored to pieces over the Pixi map, the viewport external store, consumed actions, known limits). `docs/dev/match/combate-fase-8.md` covers Fase 8, the master's regency of the open action (`rollEdits.ts` model, inline `RollConditionEditor`, Push/Grab damage skill, no optimistic state, what is not editable). `docs/dev/match/combate-polimento-mesa.md` covers the table polish round (single tap recognizer, two-layer bar text, scrims and their `*PanelDismissible` rules, queue order, `Tooltip` with `aria-disabled`, Repelir/Desarmado, move color, cancel action). `docs/dev/match/combate-parede-alvo.md` covers walls as composer targets (the draft's `act` half with wall verbs, generic reach/approach, the master's direct wall card, tap consumption between `WallsLayer` and `PiecesLayer`). `docs/dev/match/combate-reacao-padrao.md` covers the default reaction (`"default"`, seated by the server; unopened reactions are in the calculation, `reaction.opened`), the master's bias on a passive reading (`rollEdits` `bias: rolled|passive|none`, the "Viés" card in `RollConditionEditor`) and editing a queued action ("Ajustar" in `QueuePanel`, `queuedRolls`, `action_queued` as an update). `docs/dev/match/relogio-da-historia.md` covers the story clock (server-owned `clock` slice and the `seq` rule, naive story time in `storyTime.ts`, `storyClockStore` ticks and escalation (out of the page render), the pill/panel z-index stack, the master's panel rules, notices, `StartTimeDialog`, closing a combat, ending the match and the redirect guards, known limits). `docs/dev/match/layout-da-mesa.md` covers the table layout by role and screen size (widths, landscape phone by height, template × `useMatchLayout` × page, z-index stack, sheet rules, Histórico column). `docs/dev/match/painel-de-acao.md` covers the action panel (F2): who is in the circle and who sees bars, the master's "agindo", what collapses the player's card, the footer notch numbers and `fitInsetBottom`, known limits, where F3/F5 plug in. `docs/dev/match/status-na-mesa.md` covers status effects on the table (F3, read-only): wire → reducer (`COMBAT_TYPES` gotcha), the catalog, the piece stack (strip, +N, dot mode, box), the panel tags, the Personagens list, who sees what, the Pixi dimming, known limits. `docs/dev/match/status-aplicar.md` covers the master applying/editing/removing status (F4): entry points, sheet × window (R1), the pure `statusForm.ts` model (default visibility, Escolher → user ids), command correlation (`useStatusCommand`, banner rule), lost actions memory, `action_restored`/`reaction_restored`, queue notes, known limits. `docs/dev/match/status-destaque.md` covers what the player feels and the history tells (F5): status notices (`usePlayerStatusNotices`, `StageNotice`, times, stack), the map edge glow, the lock and partial block (`actionBlock`), `npc_cards` (names and faces of NPCs, "Desconhecido"), status in the history and the master's Revelar (`RevealDialog`), `cancelledOwn`, known limits.
