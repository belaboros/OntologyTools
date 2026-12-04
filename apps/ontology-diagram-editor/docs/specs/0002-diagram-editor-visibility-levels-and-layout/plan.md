# Plan 0002 · Diagram editor: resizable panes, visibility levels and layout tools

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-11-30
- **Builds on:** [plan 0001](../0001-ontology-drawing-app/plan.md) (implemented). Everything here extends the existing components; no new component, library, dataset or language.
- **Interaction reference:** draw.io web app **v32.7.7** (GitHub release `jgraph/drawio` tag `v32.7.7`, published 2026-11-25, the current release on 2026-11-30), default settings. The recorded scenarios and the values copied from it are in [drawio-reference.md](drawio-reference.md).

## Approach

Four independent slices on top of the plan-0001 architecture, each a set of pure functions with a thin UI layer, so almost every rule is unit-testable without a browser:

1. **Levels are read once, visibility is a pure filter.** `ontology-reader` computes every IRI's effective level (FR-1: local name `level`, any namespace, integer, clamped 1–4, lowest wins, default 4) and stores it on nodes (`level`), on edges whose kind has a defining property (`level?` from the edge's `predicate` for `property`, `some`, `only`, `assertion`; none for `subclass`, `type`) and in `graph.levels` for the details panel. `diagram-model` gets `visibleGraph(graph, level)` → `{ nodes, edges }` (FR-3, FR-4). Everything downstream (rendering, auto-layout, merge, selection, snapping, Cmd+A) works on that visible sub-graph, so hidden elements can never be drawn, selected, laid out, saved or snapped to.
2. **The session holds one layout state per level.** `SessionState` keeps the graph once and a `levels` record of `LevelState { layout, savedLayoutText, history, origin }`, created lazily the first time a level is shown. Undo/redo/applyEdit act on the current level; `isUnsaved` is per level and "any level". Opening reads the four level files up front (four small GETs in parallel), so deriving a missing level (FR-9) needs no further I/O. Save writes every unsaved level independently (FR-11, NFR reliability).
3. **One layout file per level** `<name>.owl.ttl.L<n>.json`, same JSON schema as format v1, holding only that level's visible elements. The server computes the path from `path` + `level` (1–4); the legacy `<name>.owl.layout.json` has no route any more, so it is provably never read or written. Recorded in [ontology-diagram-editor/ADR-1004](../../architecture/adr/1004-layout-file-per-visibility-level.md), superseding ADR-1003.
4. **draw.io-style interaction is re-implemented in `diagram-view`** against the recorded reference ([ontology-diagram-editor/ADR-1005](../../architecture/adr/1005-drawio-interaction-parity-by-reimplementation.md)): a pure selection reducer (click, Shift+click, rubberband, Cmd+A, Escape), pure hit tests, pure grid snapping and alignment guides, a group move in `layout-editing` (`moveNodes`), keyboard nudging, and a wheel/drag-pan dispatcher. Panes become resizable with splitters, toggles and remembered widths in `app-shell`.

