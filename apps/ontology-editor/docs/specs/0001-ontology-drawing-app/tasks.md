# Tasks 0001 · Ontology drawing application

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. All paths are under `apps/ontology-diagram-editor/` unless they start at the repo root. Every task's check also includes the full quality gate: `pre-commit run --all-files` (lint, complexity, dependency-cruiser boundaries, system map) and `npm test -w apps/ontology-diagram-editor`.

## Setup
- [x] T1 · Run `/add-language js-ts`: npm workspaces at the root (`apps/*`, `libs/*`), TypeScript, ESLint with complexity 10/15, dependency-cruiser rules generated from both `components.json` levels, Vitest, metrics collector, pre-commit + PostToolUse hook + CI job, root ADR, commands in root `CLAUDE.md` — covers the gate for all ACs — check: the skill's step 8 proof (CC > 15, in-app boundary break, app → app import, cycle each fail the gate)
- [x] T2 · App package: `package.json` (pinned `preact`, `n3`, `elkjs`; dev `vite`, `vitest`, `@testing-library/preact`, `jsdom`, `@playwright/test`), `tsconfig.json` (browser) + `tsconfig.server.json` (Node), `vite.config.ts` (UI → `dist/ui`), `playwright.config.ts` (Chromium default, `all` project adds WebKit; Firefox dropped per idea Q22), one `index.ts` per component folder from `components.json`, scripts `build`, `start`, `test`, `e2e`, `lint`; copy acme v2 to `test/fixtures/acme-v2.owl.ttl` — covers none directly — check: `npm run build -w apps/ontology-diagram-editor && npm test -w apps/ontology-diagram-editor` (empty suite passes), `npx depcruise` clean

## Reading the ontology (ontology-reader, diagram-model)
- [x] T3 · diagram-model: graph, details, source-range and layout types; `edgeKey()`; `isValidRoute()` (orthogonal, no zero-length segment, ends on borders) — covers AC-10, AC-11, AC-12 (invariant) — check: `test/unit/model/keys.test.ts`, `test/unit/model/route-invariant.test.ts`
- [x] T4 · ontology-reader: parse Turtle with N3 into triples + prefixes; parse error with line number — covers AC-22 — check: `test/unit/reader/parse-error.test.ts`
- [x] T5 · ontology-reader: source map from N3 lexer tokens: line ranges per top-level subject (several ranges per IRI), blank nodes belong to their enclosing statement, line → subject index; token classes for highlighting — covers AC-20 — check: `test/unit/reader/source-map.test.ts`
- [x] T6 · ontology-reader: class nodes, subclass edges, external nodes, labels (`@en` → no language → any → prefixed name → IRI) — covers AC-4, AC-8, AC-9 — check: `test/unit/reader/classes.test.ts`, `external.test.ts`, `labels.test.ts` (fixtures `external.owl.ttl`, `labels.owl.ttl`)
- [x] T7 · ontology-reader: object-property edges from domain + range; undrawn properties in the ontology details — covers AC-5 — check: `test/unit/reader/properties.test.ts`
- [x] T8 · ontology-reader: `some` / `only` restriction edges with `<label> some|only`; other restrictions go to the class's undrawn list — covers AC-6 — check: `test/unit/reader/restrictions.test.ts` (fixture `restrictions.owl.ttl`)
- [x] T9 · ontology-reader: individuals (NamedIndividual, typed with a class or `owl:Thing`, not class/property), `a` edges (never to `owl:Thing`), assertion edges, restriction-typed individuals, punning → class node — covers AC-7 — check: `test/unit/reader/individuals.test.ts`
- [x] T10 · ontology-reader: element details (IRI, all labels, annotations, datatype values, undrawn restrictions, blank-node class expressions as Turtle text, punned facts) and ontology details — covers AC-21 — check: `test/unit/reader/details.test.ts`

## Layout (layout-editing, auto-layout, document-codec)
- [x] T11 · layout-editing: `routeBetween(a, b)`, route normalisation, `moveNode` keeping attached routes valid — covers AC-11 — check: `test/unit/layout/move-node.test.ts` (incl. property-based random moves)
- [x] T12 · layout-editing: `moveSegment` (middle segments; end segments slide along the border or get a stub), `moveLabel`, label anchor at half route length — covers AC-12, AC-13 — check: `test/unit/layout/move-segment.test.ts`, `move-label.test.ts`
- [x] T13 · auto-layout: ELK layered + orthogonal routing + label placement → `Layout`; node sizes from an injected text measurer; generator for the 200-element fixture; tune options on acme v2 — covers AC-10 — check: `test/unit/autolayout/full-layout.test.ts` (< 3 s, no overlaps, all routes valid; recomputes after moves)
- [x] T14 · auto-layout: `placeNew` (spiral search near placed neighbours, nothing else moves; new edges via `routeBetween`) — covers AC-18 — check: `test/unit/autolayout/place-new.test.ts`
- [x] T15 · document-codec: layout file v1 serialise/parse (sorted keys, integers, trailing newline, format/version check, corrupt → `layoutProblem`); `load()` with merge + report, route revalidation on resized boxes — covers AC-15, AC-16, AC-18, AC-26 (stable bytes) — check: `test/unit/codec/layout-file.test.ts`, `load.test.ts`, `merge.test.ts`

