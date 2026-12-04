# Plan 0006 · Draw annotated part-whole links as containers

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-11-30

## Approach
Frames run through the existing pipeline. No component is added, and no new dependency between components.

1. **ontology-reader** reads `drawAs` and marks candidate edges: `frameLink: true` on assertion, property, some/only and type edges (FR-1 – FR-4). It also gives each individual node the labels of its types, which a frame needs for its second line. It decides no frames.
2. **diagram-model**: `visibleGraph(graph, level)` resolves the visible candidates into a **frame tree** (FR-5, FR-7). It drops the accepted links from `edges` and returns `frames` beside `nodes` and `edges`. Every consumer already calls it, so drawing, layout, selection, saving and copying see the same frames ([ADR-1008](../../architecture/adr/1008-frames-in-the-visible-graph-and-the-layout.md)).
3. **The owner's box is the frame.** The box stays in `Layout.nodes` under the owner's key. A new optional `Layout.frames` (sorted keys) marks which boxes are frames. Routes, snapping, rubberbands, the viewport and export keep working on one box map. The layout file gets format v2 with a separate `frames` object, and v1 still opens ([ADR-1007](../../architecture/adr/1007-layout-file-format-v2-with-frames.md)).
4. **layout-editing** gets a `frames.ts` module. A **frame context** holds the tree plus each frame's label width, which the caller measures. With it, `moveNodes` moves a frame's descendants along and grows the ancestors of a moved member. `growFrames` keeps members inside, and `resizeFrame` clamps to the minimum box. All three stay pure `Layout → Layout`.
5. **auto-layout** lays frames out as ELK compound nodes (`INCLUDE_CHILDREN`, root coordinates). `placeNew` puts a new member inside its frame and fits new frames around their members.
6. **diagram-view** draws frames behind edges and nodes. The border band and label take pointer events and the interior lets them through to the canvas (changed 2026-12-01 by ADR-1009, idea Q31: the whole frame takes pointer events). A selected frame shows 8 resize handles, a new `resize` gesture.
7. **drawio-export** writes frames as draw.io container cells, with members as children at relative positions.

### Decisions the spec left to the plan
| Item | Value |
|------|-------|
| Frame padding (member box to frame border, top/left/right) | `FRAME_PADDING = 16` px |
| Label band at the bottom (two lines: name 13 px semibold, type 11 px) | `FRAME_LABEL_BAND = 40` px below the members' padding; label inset 12 px from left, baselines at `h − 26` and `h − 10` |
| Minimum frame size | width ≥ label width + 24, members' box + padding + label band; an empty frame is `max(160, label width + 24) × 96` |
| Border hit band | 10 screen px centred on the border (`stroke-width = 10 / scale`, `pointer-events: stroke`), plus the label's own box |
| Resize handles | 8 squares of 8 screen px (corners and side midpoints), white fill, `#2563eb` border, matching resize cursors; no grid snapping while resizing |
| Frame style | rounded rectangle `rx = 8`, fill `#eff6ff`, border `#3b82f6` 1.5 px (selected: `#2563eb` 2.5 px as other shapes), name `#0f172a`, type line `#475569` |
| Second label line | an individual's named types other than `owl:NamedIndividual`/`owl:Thing`, by label, sorted, joined with ", " (`individual` if none); a class or an external node: `class` |
| Layout file version | 2 ([ADR-1007](../../architecture/adr/1007-layout-file-format-v2-with-frames.md)) |

### Rules made precise
- **Valid `drawAs` value**: object is a literal of datatype `xsd:string` (a plain literal; no language tag) whose lexical form is exactly `container` or `container-and-domain`. A property with both has `container-and-domain`.
- **Where it counts**: on an object property (both values), on a named class (`container` only), on a some/only restriction blank node (`container` only). Everything else is ignored. A restriction blank node may now also carry a `drawAs` triple (any value) and still be drawn as a some/only edge. Before, any extra predicate made it undrawn. If two restrictions give the same edge key, the edge is a candidate when any of them has `container`.
- **FR-5 runs on the links visible at the level** (both ends visible, edge level ≤ level), in owner-IRI then member-IRI order. It drops a link when the member already has a parent, when member = owner, or when the member is an ancestor of the owner.
- **An owner is a frame at a level** when it is visible and either (a) at least one of its visible links was accepted, or (b) it has candidate links whose own level is ≤ the level, and none of them has a visible member (the frame is drawn empty, FR-7). An owner whose visible links were all dropped is drawn as its usual shape.

