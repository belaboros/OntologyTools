# Plan 0022 · Crossing grid: the axis names become the class shapes

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-08

## Approach
The two headings become members of the grid, arranged by the function that already arranges the bars ([ADR-1017](../../architecture/adr/1017-headings-as-arranged-members-of-a-grid.md)). Moving, nesting, copying, hiding the links to the owner, auto-layout as one block and free spots for shapes that leave the grid then work through existing code. The new work is the rule for classes in use, the geometry, the drawing, the switch, and one key in the layout file ([ADR-1016](../../architecture/adr/1016-layout-file-format-v5-with-class-shapes.md)). No component and no dependency between components is added.

1. **Look (design-guide).** `shapes.grid.heading` with two values. All else comes from the shape of the class. `nodeSize` moves here from auto-layout, because drawio-export needs it too and may not depend on auto-layout.
2. **Choice and rules (diagram-model).** `GridChoice.classShapes`, headings in the frame tree, and the rule for classes in use in `settleFrames`.
3. **Geometry (layout-editing).** Thickness of the two strips, boxes of the headings, smallest size of the grid.
4. **File (document-codec).** Layout file v5.
5. **Placement (auto-layout).** Works through the box kind `bar`; mostly tests.
6. **Drawing and copying (diagram-view, drawio-export).**
7. **Command, undo and panel (session, app-shell).** One command, the default for new grids, reasons and messages. This comes after the drawing, so the app never makes a grid that it can't draw.
8. **ACME B.** The switch is used in the finished editor.

### Rules made precise
- **In use** (spec, Terms): `usedAs` on what is in force at level 4. Every choice in force at some level is in force there, and so is the grid itself. The grid's own bars don't count.
- **Who wins:** any other use of a class wins over a heading, whatever the level (FR-5, FR-13). Between two headings, the less detailed level wins, then the lower `rank`. Commands are stricter: a new grid does not take a class that is a heading of any other grid, also of a more detailed one (FR-5).
- **Less detailed levels are free to act.** FR-6 blocks only levels that show the grid. If level 1 makes `:C` a frame and a grid of level 2 has it as a heading, the frame is made, the grid changes to grey text and a message says so. Undo at level 1 restores both.
- **Undo and redo** never change a less detailed level. If a step at level 3 would put `:C` into a frame and level 1 has meanwhile made it a heading, the entry is left out, with a message (ADR-1017).
- **Changing a class:** a grid with grey text keeps it, also if the new class is free. A grid with class shapes keeps them if the new class is free, and otherwise changes to grey text. Swapping keeps the choice.
- **Geometry.** A strip is as thick as the text lines of its class need, plus `heading.paddingY` on both sides, and `heading.gap` lies between it and the bars. The column heading reaches from the left side of the first column to the right side of the last one; the row heading in the same way from the first to the last row. An empty direction counts as one bar. The grid's smallest size fits each heading's widest line plus the `paddingX` of its shape on both sides. Grids with grey text keep `axis.band` and don't change by a pixel.
- **Growing:** switching on grows the grid only if it is smaller than its new smallest size, to the right and downwards. Otherwise the bars become smaller. Switching off never shrinks it.
- **Turned shape:** the row heading is the plain shape with width and height exchanged, turned by −90° as a whole. Corners, lines of text and selection outline therefore need no second version.
- **A class from another ontology** has one text line and a dashed outline. Its heading has the same.
- **Drawing order:** frame, headings, columns, rows, dots, then arrows and plain shapes.
- **A heading copied without its grid** gets its usual size around the centre of the heading, and its copied arrows are fitted to it again.

## Alternatives considered
- **Headings as decoration, a box kind of their own, or the less detailed level wins:** rejected in ADR-1017.
- **No new file version, a second list, or stored boxes:** rejected in ADR-1016.
- **Reuse the class shape's height (50 px) for the strips:** rejected. The spec asks for strips as thick as the two lines need. With the first proposal below they are 39 px.
- **A checkbox "Class shapes":** rejected. The spec names two looks to choose from, and two radio buttons name both. They work with the keyboard.
- **`nodeSize` in layout-editing:** possible, but it depends only on the guide and the text lines, not on a layout.
- **Write the ACME B files with a script:** rejected, as in plan 0021. Text widths come from the browser, and using the real switch is also an acceptance test.

