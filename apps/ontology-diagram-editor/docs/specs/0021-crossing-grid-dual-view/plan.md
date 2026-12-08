# Plan 0021 · Crossing grid: draw one whole split two ways

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-07

## Approach
A grid is a frame whose members are chosen by class and arranged by one function ([ADR-1015](../../architecture/adr/1015-grids-as-frames-with-arranged-members.md)). Moving, snapping, nesting, undo across levels and the draw.io container already work from the frame tree of `visibleGraph`. This plan adds the grid to that tree and changes only the places where a grid differs. No component and no dependency between components is added.

1. **Order in the ontology (ontology-reader).** The graph gets the closed list (`owl:oneOf`) of each class. The order in the file is already known from the source ranges.
2. **Choices and bars (diagram-model).** `LevelFrames` gets `grids`. `settleFrames` applies the rules between grids, frames and levels. The frame tree gets the ordered columns and rows and the crossings with their links, and `visibleGraph` hides the arrows of FR-6.
3. **Look (design-guide).** A section `shapes.grid` with all visual values.
4. **Geometry (layout-editing).** `arrangeBars` computes every bar's box from the grid's box. Growing, resizing and moving use it.
5. **File (document-codec).** Layout file v4 with a section `grids` ([ADR-1014](../../architecture/adr/1014-layout-file-format-v4-with-grids.md)).
6. **Placement (auto-layout).** A grid is one block with its current size. `reframe` converts in place and puts former bars on free spots near the grid.
7. **Commands and panel (session, app-shell).** Four commands, one query for the whole content of the panel, and a selection for a dot.
8. **Drawing and copying (diagram-view, drawio-export).**
9. **ACME B.** The grid is made with the finished editor.

### Rules made precise
- **Classes on offer (FR-1):** every visible target of an "a" arrow of a part, apart from the owner itself. An owner that is a class can have its own instances as parts, but FR-7 keeps both class shapes outside the grid, so it can't be its own column or row class.
- **Parts across levels:** a link visible at a level is visible at every more detailed one, so a part stays a part. A grid claims its parts once for all levels from its own up (ADR-1015). A shape that becomes a bar only at level 4 can therefore not be put in a frame at level 3. The checkbox is disabled with the reason "A column of the grid W from level 4 (technical) on."
- **Settling order:** levels 1 to 4; in a level the made frames, the members, then the grids by `rank` and owner IRI. A grid is dropped as
  - `stale`: the owner or one of its classes is not visible at that level, or both classes are the same;
  - `conflict`: the owner is a frame at the same or a less detailed level, or a bar of a less detailed grid, or a less detailed level makes it a grid with other classes;
  - `redundant`: a less detailed level makes the same grid.

  A frame or membership is dropped as `conflict` if a less detailed grid claims the shape, or if the frame's owner is a less detailed grid.
- **Two grids of one level that share a part:** the one made first keeps it (`rank`). Two grids never contain each other, because the owner of a grid is not a bar of a grid of the same level.
- **Order of a direction at a level:** first the bars in the stored order, if there is one. Then the other bars visible at the defining level, then those visible only at this level; each group in the order of the closed list, then of the file. Without a stored order the first group is empty, so a new part takes its place in the ontology (FR-8, idea Q16).
- **Stored order and lost parts:** an IRI in `order` that is no longer in the graph is removed when the file opens or reloads. One that is only excluded for now, for example by a frame, stays, so undo brings it back to its place.
- **Changing a class** drops the stored order of that direction. Swapping exchanges the two directions with their orders.
- **A part in both classes (FR-13)** is a column. Its "a" arrow to the row class stays, because that is not the class of its direction.
- **Geometry.** Inside the frame, from the outside in: the frame's padding and label band as today; a strip at the top with the name of the column class; a strip at the left with the name of the row class, turned by 90°. The columns start at the top strip and the rows at the left strip. The first row starts below the column names, and the first column right of the row names. Bars reach one gap past the last crossing. Widths and heights are whole pixels, and what is left over is added behind the last bar, so sizes and gaps are exactly equal.
- **Sizes.** A column is at least as wide as the widest column name with padding, and a row at least as high as its name and a dot need. The smallest grid also fits both class names and the owner's label. A new grid uses the guide's preferred cell size if that is larger. Measured widths are rounded up to the guide's grid step, so small font differences between browsers don't change the picture. An empty direction counts as one bar.
- **A new part makes the grid grow** only if the bars would become too small. Otherwise the bars are spread again in the same box.
- **Former bars (FR-2, edge cases):** their boxes are dropped, and they go on the first free spot on the existing spiral around the old grid's centre, columns first, then rows. All other shapes and frames are obstacles.
- **Arrows at a bar** are drawn above the grid. Routing uses the bar's box like any other box. A saved route whose ends still lie on the boxes is kept.
- **Drawing order:** frame, class names, columns, rows, dots, then the arrows and the plain shapes. Rows are partly transparent, so columns show behind them. At a crossing a click selects the row; Alt+click selects the column, as for any shape behind another.
- **Dots:** pressing one and dragging moves the grid. A click selects the crossing. The panel then lists its links as buttons. The source pane highlights all of them, and after choosing one only that one, with the lines an arrow would highlight. For Copy, a selected dot is refused like a selected arrow.
- **Copying only the grid** takes its bars along (FR-17). Copying a frame alone stays as it is.
- **Async commands:** as for frames. An auto-layout that finishes after a grid changed is dropped.