## Alternatives considered
- **Resolve frames in the reader, once per graph**: rejected. Frames depend on the level (FR-7), and FR-5 over hidden links would give memberships that the level doesn't show.
- **Keep frame boxes in a separate `Layout.frames: Record<key, Box>`**: rejected. Every box lookup (routes, moves, snapping, hit tests, viewport, export) would need to look in two maps. A key list marks frames without that (ADR-1007).
- **No kind marker in the layout at all; the graph tells which boxes are frames**: rejected. When `drawAs` changes, or a v1 file opens, a node-sized box would be read as a frame (or the other way round) instead of being placed as new.
- **Bottom-up auto-layout** (each frame's content first, then the frame as one node), or **flat layout and wrap frames afterwards**: rejected. The first ignores edges that cross frames and needs much more code; the second makes frames overlap (fails AC-8).
- **A separate frame element beside the owner's node**: rejected by idea Q8 (the frame replaces the node).
- **Geometric hit-testing of the border band in JS**: rejected; SVG `pointer-events="stroke"` gives the same result with no new code.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `data/ontology-acme-analytical-platform/acme-analytical-platform-v5.owl.ttl` | new (git-ignored, ADR-1020) | v4 + `:drawAs` declaration + two annotations (FR-14) |
| `apps/ontology-diagram-editor/test/fixtures/acme-v5.owl.ttl` | new | Frozen copy of v5 (as of 2026-11-30) for unit and e2e tests (precedent: `acme-v3.owl.ttl`); not kept in sync with v5 (idea Q30) |
| `tools/ontology/acme-v5.test.mjs` | new | AC-14: v5 parses and holds the FR-14 `:drawAs` declaration and annotations; skips when the data is absent |
| `src/model/graph.ts` | changed | `DiagramEdge.frameLink?: true`; `DiagramNode.types?: string[]` |
| `src/model/frames.ts` | new | `FrameTree`, `Frame`, `frameTree(...)` (FR-5, FR-7), `descendantsOf`, `ancestorsOf`, `frameOf` |
| `src/model/levels.ts` | changed | `visibleGraph` returns `frames` and drops accepted frame links from `edges` |
| `src/model/layout.ts` | changed | `Layout.frames?: string[]` (sorted keys of frame boxes) |
| `src/reader/draw-as.ts` | new | Reads `drawAs` values; marks candidate edges (FR-1, FR-2, FR-4) |
| `src/reader/restrictions.ts` | changed | Allows `drawAs` on some/only restrictions; marks them (FR-3) |
| `src/reader/individuals.ts`, `read.ts` | changed | Individual type labels; calls `markFrameLinks` after all edges exist |
| `src/codec/layout-file.ts` | changed | Format v2 (`frames` object), reads v1 and v2 |
| `src/codec/levels.ts`, `merge.ts` | changed | Kind-aware keep/drop; derive and baseline with frames; frame-aware `placeNew` |
| `src/layout/frames.ts` | new | `FrameContext`, `frameContext`, `minFrameBox`, `growFrames`, `resizeFrame`, `withDescendants`, `refitRoutes`; constants `FRAME_PADDING`, `FRAME_LABEL_BAND`, `FRAME_EMPTY` |
| `src/layout/move-nodes.ts`, `move-segment.ts`, `label.ts` | changed | `moveNodes(..., frames?)`; every edit keeps `Layout.frames` |
| `src/autolayout/elk.ts` | changed | Compound ELK graph; absolute boxes; `Layout.frames` |
| `src/autolayout/place-new.ts` | changed | New members inside their kept frame; new frames fitted; `growFrames` |
| `src/session/copy.ts` | changed | `CopyPart.frames` |
| `src/ui/diagram/shapes.tsx`, `style.ts` | changed | `FrameShape` (box, hit band, label), frame CSS |
| `src/ui/diagram/DiagramView.tsx` | changed | Draw order frames → edges → nodes; resize handles; builds the frame context with `canvasMeasurer` |
| `src/ui/diagram/gesture-start.ts`, `gestures.ts`, `keys.ts` | changed | `resize` press/gesture; moves and nudges pass the frame context; snapping ignores a moved frame's own descendants |
| `src/drawio/convert.ts`, `styles.ts` | changed | Container cells, relative child geometry, `FRAME_STYLE` |
| Tests (see Verification map) | new/changed | — |
| `docs/architecture/components.json`, `architecture.md`, `adr/` | changed | Responsibilities, flows, ADR-1007/1008 |

## Data and interfaces
```ts
// diagram-model
interface DiagramEdge { /* … */ frameLink?: true }            // candidate membership link (reader)
interface DiagramNode { /* … */ types?: string[] }             // individuals: type labels, sorted
interface Frame { key: string; members: string[]; parent?: string; depth: number }
interface FrameTree { frames: Frame[] /* outer first: depth, then key */; parent: ReadonlyMap<string, string> }
interface VisibleGraph { nodes: DiagramNode[]; edges: DiagramEdge[]; frames: FrameTree }
interface Layout { nodes: Record<string, Box>; edges: Record<string, EdgeRoute>; frames?: string[] }

// layout-editing
interface FrameContext { tree: FrameTree; labelWidth: (key: string) => number }
frameContext(graph: VisibleGraph, measure: (text: string) => number): FrameContext
minFrameBox(layout, ctx, key): Box
growFrames(layout, ctx, keys?): Layout            // deepest first; never shrinks; re-routes what no longer fits
moveNodes(layout, keys, dx, dy, ctx?): Layout     // with ctx: + descendants, then growFrames(ancestors)
resizeFrame(layout, ctx, { key, handle: "n"|"ne"|"e"|"se"|"s"|"sw"|"w"|"nw", dx, dy }): Layout   // one object: max-params ≤ 5 (implement T5)

// diagram-view
type PressTarget = … | { kind: "resize"; key: string; handle: Handle }
type Gesture     = … | { kind: "resize"; key: string; handle: Handle; click: SelectionAction }
```
Layout file v2: see [ADR-1007](../../architecture/adr/1007-layout-file-format-v2-with-frames.md).

ELK options added for compound graphs: root `elk.hierarchyHandling: INCLUDE_CHILDREN`, `elk.json.shapeCoords: ROOT`, `elk.json.edgeCoords: ROOT`. Each frame gets `elk.padding: [top=16,left=16,bottom=56,right=16]`, `elk.nodeSize.constraints: MINIMUM_SIZE` and `elk.nodeSize.minimum: (w, h)`. Edges are all declared at the root. Both options exist in the pinned elkjs 0.12.2.

Draw.io frame style (`FRAME_STYLE`): `rounded=1;absoluteArcSize=1;arcSize=16;container=1;collapsible=0;recursiveResize=0;html=0;whiteSpace=wrap;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=1.5;align=left;verticalAlign=bottom;spacingLeft=12;spacingBottom=6;fontSize=13;fontColor=#0f172a;`. Label `name\ntype`. Cell order: frames outer first, then connectors, then plain vertices. A parent always precedes its children.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none
  - new `reads` / `writes` / `mayDependOn` edges: none (`data/ontology-acme-analytical-platform/` is not a registered dataset, spec 0005 non-goals)
  - dataset contract changes: none
  - base environment variables added or changed: none
- **App level** (`apps/ontology-diagram-editor/docs/architecture/components.json` and `architecture.md`):
- **Components added/changed:** no new components. Responsibilities are widened, each still one sentence:
  - diagram-model: "… the layout, and the visible part of a graph at a level **with its frames**"
  - ontology-reader: "… with each element's level **and display hints**"
  - layout-editing: "Applies orthogonality-preserving edits to a layout: node, group, **frame**, segment and label moves, **frame resizes**, and simple orthogonal routes"
  - auto-layout: "… for a whole graph **with nested frames** …"
  - document-codec: unchanged wording (format v2 per ADR-1007)
  - diagram-view: "… click and rubberband selection, group moves …, **frame resizing** …"
  - drawio-export: "… into draw.io graph-model XML, **frames as containers**"
- **New dependencies between components:** none. All new calls follow existing edges: diagram-view → layout-editing (frame context, `resizeFrame`), auto-layout → layout-editing (`growFrames`), document-codec → auto-layout, drawio-export → diagram-model (`FrameTree`).
- **Architecture docs:** the components table and `components.json` responsibilities as above; the "Drag a selection" flow gets frame moves, member growth and the resize gesture; "Reflects" gets plan 0006; a short "Frames" paragraph under Key runtime flows covers drawAs → candidates → `visibleGraph` → tree.
- **ADRs:** [ontology-diagram-editor/ADR-1007](../../architecture/adr/1007-layout-file-format-v2-with-frames.md) (layout file v2; supersedes ADR-1004), [ontology-diagram-editor/ADR-1008](../../architecture/adr/1008-frames-in-the-visible-graph-and-the-layout.md) (frames in `visibleGraph`, owner box as frame, ELK compound nodes). Both accepted with this plan (Q27).
- **App environment variables:** none
- **New languages:** none
- **App `CLAUDE.md`:** the rule "writes only `…L1.json` … `L4.json` (ADR-1004)" cites ADR-1007 too; commands are unchanged.

## Verification map
Unit tests: `npm test -w apps/ontology-diagram-editor`; e2e: `npm run e2e -w apps/ontology-diagram-editor`. Paths are relative to `apps/ontology-diagram-editor/` unless they start with `tools/`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 (FR-1) | `test/unit/model/frames.test.ts` › "property facts": `container` and `container-and-domain` give frame `:a` ⊃ `:b, :c` and no `assertion :a :p …` edges; `"Container"`, `"frame"`, `"container"@en` give edges and no frame |
| AC-2 (FR-2) | `test/unit/model/frames.test.ts` › "domain and range": frame `:A` ⊃ `:B` with `container-and-domain`; property edge kept with `container` |
| AC-3 (FR-3) | `test/unit/model/frames.test.ts` › "restrictions": some and only with `drawAs` frame; second restriction stays an edge; hasValue with `drawAs` stays a value edge; property `drawAs` alone frames no restriction edge. Plus `test/unit/reader/restrictions.test.ts` › "a restriction with drawAs is still drawn" |
| AC-4 (FR-4) | `test/unit/model/frames.test.ts` › "class instances": frame `:C` ⊃ `:x`, no type edge; `drawAs` on an individual or a datatype property makes no frame |
| AC-5 (FR-5) | `test/unit/model/frames.test.ts` › "one parent, no cycles": the three cases of AC-5 (shared member, 2-cycle, nesting with depths) |
| AC-6 (FR-6) | `test/e2e/frames.spec.ts` › "v5 level 2 draws two frames": `g.frame[data-key=…Productionization]` and `…Environment` with name and type text in the bottom-left quarter; step and environment node boxes inside their frame; no `g.edge` with an `assertion … hasStep` key and no `type … Environment` edge; `fromEnvironment`/`toEnvironment` route end points on the environment boxes; `toHaveScreenshot("frames-level2.png")` against a committed Chromium baseline (macOS; skipped elsewhere). Plus `test/unit/diagram-view/frames.test.tsx` › "renders frames behind edges and nodes" |
| AC-7 (FR-7) | `test/unit/model/frames.test.ts` › "levels": owner at its usual shape at level 2 and a frame at level 3; empty frame when every member is at level 3. View, codec and copy tests take their graph from `visibleGraph` (grep check in review: no other module reads `frameLink`) |
| AC-8 (FR-8) | `test/unit/autolayout/frames-layout.test.ts` › "v5 level 2": every member box inside its frame with ≥ `FRAME_PADDING`, nested frames inside parents, no overlap between frames of equal depth; › "new hasStep fact": after adding `:Productionization :hasStep :X` and merging, `:X` lies inside the frame and every other node box is unchanged |
| AC-9 (FR-9) | `test/unit/layout/frames.test.ts` › "moving a frame moves its descendants only", › "moving a member past the right border grows frame and parent, left/top fixed"; undo: `test/unit/session/frames.test.ts` › "undo restores the layout before a frame move". Arrow keys: `test/unit/diagram-view/keys.test.tsx` › "nudging a frame moves its members" |
| AC-10 (FR-10) | `test/e2e/frames.spec.ts` › "resize handle": outward grows, inward stops at members + padding, Cmd/Ctrl+Z restores. Plus `test/unit/layout/frames.test.ts` › "resizeFrame clamps to the minimum box" for every handle |
| AC-11 (FR-11) | `test/e2e/frames.spec.ts` › "AC-11: frame selection": border-band click selects and highlights source lines; interior click selects the frame; member click selects the member; Alt+drag from the interior selects touched members and moves nothing; rubberband around the frame selects it; drag from the interior moves frame and members. Plus `test/unit/diagram-view/gestures.test.tsx` › "frame gestures" and `frames.test.tsx` › "the whole frame takes pointer events". Plus `test/unit/diagram-view/gesture-start.test.ts` rows for `resize` |
| AC-12 (FR-12) | `test/unit/codec/layout-file.test.ts` › "v2 round trip with frames", › "v1 file reads with no frames", › "unknown version 3 is reported"; `test/unit/codec/levels.test.ts` › "v1 file: frames placed as new, plain shapes kept, level not unsaved without frames"; `test/unit/codec/merge.test.ts` › "drawAs added on reload: owner placed as frame, reported 1 new 1 removed" |
| AC-13 (FR-13) | `test/unit/drawio/frames.test.ts` › "v5 level 2": `:Productionization` and `:Environment` cells have `container=1`, member cells have `parent` = that cell and geometry relative to it; › "copy of :LAB_to_DEV alone": parent `1`. `test/e2e/drawio-cli.spec.ts` › "renders a copy with frames" (skipped without draw.io) |
| AC-14 (FR-14) | `node --test tools/ontology/acme-v5.test.mjs` (part of `npm run test:tools`, skipped when the data is absent): v5 parses and holds the FR-14 `:drawAs` declaration (type, English label and definition, range) and both `drawAs "container"` annotations (loosened 2026-12-01, idea Q30) |
| NFR speed | `test/e2e/perf.spec.ts` stays green; a new case opens v5 at level 2 within the same budget as v4 |
| NFR display hint only | `test/unit/reader/details.test.ts` › "drawAs appears as an annotation; details otherwise unchanged" |
| Quality gate | `npm run lint`, `npm run typecheck`, `npm test`, `/arch-metrics` (no cycles, CC ≤ 10 per function) |

## Risks and mitigations
- **ELK hierarchical layout routes crossing frames badly or failing the route check** → every route is still validated, with `routeBetween` as the fallback. AC-8 checks only boxes. If ELK throws on a compound graph, auto-layout falls back to a flat layout followed by `growFrames` (unit test with a throwing fake ELK).
- **An edit drops `Layout.frames`** (edits build `{ nodes, edges }`) → every edit returns `{ ...layout, nodes, edges }`. The route-invariant property test (`test/unit/model/route-invariant.test.ts`) is extended to assert that `frames` survives every edit.
- **Label width differs between the session's measure and the view's** → both use `canvasMeasurer(NODE_FONT)`. Minimum sizes only clamp resizes and growth, so a few pixels of difference is harmless.
- **The screenshot test is platform- and font-dependent** → the baseline is for Chromium on macOS, the test is skipped on other platforms with a reason, and `maxDiffPixelRatio: 0.01`.
- **A member moved far away makes its frame grow huge** → intended (FR-9: frames never shrink by themselves). The user resizes the frame, down to its minimum.
- **Two restrictions with the same edge key, only one with `drawAs`** → defined: the edge is a candidate if any has `container` (unit test).
- **Complexity limits** (CC warn > 10) in `visibleGraph`, `placeNew` and `gestures` → frame logic lives in small functions in `model/frames.ts` and `layout/frames.ts`. `visibleGraph` only calls `frameTree`.

## Out of scope for this plan
- A dark theme (spec Q26).
- Grid snapping and alignment guides while resizing a frame. The spec asks for them on moves only (FR-9).
- Collapsing frames, changing membership by dragging, `drawAs` on hasValue restrictions, subclass links, inheritance (spec non-goals).
- Changes to v1–v4 of the ACME ontology or to the spec 0005 check.
