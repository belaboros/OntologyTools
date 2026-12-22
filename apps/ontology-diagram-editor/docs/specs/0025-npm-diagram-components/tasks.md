# Tasks 0025 · Use the diagram editor and edge layouter from npm

- **Plan:** [plan.md](plan.md)

- [ ] T1 · Add both packages at the exact version 0.2.0 — covers AC-1 — check: `packages.test.ts`
- [ ] T2 · Route through `edge-layouter` in layout-editing; delete the old routers — covers AC-4, AC-5 — read: "Data and interfaces" — check: `test/unit/layout`
- [ ] T3 · ELK for positions only; new elements, frames and merge use the new routing — covers AC-4, AC-7, AC-8 — check: `test/unit/autolayout`, `test/unit/codec`
- [ ] T4 · Remove `lineShape` from the guide — covers AC-6 — check: `test/unit/guide`
- [ ] T5 · Convert between `Layout` and `Diagram`; show `DiagramEditor` — covers AC-2, AC-3, AC-9, AC-10 — check: `test/unit/diagram-view`, `test/unit/shell`
- [ ] T6 · End-to-end tests for the new canvas — covers AC-3, AC-5, AC-11 — check: `npm run e2e`
- [ ] T7 · ADR, architecture documents, app `CLAUDE.md` — covers AC-10 — check: `pre-commit run --all-files`