## State (session)
- [x] T16 · session: state, `open`, `applyEdit`, `autoLayout`, `undo`/`redo` (snapshot stack), unsaved flag, `markSaved`, `reload` (merge in-memory layout, clear history), selection — covers AC-14, AC-17 (logic), AC-19 (logic) — check: `test/unit/session/history.test.ts`, `unsaved.test.ts`, `reload.test.ts`

## Server (api-contract, server)
- [x] T17 · api-contract types; server: bind `127.0.0.1`, Host check, static UI, `/api/session`, `/api/list`, `/api/file` with realpath sandbox — covers AC-1, AC-2 (sandbox) — check: `test/unit/server/listen.test.ts`, `sandbox.test.ts`
- [x] T18 · server: `GET`/`PUT /api/layout` with atomic write (temp + fsync + rename, cleanup on failure), `/api/watch` SSE (folder watch, debounce, rename-replace, deleted) — covers AC-15 (`.ttl` untouched), AC-19, AC-26 — check: `test/unit/server/atomic-write.test.ts`, `layout-route.test.ts`, `watch.test.ts`
- [x] T19 · server CLI: `[<file.ttl>] [--root <dir>]`, `INIT_CWD` default, `DIAGRAM_EDITOR_PORT`, `DIAGRAM_EDITOR_OPEN_BROWSER`, printed URL; add both keys to `.env.example` — covers AC-1, AC-2 — check: `test/unit/server/cli.test.ts`; manual: `tools/env/with-env.sh ontology-diagram-editor -- npm start -w apps/ontology-diagram-editor -- test/fixtures/acme-v2.owl.ttl` prints the URL

## UI (source-view, diagram-view, app-shell)
- [x] T20 · source-view: line numbers, token highlighting, read-only, highlighted ranges with scroll-into-view, line click → element key — covers AC-3, AC-20 — check: `test/unit/source-view/source-view.test.tsx`
- [x] T21 · diagram-view: SVG rendering (class/individual/external styles, hollow-triangle and open arrow heads, labels, `<title>` with the IRI), selection, zoom/pan/fit — covers AC-7, AC-8, AC-9, AC-23 (rendering) — check: `test/unit/diagram-view/render.test.tsx`, `viewport.test.ts`
- [x] T22 · diagram-view: drag gestures for node, segment and label (local preview, one edit on pointer-up), Web Worker for ELK — covers AC-11, AC-12, AC-13 — check: `test/unit/diagram-view/gestures.test.tsx`
- [x] T23 · diagram-view: Export SVG (clone, drop overlays, content `viewBox`, inline style, Blob download) — covers AC-24 — check: `test/unit/diagram-view/export.test.tsx`
- [x] T24 · app-shell: two-pane layout, API client, open from `initialFile`, file browser dialog, toolbar, shortcuts, unsaved marker, `beforeunload` and confirms, banners (merge report, parse error, layout ignored, save failed, file deleted), details panel incl. ontology panel, SSE reload — covers AC-2, AC-3, AC-17, AC-18, AC-19, AC-21, AC-22 (wiring) — check: `test/unit/shell/shell.test.tsx`

## End to end
- [x] T25 · e2e open, display and sync: `open.spec.ts`, `sync.spec.ts`, `viewport.spec.ts`, `perf.spec.ts` — covers AC-1, AC-2, AC-3, AC-4, AC-10, AC-20, AC-21, AC-23 — check: `npm run e2e -w apps/ontology-diagram-editor`
- [x] T26 · e2e editing, undo, save and reopen: `edit.spec.ts`, `save.spec.ts`, `export.spec.ts` — covers AC-11 – AC-17, AC-24 — check: `npm run e2e -w apps/ontology-diagram-editor`
- [x] T27 · e2e reload, errors and network: `reload.spec.ts`, `network.spec.ts` — covers AC-18, AC-19, AC-22, AC-25 — check: `npm run e2e -w apps/ontology-diagram-editor`

## Finish
- [x] T28 · Cross-browser run (`npm run e2e -w apps/ontology-diagram-editor -- --project=all`: Chromium and WebKit; Firefox dropped from the spec per idea Q22), app `README.md` (run, layout file, licences), app `architecture.md` "Reflects" line, `/arch-metrics` baseline — covers NFR platform — check: both browsers green; `/arch-metrics` result: system `pass`, app `warn` accepted per idea Q23 (no fail threshold, boundary or cycle; the warnings are cohesion H = 1 for one-file components and distance D > 0.5 for app-shell and server)