## Components and files
Paths are relative to `apps/ontology-diagram-editor/` unless they start with `data/` or `tools/`.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/guide/schema.ts`, `design-guides/variant-b.yaml`, `test/fixtures/guides/*.yaml` | changed | `shapes.grid.heading` |
| `src/guide/node-size.ts` | new | `nodeSize`, moved from `src/autolayout/elk.ts`; auto-layout still exports it |
| `src/model/grids.ts` | changed | `GridChoice.classShapes`, `GridPart.classShapes`, `headingsOf(grid)` |
| `src/model/claims.ts` | changed | `Taken.headings`; `usedAs` (replaces `whyNoBar`); reserved classes are not claimed |
| `src/model/class-shapes.ts` | new | The first grid whose class shapes are not possible; the choices without them; the entries of a level that would use a heading |
| `src/model/frame-choices.ts`, `frames.ts`, `index.ts` | changed | Settling in rounds; headings as members of the grid; `DroppedFrame.classUse` |
| `src/layout/rules.ts`, `frame-context.ts`, `grids.ts` | changed | Values and measured sizes of headings; `gridAreas().headings`; smallest size; `arrangeBars` sets them too |
| `src/codec/grid-entries.ts`, `layout-file.ts` | changed | Format v5, reads v1 – v5 |
| `src/autolayout/elk.ts`, `index.ts`, `place-new.ts`, `reframe.ts`, `former-bars.ts`, `grid-blocks.ts` | changed | Import of `nodeSize`; comments that say "bar"; no new logic expected |
| `src/ui/diagram/shapes.tsx`, `GridShape.tsx`, `DiagramView.tsx` | changed | `NodeShape` can be turned; headings instead of `AxisNames`; drawing order |
| `src/drawio/grid.ts`, `convert.ts`, `styles.ts` | changed | Headings inside the container, turned label, a heading without its grid |
| `src/session/grids.ts`, `choose.ts` | changed | `setClassShapes`; the default of a new grid; headings belong to a grid |
| `src/session/history.ts`, `apply-frames.ts` | changed | Entries left out on undo and redo; dropped class shapes put back |
| `src/session/banners.ts`, `reasons.ts`, `grid-panel.ts`, `index.ts` | changed | Texts for a class in use and for a heading; the switch in `GridPanel`; hidden links of headings |
| `src/ui/shell/GridSection.tsx`, `App.tsx`, `use-editor.ts`, `styles.css` | changed | The switch and its wiring |
| `test/support/grids.ts` | changed | `withShapes(choices)`; `gridOf` still gives grey text |
| `test/support/print-grids.ts` | changed | Adds `headings` (`{ columns, rows }` with key and box) to a grid with class shapes; all else stays |
| `test/support/print-boxes.ts` | new | Prints key, kind, parent and box of every shape per level as JSON, for the overlap check of AC-15 |
| `test/support/print-input.ts` | new | Reads a file with its layout files, for both print scripts |
| `data/ontology-acme-analytical-platform-b-v1.0/ontology.owl.ttl.L1.json` … `L4.json` | changed | v5 with class shapes (FR-15) |
| `tools/ontology/acme-b-grid.test.mjs` | changed | AC-15 |

## Data and interfaces
```ts
// design-guide
nodeSize(node, guide, measure): { w: number; h: number }                       // moved, unchanged

// diagram-model
interface GridChoice { /* columns, rows, rank */ classShapes?: true }           // absent: grey text
interface GridPart { /* … */ classShapes?: true }                               // members of the frame then include both classes
interface Heading { grid: string; direction: GridDirection; level: Level }
interface Taken { /* made, parents, grids, claims */ headings: Map<string /* class */, Heading> }
type Use =
  | { kind: "frame" | "grid"; level: Level }
  | { kind: "member" | "bar" | "heading"; owner: string; level: Level }
usedAs(taken: Taken, key: string, grid: string): Use | undefined                // apart from its use by `grid`
classInUse(taken: Taken, grid: string, classes: readonly string[]): { class: string; use: Use } | undefined
interface DroppedFrame { /* … */ classUse?: { class: string; use: Use } }       // only the class shapes of the grid were dropped

// layout-editing
interface GridAreas { /* bars, names, axes */ headings?: { columns: Box; rows: Box } }

// session
setClassShapes(state, { owner: string; on: boolean }, options): SessionState
interface GridPanel { /* … */ classShapes?: Offer & { on: boolean } }           // Offer: enabled, reason; absent for a shape that is no grid
```

Layout file v5, the level 1 entry of ACME B (levels 2 to 4 have no `classShapes`, `columns` and `rows`; the numbers are examples):
```json
"http://analytical.platform.acme.org#AcmeAnalyticalPlatform": {
  "bars": ["…#ACC", "…#AWS", "…#DEV", "…#Databricks", "…#Environment", "…#IDPP", "…#LAB", "…#PRD", "…#PlatformService", "…#PowerBI", "…#Snowflake"],
  "classShapes": true,
  "columns": { "class": "http://analytical.platform.acme.org#Environment" },
  "h": 397,
  "rows": { "class": "http://analytical.platform.acme.org#PlatformService" },
  "w": 647, "x": 573, "y": 400
}
```

Design guide, new values. They are a first proposal; the user checks the picture in T6 and T10:
```yaml
  grid:
    heading: { paddingY: 6, gap: 8 }   # class shapes at the edges: above and below the text lines, and to the bars
