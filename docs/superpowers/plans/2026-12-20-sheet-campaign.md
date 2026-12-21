# Sheet campaign implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkboxes.

**Goal:** Identify linked sheets and improve vital bar contrast.
**Architecture:** Opt in at the personal card and standalone sheet. Reuse the campaign detail cache.
**Tech Stack:** React, TanStack Query, styled-components, Vitest and MSW.
**Spec:** [Approved design](../specs/2026-12-20-sheet-campaign-design.md)

## Global Constraints

Keep tuned offsets, existing palette and API. No simulated data in the app.

## Review Focus

Check unlinked and pending sheets, repeated campaigns, embedded sheets,
long names beside Back, and mirrored HP.

### Task 1 — Bars

- [ ] Update src/components/ions/__tests__/ProgressBar.test.tsx for neutral shading and mirroring. Run npm test -- ProgressBar and confirm red.
- [ ] Replace deepColor in ProgressBar, HpBar and SpBar with shade opacity. Remove deep tokens in src/styles/tokens.ts. Repeat tests and commit.

### Task 2 — Campaign

- [ ] Exercise linked and pending sheets, sharing and missing links in src/pages/__tests__/CharacterSheet{,s}Page.test.tsx. Run npm test -- CharacterSheetPage CharacterSheetsPage and confirm red.
- [ ] Pass optional campaignUuid from CharacterSheetCard and non-embedded CharacterSheetTemplate to CharacterSheetHeader. Fetch through useCampaignDetails only in the label.
- [ ] Verify campaign and match omissions, narrow screens and long names in Chrome. Update docs/dev/frontend-architecture.md. Run npm test, npm run lint and npm run build. Commit and open PR.
