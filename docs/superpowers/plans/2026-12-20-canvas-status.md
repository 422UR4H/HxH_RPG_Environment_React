# Canvas status implementation plan

> **For agentic workers:** Use superpowers:executing-plans or superpowers:subagent-driven-development. Track each task by checkbox.

**Goal** Allow live resource corrections and first effects on pieces while preserving recipient privacy.
**Architecture** Extend server projections and the existing status overlay. The server owns values and permissions.
**Tech stack** Go, PostgreSQL, React, TypeScript, styled-components, Pixi.
**Spec** [Approved design](../specs/2026-12-20-canvas-status-design.md)

## Global constraints

Respect camelCase contracts, current status forms, fog, ownership, turn persistence and individual bounds. No new palette colors. Keep prototype comparison controls out of the game.

## Review focus

1. A player cannot forge a bar update.
2. A player chosen alone on someone else's character gets the exclusive hint without viewer IDs.
3. Reconnection during an open turn sees current values.
4. Wheel events over the number control never zoom or dismiss.
5. At low zoom adjacent stacks, including actor targeting self during own turn, stay anchored.

## 1. Authoritative resources and visibility (System_X_System)

- [x] Add negative, projection, retry and persistence cases to internal/app/game/*_test.go plus domain tests. Run go test ./internal/app/game ./internal/domain/match/matchsession and see missing operations.
- [x] Implement adjust_status_bar in internal/app/game and matchsession. Input characterId, resource (hp/sp/aura), operation (add/subtract/set), value, expectedCurrent. Reject stale/out-of-range values. Write immediately or with turn close. Return character_vitals_updated with characterId and vitals (hp/sp/aura objects with current, min, max) to master/owner, and match_full_state.vitals by ID. Preserve existing HP messages. Add onlyYou to projected status data.
- [x] Re-run tests, document in docs/dev/api and documentation-map.yaml and commit.

## 2. Resource controls (System_X_System_React/src/features/match/status)

- [x] Test editing all three bars, limits, wheel, disabled and live confirmation in __tests__/ResourceControls.test.tsx. Run npx vitest run ResourceControls.
- [x] Build ResourceControls.tsx with NumberStepper, Segmented and ExpandButton. Inputs vitals, initiallyExpanded, optional adjustment callback, pending and error. Keep the controls approved in v5 and use the tighter single-divider layout from v7.
- [x] Re-run focused tests and commit.

## 3. Canvas layout

- [x] Test layout and zoom cutoffs in status/__tests__ and combat/__tests__, then run npx vitest run PieceStack PieceStatusStrip MapPieceOverlay.
- [x] Update PieceStack, PieceVitalBars, PieceStatusStrip, layout helpers and tactical-map/stage/PieceSprite. Contain ring strokes in the cell. Preserve balloons and same-cell counts.
- [x] Re-run tests and commit.

## 4. Live integration and proof

- [x] Test full state, incremental vitals, HP damage and restricted statuses with combatReducer and usePieceStackItems. Run npx vitest run combatReducer usePieceStackItems.
- [x] Wire combatMessages, reducer, useMatchWs, useMatchCombat, useFocusVitals and game pages to the server contract. Integrate PieceStatusBox and useStatusBoxOpen with both entries, overflow, error handling and player visibility.
- [x] Update docs/dev/match. Run npm run build and affected tests. Use devseed with separate browser sessions to check both roles, changes, zoom and reconnection. Review diff, commit and open linked PRs.