## Alternatives considered
- **A list of grids beside the frame tree, the bars as decoration of one node, or ticked members:** rejected in ADR-1015.
- **Storing the bars' boxes, or only the classes:** rejected in ADR-1014.
- **Grid as an ELK compound node with fixed bar positions:** rejected. ELK's layered algorithm does not keep child positions, and bars overlap each other, which it can't represent.
- **Row class name written horizontally:** rejected. "PlatformService" would take about 120 px from every grid's width, only for the strip.
- **Choose classes in a dialog:** rejected. Two native selects in the panel work with the keyboard and match the frame controls.
- **Write the ACME B files with a script:** rejected, as in plan 0019. Text widths come from the browser, and making the grid with the real editor is also the acceptance test.

## Components and files
Paths are relative to `apps/ontology-diagram-editor/` unless they start with `data/` or `tools/`.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/reader/closed-lists.ts` | new | `owl:oneOf` lists of named classes, stated directly or through `owl:equivalentClass`, in order |
| `src/reader/read.ts`, `src/model/graph.ts` | changed | `DiagramGraph.closedLists` (not on the nodes, so the snapshot of spec 0016 stays) |
| `src/model/grids.ts` | new | `GridChoice`, the changes to a choice (class, swap, order), parts and classes of an owner, ordered bars and crossings of a level |
| `src/model/claims.ts` | new | Which grid claims which part, and why a part is not a bar |
| `src/model/frame-choices.ts` | changed | `LevelFrames.grids`; `settleFrames` also settles grids |
| `src/model/frames.ts`, `levels.ts`, `links.ts`, `index.ts` | changed | `Frame.grid`; `visibleGraph` hides type arrows of bars and links behind dots |
| `src/model/layout.ts` | changed | `Layout.grids`; `boxKinds(layout)`: shape, frame, grid or bar |
| `src/guide/schema.ts`, `index.ts` | changed | Section `shapes.grid`, its types |
| `design-guides/variant-b.yaml`, `test/fixtures/guides/*.yaml` | changed | Values for `shapes.grid` |
| `src/layout/grids.ts` | new | Name widths, smallest and preferred size, `arrangeBars`, name areas, centre of a crossing |
| `src/layout/frames.ts`, `rules.ts`, `move-nodes.ts`, `index.ts` | changed | Grids in the frame context; growing, resizing and moving a grid |
| `src/codec/grid-entries.ts` | new | Reads and writes the entries of the section `grids` |
| `src/codec/layout-file.ts`, `merge.ts`, `levels.ts` | changed | Format v4, reads v1 – v4; merging by four kinds; choices with grids |
| `src/autolayout/grid-blocks.ts` | new | The graph that ELK sees: grids as leaves with their size, arrows of bars at the grid |
| `src/autolayout/elk.ts`, `place-new.ts`, `place-frames.ts`, `memberships.ts`, `reframe.ts`, `spots.ts` | changed | Use the blocks; never move a bar on its own; convert to and from a grid; spots for former bars |
| `src/session/grids.ts` | new | `convertToGrid`, `convertGridToShape`, `setGridClass`, `moveBar` |
| `src/session/grid-panel.ts` | new | `gridPanel(state)`: the content of the panel section; `crossingPanel(state)` for a selected dot |
| `src/session/relations.ts` | new | Links in words (moved from `frame-panel.ts`), shared by both panels |
| `src/session/frame-panel.ts`, `frames.ts`, `banners.ts`, `apply-frames.ts`, `selection.ts`, `copy.ts`, `async.ts`, `state.ts`, `index.ts` | changed | Reasons for grids and bars; conflict texts; selection of a crossing; bars copied with their grid; current sizes for auto-layout |
| `src/ui/diagram/GridShape.tsx` | new | Draws a grid: class names, columns, rows, dots |
| `src/ui/diagram/DiagramView.tsx`, `gesture-start.ts`, `gestures.ts`, `selection.ts`, `style.ts`, `types.ts` | changed | Grid layer, drawing order, presses on bars and dots |
| `src/ui/shell/GridSection.tsx`, `CrossingDetails.tsx` | new | Controls of the grid; links of a dot |
| `src/ui/shell/DetailsPanel.tsx`, `App.tsx`, `use-editor.ts`, `styles.css` | changed | Show the sections, wire the commands, highlight a chosen link |
| `src/drawio/grid.ts` | new | Cells of class names, bars and dots inside a grid's container |
| `src/drawio/convert.ts`, `styles.ts` | changed | Use them; styles from `shapes.grid` |
| `test/support/grids.ts`, `test/fixtures/grid.owl.ttl`, `test/fixtures/acme-b.owl.ttl` | new | Base fixture of the spec, `gridOf(level, owner, columns, rows)`, a copy of ACME B for the screenshot |
| `test/support/print-grids.ts` | new | Prints the grids of a file per level as JSON, for tools tests (as `print-frames.ts`) |
| `test/support/print-frames.ts` | changed | Leaves grids out, so its output stays stable |
| `data/ontology-acme-analytical-platform-b-v1.0/ontology.owl.ttl.L1.json` … `L4.json` | changed | v4 with the grid (FR-18) |
| `tools/ontology/acme-b-grid.test.mjs` | new | AC-18 |

## Data and interfaces
```ts
// diagram-model
interface GridAxis { class: string; order?: string[] }                                   // order only if the user changed it
interface GridChoice { columns: GridAxis; rows: GridAxis; rank?: number }                // rank absent: 1
interface LevelFrames { made: string[]; members: Record<string, string[]>; grids?: Record<string /* owner */, GridChoice> }
interface DroppedFrame { /* … */ grid?: GridChoice }                                     // a dropped grid, so undo can put it back
interface Crossing { column: string; row: string; links: DiagramEdge[] }                 // only where there is a link
interface GridPart { columnClass: string; rowClass: string; columns: string[]; rows: string[]; crossings: Crossing[] }
interface Frame { /* key, members, parent, depth */ grid?: GridPart }                    // members of a grid: its bars
interface Layout { nodes; edges; frames?: string[]; grids?: Record<string /* owner */, string[] /* bars, sorted */> }