Why this shape: it keeps ADR-1001/1002 (own model and renderer, ELK only for auto-layout) intact, reuses every plan-0001 function (merge, `placeNew`, `moveNode`'s end re-routing, the snapshot undo stack) per level, and makes the spec's two riskiest promises testable: "only visible elements" is one function every consumer goes through, and "exactly as draw.io" is a table of recorded scenarios replayed by an e2e test.

## Alternatives considered
- **Replace the own renderer with maxGraph (the engine draw.io is built on)** to get draw.io parity "for free": parity would be closer by construction, but it reverses ADR-1002 (our layout model *is* the file format), would need re-implementing orthogonal segment drags and route-anchored labels on maxGraph, and the exceptions X-1 – X-9 mean switching off most of what it brings (edge selection, terminal re-attach, resize, connection arrows, clone, editing). Rejected; see ADR-1005.
- **Store all four levels in one file** (`<name>.owl.ttl.layouts.json` with a `levels` map): one atomic write, but the user chose a file per level (Q9), and one file means a failed save fails all levels.
- **Bump the layout format to v2 with a `level` field:** would guard against a renamed file, but adds a migration for no user-visible gain; the level is in the file name, which the server computes. The schema stays v1 (ADR-1004).
- **Visibility as CSS (`display:none`) on hidden shapes:** cheap to render, but auto-layout, merge, rubberband, Cmd+A, snapping and the saved file would all have to filter separately; one `visibleGraph` filter is safer.
- **Read a level's file only when it is first shown:** fewer requests, but FR-9 derivation needs to know which *other* levels have files; reading four small files on open is simpler and within the 1 s budget.
- **Snapping in `layout-editing`:** it is interaction policy (grid size, guide tolerance, Alt), not an orthogonality-preserving edit, so it lives in `diagram-view` and only produces the `(dx, dy)` passed to `moveNodes`.
- **A new `visibility` component:** one function and a constant table; it defines what a diagram at a level *is*, so it fits `diagram-model` (stable, no dependencies) without widening anyone's dependencies.

## Components and files

All paths are under `apps/ontology-diagram-editor/`. No component is added; responsibilities that change are updated in [components.json](../../architecture/components.json) and [architecture.md](../../architecture/architecture.md).

| Path | New/changed | Responsibility / change |
|------|-------------|-------------------------|
| `src/model/levels.ts` (**diagram-model**) | new | `Level = 1 \| 2 \| 3 \| 4`, `LEVELS` with labels `1: core` … `4: technical`, `clampLevel`, `DEFAULT_LEVEL = 4`, `visibleGraph(graph, level)`. |
| `src/model/graph.ts` | changed | `DiagramNode.level: Level`, `DiagramEdge.level?: Level`, `DiagramGraph.levels: Map<string, Level>` (every named subject with a level value). |
| `src/reader/levels.ts` (**ontology-reader**) | new | Collects level values: predicates whose IRI local name (after the last `#` or `/`) is `level`; integer literals only (`xsd:integer` or plain numeric lexical form); clamp; lowest wins (FR-1). |
| `src/reader/read.ts`, `build.ts` | changed | Attach `level` to nodes and to edges with a defining property; `levels` map on the graph. |
| `src/layout/move-nodes.ts` (**layout-editing**) | new | `moveNodes(layout, keys, dx, dy)`: translates the boxes, translates routes and labels of edges with both ends in `keys`, re-routes only the end that moved for edges with one end in `keys` (reusing `moveNode`'s end logic), one result (FR-16, FR-23). |
| `src/layout/move-node.ts` | changed | Its end re-routing helper is exported internally for `moveNodes`; `moveNode` = `moveNodes` with one key. |
| `src/codec/levels.ts` (**document-codec**) | new | `levelLayout(graph, level, files, options)`: the level's file merged against `visibleGraph` (FR-8), else derived from the nearest higher, then lower level with a valid file (FR-9: keep entries of visible keys, then `mergeLayout`), else `autoLayout` of the visible graph; returns `{ layout, report, origin: "file" \| "derived" \| "auto", problem? }`. |
| `src/codec/load.ts` | changed | `load` / `reload` split into `readDocument(ttl)` (graph or parse error) and `levelLayout`; `reload` re-merges each loaded level against the new visible graph. |
| `src/session/state.ts` (**session**) | changed | `level`, `levels: Partial<Record<Level, LevelState>>`, `files` (parsed level files); `showLevel`, `applyEdit` / `undo` / `redo` / `autoLayoutSession` on the current level; `isUnsaved(state, level?)`, `unsavedLevels`, `markSaved(state, level, text)`, `saveFailed(state, level, reason)`; selection pruning when shapes become hidden. |
| `src/session/selection.ts` | new | `Selection` gains `{ kind: "nodes"; keys: string[] }` (replaces `{ kind: "node" }`; one key = single selection); `selectedNodeKeys`, `pruneSelection(selection, visible)`. |
| `src/ui/diagram/selection.ts` (**diagram-view**) | new | Pure selection reducer for the draw.io rules: click, Shift/Cmd+click toggle, Alt+click (shape behind), click on empty canvas, rubberband (replace; Shift/Cmd toggle; Alt intersect), Cmd/Ctrl+A, Cmd/Ctrl+Shift+A, Escape, Alt+Arrow nearest shape (FR-13 – FR-15, FR-22, Q30). |
| `src/ui/diagram/hit.ts` | new | Pure hit tests: shapes caught by a rubberband rectangle (containment rule from the reference), screen ↔ world rectangles. |
| `src/ui/diagram/snap.ts` | new | Pure grid snapping (top-left to a 10 px grid) and alignment guides (edges, centres, equal spacing; tolerance 5) for a moving set of boxes against the other *visible* boxes; a guide overrides the grid on its axis; Alt disables both (FR-24). |
| `src/ui/diagram/gestures.ts` | changed | Pointer state machine: 4 px start tolerance; rubberband on empty canvas (Alt+drag also from a shape); group drag from a selected shape; select-then-drag from an unselected one (Shift/Cmd adds); Alt+Shift+drag moves the selection from anywhere; Shift locks the axis; segment/label drags as before; Space/right/middle/Ctrl+left drag pans; auto-scroll near the edge (Q32); Escape cancels; one `onEdit` per gesture. |
| `src/ui/diagram/wheel.ts` | new | Wheel dispatcher with draw.io's trackpad detection: trackpad scroll pans, a plain mouse wheel zooms one ×1.2 step, Alt(+Shift)+wheel scrolls, Ctrl/Cmd+wheel, Space+wheel and pinch (`ctrlKey` wheels, Safari `gesture*`) zoom at the cursor (FR-18, Q31). |
| `src/ui/diagram/keys.ts` | new | Diagram keyboard handling while the SVG has focus: arrow nudges via `moveNodes` (FR-23), Cmd/Ctrl+A, Escape. |
| `src/ui/diagram/DiagramView.tsx`, `shapes.tsx`, `style.ts` | changed | Focusable SVG; multi-selection highlight; rubberband rectangle; guide lines; grid background if T1 confirms draw.io draws it by default; no page outline or scrollbars (X-10); zoom range 5 % – 16 000 %; empty-level message. |
| `src/ui/shell/Toolbar.tsx` (**app-shell**) | changed | Level selector `<select>` with the four entries; unsaved marker "● unsaved" for the current level plus "(also L2, L4)" for others (FR-10). |
| `src/ui/shell/Splitter.tsx`, `pane-widths.ts` | new | Drag handles and collapse/restore toggles; pure `clampWidths(widths, total, minDiagram)`; widths in `localStorage` under one key, every access in try/catch (FR-19 – FR-21). |
| `src/ui/shell/use-editor.ts`, `App.tsx` | changed | Open = read ttl + four level files; level switch; save all unsaved levels with per-level results; FR-6 message for hidden elements; confirmation when any level is unsaved. |
| `src/ui/shell/DetailsPanel.tsx` | changed | Effective level line (FR-5); list of selected elements when several shapes are selected, each clickable (FR-17). |
| `src/ui/source/SourceView.tsx` (**source-view**) | changed | Highlights the ranges of every selected element (FR-17) (it already takes a list of ranges; only the shell's `highlighted()` changes). |
| `src/api/index.ts` (**api-contract**) | changed | `layoutPathFor(ttl, level)` → `x.owl.ttl.L<n>.json`; `level` query parameter (1–4) on `GET`/`PUT /api/layout`. |
| `src/server/layout-routes.ts` (**server**) | changed | Validates `level`, reads/writes only the level file; `400` for a missing or invalid level. |
| `test/fixtures/levels.owl.ttl`, `edge-levels.owl.ttl` | new | AC-1 and AC-4 fixtures. |
| `test/fixtures/acme-v2.owl.ttl` | changed | Refreshed from `data/ontology-acme-analytical-platform/acme-analytical-platform-v2.owl.ttl` (the data file now tags `:Status` and its members with `:level 4`; AC-3, AC-6). |
| `test/fixtures/generate-large.ts` | changed | Gives elements levels (every fourth class level 1, …) so AC-12/AC-23 have a non-trivial level 1. |
| `test/unit/**`, `test/e2e/*.spec.ts` | new/changed | See the verification map. |
| `docs/specs/0002-…/drawio-reference.md` | new | The pinned version, the values copied from it and the AC-24 scenario table. |
| `CLAUDE.md` (app) | changed | App rule: the server writes only `<name>.owl.ttl.L1..L4.json` next to an open `.ttl`. |

## Data and interfaces

### Levels (diagram-model, ontology-reader)
```ts
type Level = 1 | 2 | 3 | 4;
const LEVELS: readonly { level: Level; label: string }[] =
  [{ level: 1, label: "1: core" }, { level: 2, label: "2: basic" }, { level: 3, label: "3: detailed" }, { level: 4, label: "4: technical" }];
interface DiagramNode { /* … */ level: Level }
interface DiagramEdge { /* … */ level?: Level }        // only kinds property | some | only | assertion, from `predicate`
interface DiagramGraph { /* … */ levels: Map<string, Level> }   // IRIs with a valid value; absent ⇒ 4
function visibleGraph(g, level): { nodes: DiagramNode[]; edges: DiagramEdge[] }
// node visible ⇔ node.level ≤ level; edge visible ⇔ both ends visible ∧ (edge.level ?? 1) ≤ level
```
Level value parsing: a literal whose lexical form matches `^[+-]?\d+$` and whose datatype is `xsd:integer` (or a derived integer type) or untyped/plain; anything else (e.g. `"high"`, `1.5`, an IRI) is ignored. External nodes get their level from `graph.levels` too (usually none ⇒ 4).

### Layout files (api-contract, server, document-codec) — ADR-1004
- Path: `<name>.owl.ttl` → `<name>.owl.ttl.L<n>.json` (the full `.ttl` name plus `.L<n>.json`; computed by the server from `path` and `level`).
- `GET /api/layout?path=<rel.ttl>&level=<1-4>` → `{ text }` or `404`; `PUT …&level=<1-4>` body = layout text, atomic write as before. Missing/invalid `level` → `400`.
- Content: format `ontology-diagram-editor/layout`, **version 1** schema, unchanged; only keys of elements visible at that level (`serializeLayout` of the level's layout, which only ever holds visible keys).
- The legacy `<name>.owl.layout.json` is never requested, read, written or deleted.

### Per-level load and derivation (document-codec)
```
levelLayout(graph, level, files: Partial<Record<Level, string>>, options):
  v = visibleGraph(graph, level)
  if files[level] parses      → mergeLayout(v, parsed)            origin "file"   (FR-8)
  else for L in (level+1..4, level-1..1) with a parsing file
                               → mergeLayout(v, only visible keys of parsed L)   origin "derived" (FR-9)
  else                         → autoLayout(v)                     origin "auto"
  a file that does not parse   → problem reported for that level, treated as absent
```
The merge report ("n new, m removed") is shown for `file` levels only; a derived or auto level is simply unsaved.

### Session (session)
```ts
interface LevelState { layout: Layout; savedLayoutText: string; history: { past: Layout[]; future: Layout[] }; origin: "file" | "derived" | "auto" }
interface SessionState { path; text; graph; parseError?; level: Level; levels: Partial<Record<Level, LevelState>>;
                         files: Partial<Record<Level, string>>; selection?: Selection; banners: Banner[] }
```
- `openSession` → level 1 shown (FR-2); its `LevelState` built with `levelLayout`.
- `showLevel(state, level)` builds the level's state on first show, keeps every other level's state, prunes the selection to visible shapes.
- `savedLayoutText` = the file text for a `file` level (so a merge that changed something shows unsaved, as in 0001), `""` for `derived`/`auto` (always unsaved until saved).
- `unsavedLevels(state)` → levels to write; `markSaved(state, level, text)` per successful write; `saveFailed(state, level, reason)` → banner "Save of level 2 (basic) failed: …", that level stays unsaved.
- `reloadSession` (ttl changed): every loaded level is re-merged against the new `visibleGraph` (elements whose level changed appear/disappear like added/removed ones); histories cleared, as in 0001.
- Banners `layout-ignored` carry the level ("The level-2 layout file … was ignored").

### Selection (session, diagram-view)
`Selection = { kind: "nodes"; keys: string[] } | { kind: "edge"; key } | { kind: "element"; key } | { kind: "ontology" }`. The diagram view emits the next selection from its pure reducer; the shell stores it. Details panel: one key → full details as today; several → a list of labels, each clickable (sets the selection to that one key? **no** — it shows that element's details below the list without changing the selection, so the group stays selected for moving).

### Interaction (diagram-view)
- Grid size, guide tolerance, nudge steps, click tolerance, zoom factor and the rubberband containment rule are constants taken from the reference version and listed with their source in [drawio-reference.md](drawio-reference.md).
- A gesture is still previewed locally and committed as **one** `onEdit` on release (one undo step per drag, per arrow key press).
- Snapping and guides consider only boxes of `visibleGraph` that are not being moved.
- The diagram SVG is focusable (`tabindex=0`) and takes focus on pointer-down; Cmd/Ctrl+A, Escape and arrows are handled only while it has focus, so the source pane keeps normal text selection.

### Panes (app-shell)
- Layout: `grid-template-columns: <source>px 6px 1fr 6px <details>px`; handles 6 px wide, always rendered; toggles on each handle ("‹" / "›").
- Diagram minimum width 240 px; default widths: source 38 % of the window (as today), details 300 px.
- Storage key `ontology-diagram-editor.pane-widths` → `{ source, details, sourceBefore, detailsBefore }` (the "before collapse" widths for FR-20); unavailable storage ⇒ defaults.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none.
  - new `reads` / `writes` / `mayDependOn` edges: none (layout files are app-owned files next to the user's `.ttl`, not a shared dataset; spec Q1).
  - dataset contract changes: none.
  - base environment variables added or changed: none.
- **App level** (`apps/ontology-diagram-editor/docs/architecture/components.json` and `architecture.md`):
- **Components added/changed:** none added. Responsibility sentences updated for diagram-model (levels and visibility), ontology-reader (element levels), layout-editing (group moves), document-codec (per-level layouts and derivation), session (state per visibility level), diagram-view (selection, keyboard, draw.io-style gestures), app-shell (resizable panes, level selector), server (level files). Diagrams: context (file names), "Open a file", "Save" (per level) and a new "Switch level" sequence.
- **New dependencies between components:** none. All new code uses existing allowed edges (shell → session → codec → auto-layout/model; diagram-view → layout-editing/model).
- **ADRs:** [ontology-diagram-editor/ADR-1004](../../architecture/adr/1004-layout-file-per-visibility-level.md) (layout file per visibility level; supersedes ADR-1003), [ontology-diagram-editor/ADR-1005](../../architecture/adr/1005-drawio-interaction-parity-by-reimplementation.md) (draw.io v32.7.7 as the pinned interaction reference, re-implemented in diagram-view and checked by recorded scenarios). Both app-level: nothing another app can see changes.
- **App environment variables:** none (pane widths live in browser storage).
- **New languages:** none.

## Verification map
Unit tests are Vitest under `test/unit/<component>/`; e2e tests are Playwright under `test/e2e/` against the real server and a temporary start folder (plan 0001).

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1  | `test/unit/reader/levels.test.ts` › "levels: 1, other-namespace 2, 7→4, 0→1, 'high'→4, none→4, {3,2}→2" (fixture `levels.owl.ttl`) |
| AC-2  | `test/unit/shell/levels.test.tsx` › "selector has four entries, level 1 on open, level 1 again after opening another file"; e2e `levels.spec.ts` › "opens at level 1" |
| AC-3  | `test/unit/model/visibility.test.ts` › "acme v2: level 1 shows platform and PlatformService, hides Status and members; level 4 shows all"; e2e `levels.spec.ts` › "acme at level 1 and 4" |
| AC-4  | `test/unit/model/visibility.test.ts` › "edge rule at levels 1, 2, 3" (fixture `edge-levels.owl.ttl`) |
| AC-5  | `test/unit/shell/details-level.test.tsx` › "PlatformService shows level 1; element without level shows 4" |
| AC-6  | `test/unit/shell/levels.test.tsx` › "source click on hidden :DRAFT: no selection, message names level 4, selector stays 1"; e2e `levels.spec.ts` |
| AC-7  | e2e `level-files.spec.ts` › "save writes L1 and L4 only with visible keys; legacy x.owl.layout.json unchanged and without effect"; `test/unit/server/layout-route.test.ts` › "level param → .owl.ttl.L<n>.json; 400 without level; no route reaches .layout.json" |
| AC-8  | e2e `level-files.spec.ts` › "restart restores L1 and L4 exactly; added level-1 class → '1 new, 0 removed'"; `test/unit/codec/levels.test.ts` › "file level merges against visible graph" |
| AC-9  | `test/unit/codec/levels.test.ts` › "derive from L4", "derive from L1 places others without overlap", "no files → auto-layout of visible only"; `test/unit/session/levels.test.ts` › "derived level is unsaved" |
| AC-10 | `test/unit/session/levels.test.ts` › "undo per level; edits kept across switches; both unsaved" |
| AC-11 | `test/unit/shell/save-levels.test.tsx` › "Save writes exactly L1 and L2; no marker after"; › "opening another file with level 2 unsaved asks to confirm" |
| AC-12 | `test/unit/autolayout/visible-layout.test.ts` › "200-element fixture level 1: < 3 s, only level-1 keys, no overlaps, valid routes, L4 unchanged, one undo restores"; e2e `perf.spec.ts` › "auto-layout level 1" |
| AC-13 | `test/unit/diagram-view/selection.test.ts` › "rubberband selects contained, Shift adds, empty click clears"; e2e `selection.spec.ts` › "rubberband does not pan" |
| AC-14 | `test/unit/diagram-view/selection.test.ts` › "Shift+click toggles; edge click selects only the edge" |
| AC-15 | `test/unit/diagram-view/keys.test.tsx` › "Cmd/Ctrl+A selects all visible shapes, none hidden; Escape clears; ignored without diagram focus" |
| AC-16 | `test/unit/layout/move-nodes.test.ts` › "inner edges translated exactly, boundary edges valid, outside node fixed" (+ property-based random group moves keep `isValidRoute`); `test/unit/diagram-view/gestures.test.tsx` › "group drag is one onEdit"; e2e `selection.spec.ts` › "Cmd+A then drag moves everything by the same offset, one undo" |
| AC-17 | `test/unit/shell/multi-select.test.tsx` › "two selected: both ranges highlighted, both listed, click shows details" |
| AC-18 | `test/unit/diagram-view/wheel.test.ts` › "trackpad scroll pans, layout/unsaved unchanged; mouse wheel zooms; Ctrl/Cmd wheel zooms at cursor"; `gestures.test.tsx` › "auto-scroll near the edge"; e2e `viewport.spec.ts` (updated) |
| AC-19 | `test/unit/shell/pane-widths.test.ts` › "clamp to 0 and to diagram minimum"; e2e `panes.spec.ts` › "drag each handle to 0, handle visible, drag back" |
| AC-20 | e2e `panes.spec.ts` › "toggle 320 → 0 → 320" |
| AC-21 | e2e `panes.spec.ts` › "widths 0 and 250 survive reload and another file"; `pane-widths.test.ts` › "storage throws → defaults" |
| AC-22 | `test/unit/shell/save-levels.test.tsx` › "L2 fails, L1 succeeds: error names level 2, L2 stays unsaved, L1 not"; e2e `level-files.spec.ts` › "read-only L2.json"; `test/unit/codec/layout-file.test.ts` (existing: sorted keys, identical bytes) |
| AC-23 | e2e `perf.spec.ts` › "switching levels on the 200-element fixture < 1 s each" |
| AC-24 | e2e `drawio-parity.spec.ts`: replays every row of the scenario table in [drawio-reference.md](drawio-reference.md) (data in `test/e2e/drawio-scenarios.ts`) and compares selection, viewport and positions |
| AC-25 | e2e `drawio-parity.spec.ts` › "excepted gestures X-1 – X-10 change nothing" (rubberband around an edge, edge-end drag, double-click, Delete, Cmd+C/V, Cmd+D, hover) |
| AC-26 | `test/unit/diagram-view/keys.test.tsx` › "arrow = small step, Shift+arrow = large step, inner edges follow, two undos"; e2e row in `drawio-scenarios.ts` |
| AC-27 | `test/unit/diagram-view/snap.test.ts` › "snaps to grid, to a guide, Alt = exact, hidden shape gives no guide"; e2e `drawio-parity.spec.ts` › guide is shown while dragging |

Every task also runs the quality gate: `pre-commit run --all-files` and `npm test -w apps/ontology-diagram-editor`; tasks with e2e checks run `npm run e2e -w apps/ontology-diagram-editor`.

## Risks and mitigations
- **draw.io's trackpad detection is heuristic** (Q31) → copy its classification function as is and unit-test it with recorded event sequences; e2e sends both kinds.
- **The recorded draw.io behaviour is wrong or incomplete** (it was drafted from the v32.7.7 source) → task T1 replays the scenario table by hand in draw.io v32.7.7 before any gesture code is written; any difference corrects the table, and any behaviour that does not fit the app is asked and logged (spec Q27) before it becomes an exception.
- **Gesture conflicts** (rubberband vs. segment/label drags vs. Space-pan) → one explicit pointer state machine with a table-driven unit test of start conditions; segment and label handles keep priority over the background as today.
- **Pinch on Safari** sends `gesture*` events, not `ctrlKey` wheels → handle both; WebKit e2e project (`--project=all`) covers it.
- **Per-level memory** (4 × history snapshots) → at ~200 elements a layout is a few KB; no limit needed.
- **Arrow-key nudges flooding the undo stack** → required by FR-23 (one step per press); fine.
- **Derived layouts surprising the user** (a level looks "saved" but is not) → derived/auto levels are always marked unsaved, and the marker lists unsaved levels.
- **`localStorage` throws** (Safari private mode) → every access in try/catch, tested.
- **Fixture drift**: `test/fixtures/acme-v2.owl.ttl` lags the data file → refreshed in T2; tests never read `data/`.

## Out of scope for this plan
- Everything listed as a non-goal or an exception X-1 – X-9 in the spec.
- Following later draw.io releases (the reference stays v32.7.7 until the spec changes).
- Migrating or cleaning up existing `<name>.owl.layout.json` files (Q13: ignored).
