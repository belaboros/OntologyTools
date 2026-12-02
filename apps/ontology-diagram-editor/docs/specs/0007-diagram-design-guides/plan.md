# Plan 0007 · Design guides for diagrams: shapes and lines

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-01

## Approach
Every visual value moves into one YAML file, `design-guides/variant-b.yaml`. The server reads and checks it once at start-up, and the browser gets it with the session. Each component that draws or lays out takes the guide, or the part of it that it needs, as a parameter. No module keeps the guide in a global.

1. **New component `design-guide`** (`src/guide/`). It defines the guide's types (`DesignGuide`) and the schema, and it turns YAML text into a checked guide or into errors that name the key and the reason. The schema is written with `zod`, and the TypeScript types are inferred from it, so there is one source for both. YAML is parsed with `yaml`. The component has two public entry points: `index.ts` (types and pure helpers, safe to bundle for the browser) and `load.ts` (Node only: reads the file, parses and checks it). The browser never loads `yaml` or `zod` ([ADR-0010](../../architecture/adr/0010-design-guides-as-checked-yaml-loaded-by-the-server.md)).
2. **Start-up** (FR-8). `server/main.ts` calls `loadGuide(path)` before the server starts. The path is `DIAGRAM_EDITOR_GUIDE_FILE` if set, else the shipped `design-guides/variant-b.yaml` (idea Q13). A missing file, a YAML error or a schema error prints `ontology-diagram-editor: <file>: <key>: <reason>` (one line per error) and exits with code 78 (`EX_CONFIG`). `GET /api/session` returns the guide as JSON (`SessionInfo.guide`). app-shell waits for it before it opens a file.
3. **Line shape in the route invariant** ([ADR-0011](../../architecture/adr/0011-line-shape-in-the-route-invariant.md)). `isValidRoute(points, source, target, shape)` takes the line shape. With `orthogonal` the invariant is today's. With `straight`, segments may be diagonal; the other rules stay (integer points, ≥ 2 points, no zero-length segment, ends on the box borders). layout-editing gets one place that fits a route to its boxes:
   - `straightRoute(a, b, lane, rules)`: the segment on the line between the two box centres, moved sideways by the lane offset for parallel edges, clipped to both borders. One end coordinate is set exactly on the side it crosses and the other is rounded, so the end is on the border and within 1 px of the centre line (AC-7). Boxes that overlap, and self-loops, use `loopRoute` (edge case).
   - `refitEnds(points, source, target, rules)`: keeps the interior points (the bend points) and recomputes only the two ends. With `straight`, each end is the border point on the line from the box centre to the nearest interior point; interior points inside an end box are dropped. With `orthogonal`, each end slides along its end segment to the new border. If the result is not a clean route, the edge is re-routed as today.
   - Every edit that today calls `isCleanRoute` and then `routeBetween` (`moveNodes`, `refitRoutes`/`growFrames`, `resizeFrame`, `placeNew`, ELK conversion) calls `fitRoute(route, source, target, lane, rules)` instead. That one function picks between keep, `refitEnds` and a new route. This keeps saved bend points (FR-10, AC-11) in both shapes.
   - `moveSegment` works only with `orthogonal`. With `straight` a press on a line selects it, and a drag does not change the route (idea Q12).
   - `labelAnchor` measures Euclidean length. For orthogonal routes the result is the same as today.