// layout-editing
arrangeBars(layout, ctx: FrameContext, key): Layout                                      // the only place that sets a bar's box
crossingCentre(column: Box, row: Box): Point

// auto-layout
interface AutoLayoutOptions { /* … */ current?: Layout }                                 // grids keep their size

// session
convertToGrid(state, { owner, columns, rows }, options): SessionState
convertGridToShape(state, owner, options): SessionState
setGridClass(state, { owner, axis: "columns" | "rows", class }, options): SessionState   // the other direction's class: swap
moveBar(state, { owner, bar, by: -1 | 1 }, options): SessionState
type Selection = /* … */ | { kind: "crossing"; grid: string; column: string; row: string; link?: string /* edge key */ }
interface GridPanel {
  key: string; isGrid: boolean
  convert: { enabled: boolean; reason?: string }
  classes: { key: string; label: string; parts: number }[]                               // most parts first, then by name
  columns?: string; rows?: string                                                        // chosen, or preselected
  edit: { enabled: boolean; reason?: string }                                            // classes and order; names the defining level
  bars: { columns: PanelBar[]; rows: PanelBar[] }                                        // PanelBar: key, label, earlier, later
  hiddenLinks: string[]                                                                  // "consists of → LAB"
  crossings: { column: string; row: string; label: string }[]                            // "PS-A × LAB"
  notes: string[]                                                                        // parts that are no bars, and parts in both classes
}
gridPanel(state): GridPanel | undefined
```

Layout file v4, the level 1 entry of ACME B (levels 2 to 4 have no `columns` and `rows`; the numbers are examples):
```json
"grids": {
  "http://analytical.platform.acme.org#AcmeAnalyticalPlatform": {
    "bars": [
      "http://analytical.platform.acme.org#ACC",
      "http://analytical.platform.acme.org#DEV"
    ],
    "columns": {
      "class": "http://analytical.platform.acme.org#Environment"
    },
    "h": 340,
    "rows": {
      "class": "http://analytical.platform.acme.org#PlatformService"
    },
    "w": 620,
    "x": 200,
    "y": 120
  }
}
```

Design guide, new section (frame outline, label and colours of a grid come from `shapes.frame`). The values are a first proposal; the user checks the picture in T8 and T12:
```yaml
  grid:
    axis: { band: 22, text: { family: …, size: 11, weight: 600, color: "#5a6574" } }   # class names at the top and left edge
    gap: 16                                       # between two bars, and past the last crossing
    cell: { width: 110, height: 56 }              # preferred column width and row height of a new grid
    name: { paddingX: 12, paddingY: 10 }          # around a bar's name
    column: { fill: "#ddf1f6", fillOpacity: 1,    stroke: { color: "#0e7490", width: 1.5, dash: none }, cornerRadius: 4, text: { …, color: "#0e7490" } }
    row:    { fill: "#a5d8e4", fillOpacity: 0.75, stroke: { color: "#0e7490", width: 1.5, dash: none }, cornerRadius: 4, text: { …, color: "#0e7490" } }
    dot:    { radius: 7, fill: "#0e7490", stroke: { color: "#ffffff", width: 2, dash: none } }