```

**Panel.** A group "Class names" with the radio buttons "Class shapes" and "Grey text". Reasons: "C is a frame at level 3 (detailed)." · "C is in the frame F at level 3 (detailed)." · "C is a grid at level 1 (core)." · "C is a column of the grid X at level 1 (core)." · "C is a heading of the grid X at level 1 (core)." · "Defined at level 2 (basic)." For a heading, in the frame and grid sections: "A heading of the grid W."

**Messages**, with the existing kind `frame-conflict`: "Level 1 (core): the grid W shows grey text, because C is in the frame F at level 3 (detailed)". For undo and redo: "Level 3 (detailed): C left the frame F, because level 1 (core) makes it a heading of the grid W".

**draw.io.** The headings follow directly after the container, in place of the two text cells. Each is an `object` with the data of spec 0003 FR-13, in the style of its class. The row heading also has `horizontal=0`, which turns the label so that it reads upwards.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none
  - new `reads` / `writes` / `mayDependOn` edges: none
  - dataset contract changes: none (the ACME B files are not a registered dataset)
  - base environment variables added or changed: none
- **App level** (`docs/architecture/components.json` and `architecture.md`):
- **Components added/changed:** none added. Changed responsibilities, each still one sentence, updated with the code in T11:
  - design-guide: "… **gives the size of a node's box in the guide's look** …"
  - layout-editing: "… the arrangement of a grid's bars **and headings** …"
  - auto-layout: no longer "box sizes from the guide's text lines"
- **New dependencies between components:** none
- **ADRs:** [ontology-diagram-editor/ADR-1016](../../architecture/adr/1016-layout-file-format-v5-with-class-shapes.md) (layout file v5, supersedes ADR-1014), [ontology-diagram-editor/ADR-1017](../../architecture/adr/1017-headings-as-arranged-members-of-a-grid.md) (headings as members, classes in use; extends ADR-1015 and ADR-1013)
- **App environment variables:** none
- **New languages:** none

## Verification map
Unit tests: `npm test -w apps/ontology-diagram-editor`; e2e: `npm run e2e -w apps/ontology-diagram-editor`. Paths are relative to `apps/ontology-diagram-editor/test/` unless they start with `tools/`. New e2e tests are in `e2e/grid-headings.spec.ts`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 (FR-1) | `unit/layout/grid-headings.test.ts` › "AC-1 geometry" for 0 – 9 bars per direction, both label positions and odd sizes; `unit/diagram-view/grid-headings.test.tsx` › "AC-1 drawn once, turned, no grey text" |
| AC-2 (FR-2) | `unit/diagram-view/grid-headings.test.tsx` › "AC-2 other guide values", "AC-2 both text lines"; `unit/layout/grid-headings.test.ts` › "AC-2 long class names"; `unit/guide/schema.test.ts` › "shapes.grid.heading is required and checked"; `unit/guide/no-hard-coded-style.test.ts`; `e2e/grid.spec.ts` › "AC-3 screenshot" with the new baseline (Chromium on macOS, the user checks it once) |
| AC-3 (FR-3) | `e2e/grid-headings.spec.ts` › "AC-3 switch with the keyboard"; `unit/session/class-shapes.test.ts` › "AC-3 off and on in a crowded layout" |
| AC-4 (FR-4) | `unit/session/class-shapes.test.ts` › "AC-4 a new grid"; `unit/codec/layout-file.test.ts` › "AC-4 v4 has grey text"; `unit/session/class-shapes.test.ts` › "AC-4 a v4 file opens as stored, nothing unsaved" |
| AC-5 (FR-5) | `unit/model/class-shapes.test.ts` › "AC-5 every use, at the same, a less and a more detailed level"; `unit/session/class-shapes.test.ts` › "AC-5 new grid", "AC-5 changed class", "AC-5 frame at level 3"; `unit/session/grid-panel.test.ts` › "AC-5 reason" |
| AC-6 (FR-6) | `unit/session/class-shapes.test.ts` › "AC-6 refused at levels 2, 3 and 4"; `unit/session/frame-panel.test.ts` and `grid-panel.test.ts` › "AC-6 names the grid", "AC-6 after grey text" |
| AC-7 (FR-7) | `unit/model/class-shapes.test.ts` › "AC-7 hidden and drawn arrows"; `unit/autolayout/reframe-headings.test.ts` › "AC-7 routes end at the heading and at the border", with both line shapes; `unit/session/grid-panel.test.ts` › "AC-7 hidden links in words" |
| AC-8 (FR-8) | `e2e/grid-headings.spec.ts` › "AC-8 click, drag and resize"; `unit/session/grid-reload.test.ts` › "AC-8 r4 added: the headings span all bars"; `unit/autolayout/grid-layout.test.ts` › "AC-8 one block with its headings" |
| AC-9 (FR-9) | `unit/session/class-shapes.test.ts` › "AC-9 another class", "AC-9 swap", "AC-9 convert to shape" |
| AC-10 (FR-10) | `unit/session/class-shapes.test.ts` › "AC-10 inherited"; `unit/session/grid-panel.test.ts` › "AC-10 names the defining level" |
| AC-11 (FR-11) | `unit/session/grid-history.test.ts` › "AC-11 one undo for four levels, and redo", "AC-11 unsaved levels", "a step never changes a less detailed level" |
| AC-12 (FR-12) | `unit/codec/layout-file.test.ts` › "v5 round trip", "v1 to v4 read as before", "unknown version 6"; `e2e/grid-headings.spec.ts` › "AC-12 save and reopen", bytes of the files and the `.ttl` compared |
| AC-13 (FR-13) | `unit/model/class-shapes.test.ts` › "AC-13 two grids, one class"; `unit/session/class-shapes.test.ts` › "AC-13 contradicting files", at the same and at a more detailed level |
| AC-14 (FR-14) | `unit/drawio/grid-headings.test.ts` › "AC-14 children of the container", "AC-14 connector at the heading", "AC-14 a heading alone"; `unit/shell/copy.test.tsx` › "AC-14 message"; `e2e/drawio-cli.spec.ts` › "AC-14" |
| AC-15 (FR-15) | `tools/ontology/acme-b-grid.test.mjs` › "AC-15 class shapes at all levels", "AC-15 no overlaps". Once, in T10: the user accepts the pictures, a scratch script finds nothing new or removed, and `git diff` shows no change of the `.ttl` |
| AC-16 | All existing tests in `unit/` and `e2e/`. Changed expectations only as AC-16 allows, listed in the commit |
| Edge cases | Empty direction, long names: `unit/layout/grid-headings.test.ts`. Class disappears: `unit/session/grid-reload.test.ts`. Class no longer in use, grid in a frame, selected heading, selected arrow: `unit/session/class-shapes.test.ts`. Growing over a shape: `unit/autolayout/reframe-headings.test.ts` |
| NFR speed | `unit/session/class-shapes.test.ts` › "switch at level 1 of acme-v5 with four levels within budget(200)"; `e2e/perf.spec.ts` stays green |
| NFR keyboard | AC-3 |
| NFR without colour | AC-1 (place at the edge) and AC-2 (type line) |
| NFR identical file | AC-12 |
| Quality gate | `npm run lint`, `npm run typecheck`, `npm test`, `pre-commit run --all-files`, `/arch-metrics` |

## Risks and mitigations
- **Code that means only columns and rows now also gets headings through `members`** → T2 goes through every use of `members`, `"bar"` and `Layout.grids`, and lists in the commit which ones must use `grid.columns` and `grid.rows`. The property test "every edit keeps `grids`, the arrangement and valid routes" also runs with class shapes.
- **Settling in rounds gives another result than today for grids with grey text** → without class shapes there is exactly one round, and the existing tests of `settleFrames` run unchanged.
- **The straight arrow of PlatformService crosses the grid**, because it starts at the left edge → allowed by the spec. For ACME B, PlatformTeam is moved to the left of the grid in T10, so the arrow leaves the grid at once.
- **Text widths differ between Node and the browser**, so a grid at its smallest size could grow in the AC-15 test → widths are rounded up to the guide's grid step, and the ACME B grid is saved somewhat larger than its smallest size.
- **draw.io turns two-line HTML labels differently from plain ones** → T7 checks this first with the draw.io command-line test, before the rest of the export is written.
- **Guides written by others stop loading, because `heading` is required** → on purpose, as in plan 0021; the message names the missing key.

## Out of scope for this plan
- Everything in the spec's non-goals.
- Routing arrows around the bars or around the grid.
- Shrinking a grid when it is switched to grey text.