4. **auto-layout**: `nodeSize(node, guide, measure)` measures each text line in its own font and returns `max(minWidth, widest line + 2 × padding.x) × height` (FR-4). The ELK spacing options come from `guide.spacing` (FR-7). With `straight`, the ELK node positions are kept and every edge gets `straightRoute`; its label gets the default offset (label placement rules are the follow-up spec). With `orthogonal`, nothing changes.
5. **diagram-view** draws from the guide. Each node, frame and edge gets its fill, stroke, width, dash, radius and fonts as SVG presentation attributes computed from the guide. The `<style>` block keeps only rules without visual values (`pointer-events`, `text-anchor`, `paint-order`). There is one arrowhead marker for each pair of arrowhead shape and colour, so the arrowhead takes its edge's source colour (FR-3). The canvas chrome (grid, selection, handles, rubberband, alignment guides) is in a new `canvas` group of the guide (see "Spec change" below). `canvasMeasurer` takes a font, so widths are measured in the font that is drawn, fallbacks included (edge case).
6. **drawio-export** builds its style strings from the guide. The mapping to draw.io keys is in [Data and interfaces](#drawio-mapping) and is checked by a test.
7. **diagram-model** gives each class node the labels of its named superclasses (`superclasses?: string[]`, filled by ontology-reader as `types` is for individuals), and has a new `nodeLines(node)` that returns the one or two text lines of FR-4. The frame label keeps `frameTypeLine`.

### Spec change, to be approved with this plan
AC-2 forbids hex colours in `src/ui/diagram`. The canvas has six colours that are not shapes or lines: the minor and major grid lines, the selection outline and handles, the rubberband and the alignment guides. They go into a fourth group, `canvas`, next to `shapes`, `lines` and `spacing`. FR-11 (selection highlight) becomes `canvas.selection`. On approval, the spec's NFR "Readability" line becomes "grouped into `shapes`, `lines`, `spacing` and `canvas`".

### Decisions the spec left to the plan
| Item | Value |
|------|-------|
| Guide location | `apps/ontology-diagram-editor/design-guides/<name>.yaml`; `variant-b.yaml` is the default |
| Override | `DIAGRAM_EDITOR_GUIDE_FILE` (optional, app `.env.example`), for developers and tests; not a picker (idea Q13) |
| Format version | `version: 1` at the top. A later breaking change bumps it |
| Required keys | Every key is required, and unknown keys are errors (FR-8). "No dash" is written `dash: none` |
| Colour format | `#rgb` or `#rrggbb` |
| Exit code for a bad guide | 78 (`EX_CONFIG`); a bad command line stays 64 |
| Palette (idea Q14) | individuals teal `#0e7490` on `#ddf1f6`; classes grey `#8a94a3` on `#eef0f3`; frames in their owner's colours (2026-12-02, idea Q18): class frames `#8a94a3` (1.6 px) on `#f6f7f9`, individual frames `#0e7490` (1.6 px) on `#f2fafc`; external terms `#8a94a3` dashed `5 4` on `#ffffff` |
| Text | line 1: `"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace`, 13 px, weight 600, `#1b2330`; line 2: `"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`, 11 px, weight 400, `#5a6574`; frame name in the frame line colour (as Variant B) |
| Box | min width 150, height 50, padding x 12; class corner radius 2; individual `pill`; external radius 4 |
| Frame | radius 6, padding 16, label `bottom-left` (also `top-left` allowed), label inset 14, label band 40, label margin 24, empty size 160 × 96 |
| Lines | width 1.6; label font mono 11.5 px, halo 4 px in `#ffffff`; arrowhead size 9; `subclass` `hollow-triangle`, `type` dash `4 3`, the other five kinds `triangle`, `dash: none` |
| Spacing | node–node 40, between layers 60, edge–node 20, edge–edge 12, lane step 12, loop gap 24, grid 10 (today's values; layout rules are the follow-up spec) |
| Two-line text in draw.io | `html=1`; the value is two `<span>`s with the line fonts, joined by `<br>`, every label HTML-escaped |

## Alternatives considered
- **Load the guide in the browser bundle at build time (Vite YAML import)**: rejected. The check would happen in the build, not at start-up (FR-8, AC-9), and a later guide picker would need a rebuild.
- **A global "current guide" module that every component reads**: rejected. It hides a dependency in every pure `Layout → Layout` function, and tests could not use two guides side by side (AC-6, AC-8).
- **Hand-written validator without `zod`**: about 150 lines of checks, plus TypeScript types that must be kept in step with them by hand. `zod` infers the types from the schema and reports the path of each error, which is the message FR-8 asks for (ADR-0010).
- **JSON Schema with `ajv`**: also gives editor completion through a `$schema` comment, but the types would have to be generated or duplicated, and `ajv` is larger. Can be added later with `z.toJSONSchema` if editor completion is wanted.
- **Keep the routes orthogonal in the layout and straighten them only when drawing**: rejected. The bends that ELK makes cannot be told apart from bends a user placed, so every straight edge would still bend. draw.io export, hit-testing and labels would also need a second geometry.
- **A separate `straight` layout model** (only bend points stored, ends always computed): rejected. It changes the layout file format, which FR-10 forbids.
- **CSS classes per kind in `<style>`, built from the guide**: rejected. jsdom does not apply `<style>` rules, so the component tests (AC-3 … AC-6) could not read the drawn colours. Presentation attributes also keep exported SVGs self-contained (spec 0001 FR-24).
- **`context-stroke` markers** (one marker that takes the line colour): rejected. Not supported in all target browsers; one marker per shape and colour pair is at most 4 × 4 markers.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `package.json` (app) | changed | dependencies `yaml` 2.9.1, `zod` 4.6.7 (exact versions, ADR-0010) |
| `design-guides/variant-b.yaml` | new | The Variant B guide, with comments, grouped into `shapes`, `lines`, `spacing`, `canvas` |
| `src/guide/schema.ts` | new | `zod` schema of a guide; `DesignGuide` and the part types are inferred from it |
| `src/guide/load.ts` | new | Node entry: `parseGuide(text, file)` and `loadGuide(path)` → `{ ok: true, guide }` or `{ ok: false, errors: { file, key, reason }[] }` |
| `src/guide/index.ts` | new | Browser-safe entry: the types, `fontCss(font)`, `strokeOf(guide, kind)`, `edgeLook(guide, edgeKind, sourceKind)` |
| `src/model/graph.ts`, `src/model/frames.ts` | changed | `DiagramNode.superclasses?`; `nodeLines(node)` (FR-4) |
| `src/model/layout.ts` | changed | `LineShape`; `isValidRoute(…, shape)`; `isStraight(points)` helper |
| `src/reader/classes.ts` | changed | Fills `superclasses` with the sorted labels of a class's named superclasses |
| `src/layout/rules.ts` | new | `LayoutRules` (line shape, lane step, loop gap, frame values) and `layoutRules(guide)` |
| `src/layout/route.ts` | changed | `straightRoute`, `refitEnds`, `fitRoute`; `routeBetween` and `loopRoute` take `rules` (lane step, loop gap) |
| `src/layout/geometry.ts`, `label.ts` | changed | `isCleanRoute(…, shape)`; Euclidean `routeLength` |
| `src/layout/move-nodes.ts`, `move-node.ts`, `move-segment.ts`, `frames.ts` | changed | Take `rules`; use `fitRoute`; `moveSegment` is a no-op with `straight`; frame values from `FrameContext.rules` instead of constants |
| `src/autolayout/elk.ts`, `place-new.ts`, `place-frames.ts` | changed | `nodeSize(node, guide, measure)`, ELK options from `guide.spacing`, straight routes, `fitRoute` for kept routes |
| `src/codec/merge.ts`, `levels.ts`, `load.ts` | changed | Pass the guide through; resized boxes keep their routes' bend points (FR-10) |
| `src/session/*` | changed | Holds the guide; passes it to codec, layout edits and auto-layout |
| `src/ui/diagram/style.ts` | changed | `nodeAttrs`, `frameAttrs`, `edgeAttrs`, `textAttrs`, `markerId` from the guide; the static `<style>` without visual values |
| `src/ui/diagram/shapes.tsx`, `DiagramView.tsx`, `snap.ts`, `keys.ts`, `browser.ts`, `types.ts` | changed | Draw from the guide; markers per shape and colour; grid size and canvas colours from the guide; `canvasMeasurer(font)` |
| `src/ui/diagram/gesture-start.ts` | changed | With `straight`, a press on a line selects it and starts no segment drag |
| `src/drawio/styles.ts`, `convert.ts` | changed | Style strings and two-line values built from the guide |
| `src/api/index.ts` | changed | `SessionInfo.guide: DesignGuide` |
| `src/server/main.ts`, `http.ts`, `routes.ts`, `cli.ts` | changed | Load and check the guide before listening; `ServerOptions.guide`; serve it in `/api/session`; read `DIAGRAM_EDITOR_GUIDE_FILE` |
| `src/ui/shell/App.tsx`, `main.tsx`, `use-editor.ts` | changed | Wait for the session's guide; pass it and a guide-aware measurer down |
| `.env.example` (app) | changed | `DIAGRAM_EDITOR_GUIDE_FILE` (optional) |
| `test/fixtures/guides/*.yaml` | new | `orthogonal.yaml` (variant-b with `lineShape: orthogonal`), `missing-key.yaml`, `bad-colour.yaml`, `wide.yaml` (other arrowhead size, line width, spacing) |
| `test/support/guide.ts` | new | `VARIANT_B`, `ORTHOGONAL`, `withGuide(overrides)` and a font-aware test measurer |

## Data and interfaces

### Guide file (excerpt; every key shown is required)
```yaml
# Variant B: pill individuals, square classes, straight lines in the source shape's colour.
version: 1
name: variant-b
shapes:
  class:
    outline: { kind: rect, cornerRadius: 2 }   # rect | pill
    fill: "#eef0f3"
    stroke: { color: "#8a94a3", width: 1.5, dash: none }
    size: { minWidth: 150, height: 50, paddingX: 12 }
    text:
      - { family: '"IBM Plex Mono", ui-monospace, Menlo, monospace', size: 13, weight: 600, color: "#1b2330" }
      - { family: '"IBM Plex Sans", system-ui, sans-serif', size: 11, weight: 400, color: "#5a6574" }
  individual: { outline: { kind: pill }, fill: "#ddf1f6", stroke: { color: "#0e7490", … }, … }
  external:   { …, stroke: { color: "#8a94a3", width: 1.5, dash: "5 4" }, text: [ { … } ] }   # one line
  frame:
    outline: { kind: rect, cornerRadius: 6 }
    padding: 16
    label: { position: bottom-left, inset: 14, band: 40, margin: 24 }
    emptySize: { width: 160, height: 96 }
    text: [ { family, size, weight }, { family, size, weight } ]   # no colour: it comes from the owner's kind
    # Colours by the owner's kind (FR-3, idea Q18, 2026-12-02)
    class:      { fill: "#f6f7f9", stroke: { color: "#8a94a3", width: 1.6, dash: none }, textColors: ["#5a6574", "#5a6574"] }
    individual: { fill: "#f2fafc", stroke: { color: "#0e7490", width: 1.6, dash: none }, textColors: ["#0e7490", "#5a6574"] }
    external:   { fill: "#ffffff", stroke: { color: "#8a94a3", width: 1.6, dash: "5 4" }, textColors: ["#1b2330", "#5a6574"] }
lines:
  lineShape: straight            # straight | orthogonal
  width: 1.6
  label: { family: …, size: 11.5, weight: 400, halo: { color: "#ffffff", width: 4 } }
  kinds:                         # all seven edge kinds
    subclass:  { arrowhead: hollow-triangle, arrowSize: 9, dash: none }
    type:      { arrowhead: triangle, arrowSize: 9, dash: "4 3" }
    property:  { arrowhead: triangle, arrowSize: 9, dash: none }
    # some, only, assertion, value: as property
spacing: { nodeNode: 40, betweenLayers: 60, edgeNode: 20, edgeEdge: 12, laneStep: 12, loopGap: 24, grid: 10 }
canvas:
  grid: { minor: "#ececec", major: "#dcdcdc" }
  selection: { color: "#2563eb", width: 2.5, handleFill: "#ffffff" }
  rubberband: "#3399ff"
  alignmentGuide: "#0d6efd"
```
The text line count is fixed per kind by the schema: two for class, individual and frame, one for external. An edge's line colour, arrowhead colour and label colour are the `stroke.color` of its source shape's kind (FR-3); the guide has no edge colours. A frame's look is `frameLook(guide, ownerKind)` (design-guide): the shared outline and fonts with the owner kind's colours; an edge from a frame uses the shape kind `<kind>-frame` (2026-12-02, idea Q18).

### Errors (FR-8, AC-9)
`loadGuide` returns every problem it finds, each as `{ file, key, reason }`:
- missing file: key `(file)`, reason `not found`;
- YAML syntax error: key `(yaml)`, reason `<yaml message> at line L, column C`;
- schema error: key = the dotted path (`shapes.class.fill`, `lines.kinds.type.dash`), reason from the schema (`missing`, `unknown key "fil"`, `"teal" is not a colour (#rgb or #rrggbb)`, `must be > 0`).

### Function signatures that change
| Function | Before | After |
|----------|--------|-------|
| `isValidRoute` | `(points, source, target)` | `(points, source, target, shape: LineShape)` |
| `isCleanRoute` | `(points, source, target)` | `(points, source, target, shape)` |
| `routeBetween`, `loopRoute` | `(a, b, lane)` | `(a, b, lane, rules)`; `routeBetween` with `straight` returns `straightRoute` |
| `moveNode`, `moveNodes`, `moveSegment` | `(layout, …)` | `(layout, …, rules)` |
| `frameContext` | `(graph, measure)` | `(graph, measure, rules)`; `FrameContext.rules` replaces the `FRAME_*` constants |
| `nodeSize` | `(label, measure)` | `(node, guide, measure)` |
| `TextMeasurer` | `(text) => number` | `(text, font: FontSpec) => number` |
| `autoLayout`, `placeNew`, `mergeLayout`, `levelLayout` | `options: { measure, elk? }` | `options: { guide, measure, elk? }` |
| `toDrawioXml` | `(part)` | `(part, guide)` |

### draw.io mapping {#drawio-mapping}
| Guide value | draw.io style key |
|-------------|-------------------|
| `outline.kind: rect`, `cornerRadius: r` | `rounded=1;absoluteArcSize=1;arcSize=<2r>` (`rounded=0` for r = 0) |
| `outline.kind: pill` | `rounded=1;absoluteArcSize=1;arcSize=<height>` |
| `fill`, `stroke.color`, `stroke.width` | `fillColor`, `strokeColor`, `strokeWidth` |
| `stroke.dash` / `lines.kinds.*.dash` | `dashed=1;dashPattern=<dash>;fixDash=1` (none: `dashed=0`) |
| two text lines | `html=1`, value `<span style="font-family:…;font-size:…px;font-weight:…;color:…">line 1</span><br><span …>line 2</span>`; a one-line node keeps `html=0` with `fontFamily`, `fontSize`, `fontColor`, `fontStyle` (bold = 1) |
| `arrowhead` | `triangle` → `endArrow=block;endFill=1`; `hollow-triangle` → `endArrow=block;endFill=0`; `open` → `endArrow=open;endFill=0`; `none` → `endArrow=none` |
| `arrowSize`, `lines.width` | `endSize`, `strokeWidth` |
| `lineShape: straight` / `orthogonal` | `edgeStyle=none;` with the bend points as waypoints / `edgeStyle=orthogonalEdgeStyle;` (as today) |
| edge label font and colour | `fontFamily`, `fontSize`, `fontColor` = source stroke colour |
| label halo | `labelBackgroundColor=<halo color>` (draw.io has no halo width; closest equivalent) |
| frame label `bottom-left` / `top-left` | `align=left;verticalAlign=bottom` / `verticalAlign=top`, `spacingLeft=<inset>` |

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none
  - new `reads` / `writes` / `mayDependOn` edges: none (the guide files ship inside the app; `yaml` and `zod` are npm packages of this app, not libraries)
  - dataset contract changes: none
  - base environment variables added or changed: none
- **App level** (`apps/ontology-diagram-editor/docs/architecture/components.json` and `architecture.md`):
- **Components added/changed:**
  - added **design-guide** (`src/guide/**`, public `src/guide/index.ts` and `src/guide/load.ts`): "Defines the design guide's types and turns guide YAML text into a checked guide, or into errors that name the file, the key and the reason."
  - changed responsibilities: **layout-editing** "Applies edits to a layout that keep every route valid for the guide's line shape: … and simple straight or orthogonal routes." **auto-layout** "… positions, routes in the guide's line shape and label positions …". **server** adds "loads and checks the design guide at start-up and serves it with the session". **diagram-view** and **drawio-export** add "in the design guide's look".
- **New dependencies between components** (all acyclic; design-guide is a leaf above diagram-model only):
  - design-guide → diagram-model (node and edge kinds, `LineShape`)
  - api-contract → design-guide (type of `SessionInfo.guide`)
  - server → design-guide (`load.ts`)
  - layout-editing, auto-layout, document-codec, session, diagram-view, drawio-export, app-shell → design-guide (`index.ts`)
  - Check: `npm run lint:deps` (dependency-cruiser builds the rules from `components.json`).
- **ADRs:**
  - [ontology-diagram-editor/ADR-0010](../../architecture/adr/0010-design-guides-as-checked-yaml-loaded-by-the-server.md): design guides are YAML files checked by the server at start-up with `yaml` + `zod`, in a new design-guide component, served with the session.
  - [ontology-diagram-editor/ADR-0011](../../architecture/adr/0011-line-shape-in-the-route-invariant.md): the route invariant takes the guide's line shape; edits refit route ends and keep bend points. It narrows spec 0001's orthogonal-only rule and the app `CLAUDE.md` rule on `isValidRoute`.
- **App environment variables:** `DIAGRAM_EDITOR_GUIDE_FILE` (optional) in `apps/ontology-diagram-editor/.env.example` and in section 6 of the app's `architecture.md`.
- **New languages:** none (YAML is data, not source code; check that the language hook allows `.yaml` under `design-guides/` in T1).
- **App `CLAUDE.md`:** the rule "routes must satisfy `isValidRoute`" becomes "routes must satisfy `isValidRoute` for the guide's line shape (ADR-0011)", and a new rule says "Visual values come only from the design guide (ADR-0010); `test/unit/guide/no-hard-coded-style.test.ts` enforces it."

## Verification map
| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `test/unit/guide/load.test.ts` › "variant-b.yaml passes the schema and returns its values" (reads the file with `yaml` separately and compares a sample of keys: class fill, individual outline, `lines.lineShape`, `spacing.grid`) |
| AC-2 | `test/unit/guide/no-hard-coded-style.test.ts`: scans `src/ui/diagram`, `src/autolayout`, `src/layout`, `src/drawio` for `#[0-9a-f]{3,8}`, `font-size`/`fontSize` and `stroke-width`/`strokeWidth` followed by a number literal; fails with file and line. Allowed: `src/guide/schema.ts` (outside the scanned folders) and the transparent hit-band widths, which are interaction sizes, listed by name in the test |
| AC-3 | `test/unit/diagram-view/guide-look.test.tsx` › "classes, individuals and frames take the guide's outline, fill and stroke" (renders `acme-v5.owl.ttl` level 2 with `VARIANT_B`; every class `rect` has `rx=2` and the class colours, every individual `rect` has `rx = h/2` and the individual colours, every class frame and individual frame the frame colours of its kind and the width) |
| AC-4 | `guide-look.test.tsx` › "an edge takes its source shape's line colour": an rdf:type edge from an individual has the individual stroke on its path, its marker's path and its label; a subclass edge has the class stroke |
| AC-5 | `guide-look.test.tsx` › "two text lines" (`promotion LAB → DEV` / `a PromotionStep`, idea Q16; `⊑ <super>`; `class`; external one line; each `<text>` has its line's font size and colour) and `test/unit/autolayout/node-size.test.ts` › "a long name widens the box so every line fits inside its padding" |
| AC-6 | `guide-look.test.tsx` › "arrowheads and dashes per edge kind" (subclass marker is a hollow triangle, type path has `stroke-dasharray="4 3"`, others filled triangles) and › "a test guide's arrowSize and line width reach the marker and the stroke" (with `wide.yaml`) |
| AC-7 | `test/unit/layout/straight-route.test.ts` (single segment, ends on the borders, distance of each end to the centre line ≤ 1 px, lanes for parallel edges, loop for overlap) and `test/unit/autolayout/line-shape.test.ts` › "straight: every edge of the test ontology is one segment" / "orthogonal: every segment is horizontal or vertical" |
| AC-8 | `test/unit/autolayout/spacing.test.ts`: a stub `ElkLike` records the options; with `wide.yaml` `elk.spacing.nodeNode` and `elk.layered.spacing.nodeNodeBetweenLayers` are the guide's values; `routeBetween(a, b, 1, rules)` is offset by the guide's `laneStep` |
| AC-9 | `test/unit/server/guide-startup.test.ts`: spawns `node src/server/main.ts` with `DIAGRAM_EDITOR_GUIDE_FILE` = `missing-key.yaml`, then `bad-colour.yaml`; exit code 78, stderr names the file, `shapes.class.fill` (resp. the colour key) and the reason. Plus `load.test.ts` cases for missing file, YAML syntax error, unknown key, negative width |
| AC-10 | `test/unit/drawio/guide-styles.test.ts`: exports `acme-v5.owl.ttl` level 2 with `VARIANT_B`; class, individual and frame cells have the guide's `fillColor`, `strokeColor`, `strokeWidth`, `arcSize`; edges have the guide's `endArrow`/`endFill`, `endSize`, `dashPattern`, and `edgeStyle=none` (not orthogonal); with `ORTHOGONAL` they have `orthogonalEdgeStyle`. The draw.io mapping table above is asserted row by row |
| AC-11 | `test/unit/codec/merge.test.ts` › "a layout saved before spec 0007 keeps positions and bend points": a v2 layout with 32-px boxes and orthogonal routes with bends; after `levelLayout` with `VARIANT_B` every node has its x and y, every interior route point is kept, w and h follow the guide, ends lie on the new borders; `serializeLayout` still writes `"version": 2`. Same test with `ORTHOGONAL` |
| AC-12 | `test/e2e/design-guide.spec.ts` › "ACME v4 promotion steps in variant-b" (opens `acme-v5.owl.ttl` at the level that shows the promotion steps, auto-layout, `toHaveScreenshot`, Chromium on macOS). The user compares the picture with Variant B and approves it before the baseline is committed (T22) |
| Edge: self-loop, overlap, parallel edges | `straight-route.test.ts` › "loop", "parallel edges are spread by the lane step" |
| Edge: external term colour, edge drawn as frame | `guide-look.test.tsx` › "an edge from an external term takes the external colour"; `frames.test.tsx` (existing) still passes |
| Edge: straight drag selects only | `test/unit/diagram-view/gestures.test.tsx` › "straight: a drag on a line selects it and changes no route" |
| No regression | `npm test -w apps/ontology-diagram-editor`, `npm run e2e -w apps/ontology-diagram-editor`, `npm run lint` and `npm run typecheck` from the repo root |

## Risks and mitigations
- **Signatures change in many pure functions, and many tests call them** → T5 adds `test/support/guide.ts` with `ORTHOGONAL` rules, so existing layout-editing tests keep their meaning with one extra argument; behaviour tests are not rewritten.
- **Existing e2e tests assume 32-px boxes and orthogonal segment drags** (draw.io parity, edit, frames) → e2e servers that test segment drags start with `orthogonal.yaml` through `ServerOptions.guide`; position assertions read sizes from the guide instead of literals. The spec 0006 frame screenshot (AC-6 of spec 0006) gets a new baseline, again after the user has looked at it (T22).
- **Fonts**: IBM Plex is not installed everywhere → the font stacks fall back to system fonts, and boxes are measured with the same stack, so text fits. The e2e baseline is taken on the user's Mac, as the spec 0006 one.
- **draw.io `html=1` values** could let a label inject markup → every label goes through an HTML escape before it is put in the value, which is then XML-escaped as today; a test uses a label with `<b>&"`.
- **Function complexity** (CC fail > 15) grows in `fitRoute` and the ELK conversion → keep straight and orthogonal fitting in separate small functions; `npm run lint:eslint` in every task's check.
- **Bundle size**: `zod` or `yaml` slipping into the browser bundle → `src/guide/index.ts` imports neither; a test in T2 asserts that the built UI bundle does not contain `zod`'s or `yaml`'s package code (string search in `dist/ui`).

## Out of scope for this plan
- Picking a guide in the UI or on the command line; a second guide; a dark theme (spec non-goals).
- Layout rules (layered rows, symmetric placement, label placement beside diagonal lines, footnotes): the follow-up spec. Straight edges get today's default label offset.
- Adding or moving waypoints on straight lines with the mouse (idea Q12).
- A JSON Schema file for editor completion.