```

**Panel texts.** "Convert to grid", "Columns", "Rows", "Move LAB earlier", "Move LAB later" (accessible names of the arrow buttons). Reasons: "A grid needs parts of two classes; W has parts of C only." · "W is a frame." · "W is a grid." · "A column of the grid W." · "Defined at level 2 (basic)." Notes: "c1 is not in the grid: it is in the frame F." · "x is a C and an R; it is drawn as a column."

**Conflict messages**, per level as today: "Level 3 (detailed): c1 left the frame F, because level 2 (basic) makes it a column of the grid W" · "… c1 is no longer a frame, because …" · "… W is no longer a grid, because level 2 (basic) makes it a frame".

**draw.io.** The grid is a container as a frame is. Its children follow it directly, before the connectors: the two class names (text cells without data), the columns, the rows, the dots. A bar is an `object` with the data of spec 0003 FR-13. A dot is an `object` with `kind="crossing"` and `iri` = the property IRIs of its links, sorted, without duplicates, separated by spaces.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none
  - new `reads` / `writes` / `mayDependOn` edges: none
  - dataset contract changes: none (the ACME B files are not a registered dataset)
  - base environment variables added or changed: none
- **App level** (`docs/architecture/components.json` and `architecture.md`):
- **Components added/changed:** none added. Changed responsibilities, each still one sentence, updated with the code in T13:
  - diagram-model: "… with the frames **and grids** the user chose"
  - ontology-reader: "… display hints (types of individuals, superclasses **and closed lists** of classes) …"
  - layout-editing: "… frame **and grid** resizes, **the arrangement of a grid's bars** …"
  - auto-layout: "… with nested frames **and grids as blocks** …"
  - document-codec, session, app-shell: "frame choices" → "frame **and grid** choices", "frame controls" → "frame **and grid** controls"
  - diagram-view, drawio-export: frames "**and grids**"
- **New dependencies between components:** none
- **ADRs:** [ontology-diagram-editor/ADR-1014](../../architecture/adr/1014-layout-file-format-v4-with-grids.md) (layout file v4, supersedes ADR-1012), [ontology-diagram-editor/ADR-1015](../../architecture/adr/1015-grids-as-frames-with-arranged-members.md) (grids in the frame tree, arranging, claims; extends ADR-1008 and ADR-1013)
- **App environment variables:** none
- **New languages:** none

## Verification map
Unit tests: `npm test -w apps/ontology-diagram-editor`; e2e: `npm run e2e -w apps/ontology-diagram-editor`. Paths are relative to `apps/ontology-diagram-editor/test/` unless they start with `tools/`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 (FR-1) | `e2e/grid.spec.ts` › "AC-1 convert to a grid"; `unit/session/grid-panel.test.ts` › "AC-1 preselection, ties and the owner's own class"; `unit/shell/grid-section.test.tsx` › "AC-1 one class: disabled with the reason" |
| AC-2 (FR-2) | `unit/session/grid-commands.test.ts` › "AC-2 swap", "AC-2 convert to a shape", in a crowded layout and with the grid inside a frame |
| AC-3 (FR-3) | `unit/layout/grids.test.ts` › "AC-3 geometry" for 1 – 9 bars per direction, both label positions and odd sizes; `unit/diagram-view/grid.test.tsx` › "AC-3 class names"; `e2e/grid.spec.ts` › "AC-3 screenshot" (Chromium on macOS, the user checks it once) |
| AC-4 (FR-4) | `unit/diagram-view/grid.test.tsx` › "AC-4 other guide values"; `unit/guide/schema.test.ts` › "AC-4 shapes.grid is required and checked"; `unit/guide/grid-look.test.ts` › "AC-4 tints differ, individual's colour"; `unit/guide/no-hard-coded-style.test.ts` |
| AC-5 (FR-5) | `unit/model/grids.test.ts` › "AC-5 crossings"; `unit/session/grid-panel.test.ts` › "AC-5 links of a dot"; `e2e/grid.spec.ts` › "AC-5 choose a link behind a dot", with the mouse and from the panel |
| AC-6 (FR-6) | `unit/model/grids.test.ts` › "AC-6 hidden and drawn arrows"; `unit/autolayout/reframe-grid.test.ts` › "AC-6 routes end at the bar and at the border", with both line shapes; `unit/session/grid-panel.test.ts` › "AC-6 hidden links in words" |
| AC-7 (FR-7) | `unit/model/grids.test.ts` › "AC-7 other parts and the classes stay outside" |
| AC-8 (FR-8) | `unit/session/grid-reload.test.ts` › "AC-8 part added", "AC-8 part removed", "AC-8 place in the closed list, last after a reorder"; `unit/codec/grid-merge.test.ts` › "AC-8 the same when the file opens" |
| AC-9 (FR-9) | `unit/reader/closed-lists.test.ts`; `unit/model/grids.test.ts` › "AC-9 start order"; `e2e/grid.spec.ts` › "AC-9 reorder with the keyboard, save, reopen, reordered source" |
| AC-10 (FR-10) | `e2e/grid.spec.ts` › "AC-10 drag, resize and click"; `unit/layout/grids.test.ts` › "AC-10 resize stops at the smallest size"; `unit/diagram-view/gesture-start.test.ts` › "AC-10 bar and dot"; `unit/autolayout/grid-layout.test.ts` › "AC-10 auto-layout keeps the size, no overlap" |
| AC-11 (FR-11) | `unit/session/grid-levels.test.ts` › "AC-11 inherited", "AC-11 part from level 3 on", "AC-11 moving at level 3", "AC-11 convert back"; `unit/session/grid-panel.test.ts` › "AC-11 names the defining level" |
| AC-12 (FR-12) | `unit/model/grid-choices.test.ts` › "AC-12" (every pair of grid, frame and member, at the same, a less and a more detailed level); `unit/session/grid-levels.test.ts` › "AC-12 grid in a frame", "AC-12 message", "AC-12 contradicting files"; `unit/session/frame-panel.test.ts` › "AC-12 reasons for bars and grids" |
| AC-13 (FR-13) | `unit/model/grids.test.ts` › "AC-13 in both classes"; `unit/session/grid-panel.test.ts` › "AC-13 note" |
| AC-14 (FR-14) | `unit/session/grid-history.test.ts` › "AC-14 one undo per command", "AC-14 conflict undone at both levels", "redo" |
| AC-15 (FR-15) | `unit/codec/layout-file.test.ts` › "v4 round trip", "v1 to v3 read as before", "unknown version 5"; `e2e/grid.spec.ts` › "AC-15 save and reopen", grids at two levels, bytes of the files and the `.ttl` compared |
| AC-16 (FR-16) | `unit/session/grid-reload.test.ts` › "AC-16 class removed", "AC-16 all rows removed" |
| AC-17 (FR-17) | `unit/drawio/grid.test.ts` › "AC-17 container, bars and dot", "AC-17 a bar alone"; `unit/session/copy.test.ts` › "AC-17 a grid takes its bars"; `unit/shell/copy.test.tsx` › "AC-17 message"; `e2e/drawio-cli.spec.ts` › "AC-17" |
| AC-18 (FR-18) | `tools/ontology/acme-b-grid.test.mjs` › "AC-18 grid of FR-18". Once, in T12: a scratch script compares arrows, dots, reports and the `.ttl` with the commit before |
| AC-19 | All existing tests in `unit/` and `e2e/`; changed expectations only for the format version and the guide fixtures. The two existing screenshots are not refreshed |
| Edge cases | Corrupt, unknown or deleted file: `unit/codec/grid-merge.test.ts`. Same shape as frame and grid: `unit/codec/layout-file.test.ts` and `unit/model/grid-choices.test.ts`. Part loses its link or one of several: `unit/session/grid-reload.test.ts`. Many parts, growing over a shape: `unit/layout/grids.test.ts`. Selected arrow becomes hidden: `unit/session/grid-commands.test.ts` |
| NFR speed | `unit/session/grid-commands.test.ts` › "convert at level 1 of acme-v5 with four levels within budget(200)"; `e2e/perf.spec.ts` stays green |
| NFR keyboard | The keyboard parts of AC-5 and AC-9 |
| NFR without colour | AC-3 (direction and class names) |
| NFR git diff | `unit/codec/layout-file.test.ts` › "one line per bar, sorted; order as chosen" |
| Quality gate | `npm run lint`, `npm run typecheck`, `npm test`, `pre-commit run --all-files`, `/arch-metrics` |

## Risks and mitigations
- **Code that means "frame" now also gets grids** → T2 goes through every use of `frames.frames`, `frameOf` and `Layout.frames` and lists in the commit which ones must tell the two apart. A grid in a frame, and a frame beside a grid, are in the fixtures of every layer.
- **A code path rebuilds a `Layout` and loses `grids`** (some build `{ nodes, edges }` by hand) → one property test runs every edit on a layout with a grid and checks that `grids` is kept and every bar is where `arrangeBars` puts it.
- **Bars depend on text widths, and fonts differ between browsers** → widths are rounded up to the grid step, a new grid is larger than the smallest one, and a route whose ends still fit is kept. "Opening reports nothing" of AC-18 is checked in Chromium and once in WebKit.
- **Arrows from a bar cross other bars** → allowed by the spec (they attach to the bar). They are drawn above the grid, so they stay readable.
- **The new grid covers shapes next to the owner** → allowed by the spec ("a grid grows over another shape"). For ACME B the shapes are moved apart in T12.
- **Guides written by others stop loading, because `shapes.grid` is required** → on purpose: every key is required (spec 0007), and the message names the missing key. Only the shipped guide and four fixtures exist in this repo.
- **Complexity limits** (CC ≤ 10) in settling, and `layout-file.ts`, `elk.ts` and `DiagramView.tsx` are already long → one small function per rule, and the new files above.

## Out of scope for this plan
- Everything in the spec's non-goals.
- Keeping the corner of a grid that is dropped because the ontology changed. Its owner is placed as a new shape, as for frames today.
- Shortening long names, or wrapping them in a bar.
