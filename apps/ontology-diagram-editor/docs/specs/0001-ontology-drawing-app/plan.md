# Plan 0001 · Ontology drawing application

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-11-30

## Approach

**TypeScript end-to-end** (Q18), split into a **thin local server** and a **browser app that does all ontology work** (ontology-diagram-editor/ADR-0001):

- The **server** (Node.js, built-in `http`, no framework) binds to `127.0.0.1`, serves the built UI, and gives the browser a small JSON/SSE API that is sandboxed to the start folder: list folders and `*.ttl` files, read a `.ttl` and its layout file, write the layout file atomically, and push "file changed" events (via `fs.watch` on the folder). It never parses Turtle and never writes anything except `<name>.layout.json` next to an open `<name>.ttl`.
- The **browser app** (Preact + TypeScript, bundled with Vite) parses Turtle with **N3.js**, extracts the drawable graph, computes layouts with **ELK.js** (layered algorithm, orthogonal edge routing, edge-label placement), and renders the diagram with **its own SVG renderer** (Q19, ontology-diagram-editor/ADR-0002). Drags, segment drags, label drags, zoom/pan, undo/redo and SVG export are plain functions over the app's own layout model.
- The **layout model** is a plain, immutable object: node boxes, edge routes as orthogonal point lists, and label offsets relative to the route's midpoint, keyed by IRI. Every editing gesture is a pure function `Layout → Layout`, which makes undo/redo a stack of snapshots and makes every geometric rule unit-testable without a browser.
- The **layout file** `<name>.layout.json` (format v1, ontology-diagram-editor/ADR-0003) is sorted-key, integer-coordinate JSON, written via temp file + `rename`. Loading it against a changed ontology keeps known elements, places new ones with a small local placer, and reports `n new, m removed` (FR-18).

Why this shape: the spec forces a local server anyway (only a server can save next to the `.ttl` and watch it), and keeping it thin means all the interesting logic (extraction, layout, editing, merge) is pure TypeScript that runs the same in Vitest and in the browser. Owning the SVG renderer costs more code than a diagram library, but the spec's interactions (orthogonal segment drag, labels anchored to routes, byte-stable layout files, exact restore) are all things a library would have to be bent to, and our model *is* the file format.

## Alternatives considered
- **Python server (rdflib) + TS UI:** better RDF tooling on the server, but two languages, two quality gates and an API that ships the parsed graph; layout would still need ELK in the browser. Rejected by the user (Q18).
- **JointJS or maxGraph for the diagram:** less drag code, but their models are not our file format, orthogonal-segment behaviour and label anchoring would need adapting, and exact restore depends on their internal routing. Rejected (Q19).
- **Parse and lay out on the server, browser only renders:** keeps the browser dumb but puts ELK and N3 in Node and every drag round-trips or duplicates geometry code. No gain at ~200 elements.
- **Dagre instead of ELK:** simpler, but no orthogonal routing and weak label placement; FR-10 would need our own router for the full diagram.
- **Undo as inverse commands:** less memory, but every command needs a correct inverse; at ~200 elements a snapshot stack of immutable layouts is tiny and trivially correct.
- **A syntax-highlighting library (Prism, CodeMirror read-only):** we already tokenise with the N3 lexer to map lines to elements, so highlighting from the same tokens avoids a dependency and guarantees that the highlighted lines are the ones the app understood.

## Components and files

All paths are under `apps/ontology-diagram-editor/`. Each component has one public entry point `index.ts`; the app-level boundaries are in [components.json](../../architecture/components.json) and the diagram in [architecture.md](../../architecture/architecture.md).

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/model/` (**diagram-model**) | new | Defines the types of a diagram: graph elements, their keys and source ranges, element details, and the layout. |
| `src/reader/` (**ontology-reader**) | new | Reads Turtle text into the drawable graph, its element details and source line ranges, or a parse error with its line (FR-4–FR-9, FR-21, FR-22). |
| `src/layout/` (**layout-editing**) | new | Applies orthogonality-preserving edits to a layout: node, segment and label moves, and simple orthogonal routes (FR-11–FR-13). |
| `src/autolayout/` (**auto-layout**) | new | Computes positions, orthogonal routes and label positions for a whole graph with ELK, or for new elements around a kept layout (FR-10, FR-18). |
| `src/codec/` (**document-codec**) | new | Turns ontology text plus optional layout-file text into a ready diagram document with a merge report, and a layout back into layout-file text (FR-15, FR-16, FR-18). |
| `src/session/` (**session**) | new | Holds the open document's state (source, graph, layout, selection, unsaved flag, undo/redo history) and applies commands to it (FR-14, FR-17, FR-19). |
| `src/ui/diagram/` (**diagram-view**) | new | Renders a diagram document as SVG and turns pointer and wheel gestures on it into layout edits, zoom and pan (FR-4–FR-13, FR-23, FR-24). |
| `src/ui/source/` (**source-view**) | new | Shows the ontology text read-only with line numbers and highlighting, and maps line clicks to elements (FR-3, FR-20). |
| `src/ui/shell/` (**app-shell**) | new | Wires panes, toolbar, file browser, details panel, banners and keyboard shortcuts to the session and the server API (FR-2, FR-17, FR-21, FR-22). |
| `src/api/` (**api-contract**) | new | Defines the HTTP routes and message types shared by the server and the browser. |
| `src/server/` (**server**) | new | Serves the UI and gives the browser sandboxed access to files under the start folder: listing, reading, atomic layout writes and change events (FR-1, FR-2, FR-15, FR-19). |
| `test/unit/<component>/*.test.ts` | new | Vitest unit and component tests, one folder per component. |
| `test/e2e/*.spec.ts` | new | Playwright end-to-end tests against the real server and a temporary start folder. |
| `test/fixtures/*.owl.ttl` | new | Small fixtures per acceptance criterion, plus `acme-v2.owl.ttl` (copy of `data/ontology-acme-analytical-platform/acme-analytical-platform-v2.owl.ttl`, so tests do not depend on `data/`) and a generator for the 200-element fixture. |
| `package.json`, `tsconfig*.json`, `vite.config.ts`, `playwright.config.ts` | new | Build, test and run configuration (workspace member set up by `/add-language js-ts`). |
| `.env.example` | changed | `DIAGRAM_EDITOR_PORT`, `DIAGRAM_EDITOR_OPEN_BROWSER`. |
| `README.md`, `CLAUDE.md` | changed | How to run; the app's commands. |

Third-party runtime dependencies: `n3` (MIT), `elkjs` (EPL-2.0), `preact` (MIT). Dev: `vite`, `vitest`, `@testing-library/preact`, `jsdom`, `@playwright/test`. Exact versions are pinned in T2.

## Data and interfaces

### Command line and environment
```
tools/env/with-env.sh ontology-diagram-editor -- npm start -w apps/ontology-diagram-editor -- [<file.ttl>] [--root <dir>]
```
- `--root <dir>`: start folder of the file browser and sandbox; default: the directory the command was started from (`INIT_CWD`, falling back to `process.cwd()`). A `<file.ttl>` argument must lie inside the root, else the app exits with an error.
- `DIAGRAM_EDITOR_PORT` (optional, default `5178`; `0` = any free port). If the port is taken the app exits with a clear message.
- `DIAGRAM_EDITOR_OPEN_BROWSER` (optional, default `true`): open the printed URL with the macOS `open` command.
- Prints `ontology-diagram-editor: http://127.0.0.1:<port>/` (plus `#file=<relative path>` when a file was given).

### HTTP API (api-contract)
All paths in requests are **relative to the root**, use `/`, and are resolved with `realpath`; anything that resolves outside the root (including through symlinks) gets `403`. Requests whose `Host` header is not `127.0.0.1:<port>` or `localhost:<port>` get `421` (protects against DNS rebinding). No CORS headers are sent.

| Route | Answer |
|-------|--------|
| `GET /` and static assets | The built UI (`dist/ui`) |
| `GET /api/session` | `{ root: string (display name), initialFile?: string }` |
| `GET /api/list?dir=<rel>` | `{ dir, entries: [{ name, kind: "dir" \| "ttl" }] }`, sorted, hidden entries skipped |
| `GET /api/file?path=<rel.ttl>` | `{ path, text, mtimeMs }`; `404` if missing |
| `GET /api/layout?path=<rel.ttl>` | `{ text }` of the sibling layout file, or `404` |
| `PUT /api/layout?path=<rel.ttl>` | Body: layout-file text (must parse as JSON object). Written atomically to the sibling layout path. `200 { ok: true }`, or `4xx/5xx { error }` |
| `GET /api/watch?path=<rel.ttl>` | Server-sent events: `changed` (debounced 150 ms, also for editors that save by rename), `deleted` |

Layout path rule: strip a trailing `.ttl`, append `.layout.json` (`x.owl.ttl` → `x.owl.layout.json`). The server computes it; the client never sends a write path. Atomic write: write `.<name>.<random>.tmp` in the same folder, `fsync`, `rename` over the target; the temp file is removed on failure.

### Graph model (diagram-model)
```ts
type NodeKind = "class" | "individual" | "external";
type EdgeKind = "subclass" | "property" | "some" | "only" | "type" | "assertion";
interface DiagramNode { key: string /* IRI */; kind: NodeKind; label: string; iri: string }
interface DiagramEdge { key: string; kind: EdgeKind; source: string; target: string;
                        predicate: string /* IRI */; label: string; definedBy: string /* IRI whose lines to highlight */ }
interface SourceRange { startLine: number; endLine: number }       // 1-based, inclusive
interface ElementDetails { iri: string; labels: Literal[]; annotations: Fact[]; dataValues: Fact[];
                           undrawn: string[] /* restrictions, blank-node class expressions, punned facts, as Turtle text */ }
interface DiagramGraph { nodes: DiagramNode[]; edges: DiagramEdge[]; ontology: OntologyDetails /* IRI, labels, undrawn properties */;
                         details: Map<string, ElementDetails>; ranges: Map<string, SourceRange[]>; lineIndex: (line) => string | undefined }
```
- **Edge key:** `<kind> <subject IRI> <predicate IRI> <object IRI>`, e.g. `some :PlatformService :ownedBy :PlatformTeam` (full IRIs in the file). The kind separates a domain/range edge from a restriction on the same triple; parallel edges (a property and its inverse) are distinct keys.
- **Extraction rules** (interpretations of FR-4–FR-9 recorded here): `definedBy` is the subclass for `subclass`, the property for `property`, the restricted class or individual for `some`/`only`, the subject for `type` and `assertion`. An undeclared IRI that is the object of any drawn edge (subclass target, domain/range, filler, type, assertion object) is an `external` node (FR-8 takes precedence over "between two drawn nodes" in FR-7, which is read as "not a literal"). A punned IRI is a class node. Only properties typed `owl:ObjectProperty` produce `property`/`assertion` edges; annotation and datatype properties never do.
- **Labels:** `rdfs:label` with language `en`, then no language, then the first by language tag; else the prefixed name from the file's prefixes; else the full IRI.

### Layout model
```ts
interface Layout {
  nodes: Record<string, { x: number; y: number; w: number; h: number }>;   // top-left + size, integers
  edges: Record<string, { points: [number, number][]; label?: { dx: number; dy: number } }>;
}
```
- **Invariants** (checked by `isValidRoute` and property-based tests): ≥ 2 points; consecutive points share `x` or `y`; no zero-length segment; the first point lies on the source box border, the last on the target box border.
- **Label anchor:** the label's centre = the point at half the route's length + `(dx, dy)`, so a label moves with its edge (FR-13).
- **Edits:** `moveNode(layout, key, dx, dy)` moves the box and, for each attached edge, slides the end point and the adjacent bend so the route stays orthogonal; if the end segment no longer meets the box, the edge is re-routed with `routeBetween(a, b)` (a 2- or 3-segment Z/L route between facing sides). `moveSegment(layout, edge, i, d)` moves segment `i` perpendicular to itself; for an end segment the end point slides along the box border, and a stub segment is inserted when it would leave the box side. `moveLabel(layout, edge, dx, dy)`. Every edit normalises the route (drops zero-length segments and collinear points).
- **Node size** comes from the label width (canvas `measureText`, padded) and is stored in the file, so a reopened diagram is pixel-identical across browsers; it is recomputed only when the label text changed, which re-routes that node's edges.

### Layout file v1 (document-codec)
```json
{
  "edges": { "<edge key>": { "label": { "dx": 0, "dy": -12 }, "points": [[120, 40], [120, 200]] } },
  "format": "ontology-diagram-editor/layout",
  "nodes": { "http://analytical.platform.acme.org#Dashboard": { "h": 32, "w": 96, "x": 40, "y": 300 } },
  "version": 1
}
```
Keys sorted at every level, integer coordinates, 2-space indent, trailing newline, so an unchanged layout serialises to identical bytes (AC-26). An unknown `format`/`version` or invalid JSON gives a "layout file ignored" banner, auto-layout, and no write until the user saves (spec edge case).

### Load and merge (document-codec + auto-layout)
`load(ttlText, layoutText?) → { graph, layout, report: { added, removed, layoutProblem? } } | { parseError: { line, message } }`
1. Parse; on error return it (FR-22).
2. No layout file → `autoLayout(graph)` (ELK, `elk.algorithm=layered`, `elk.edgeRouting=ORTHOGONAL`, edge labels as ELK labels, `elk.direction=UP` so superclasses sit above subclasses).
3. Layout file → keep entries whose keys exist; keep routes that are still valid for the (possibly resized) boxes, re-route the others; `placeNew(graph, kept)` puts each new node in the first free spot on a spiral around the centroid of its already-placed neighbours (or right of the diagram if it has none), without moving anything, and routes new edges with `routeBetween`. `added`/`removed` count nodes plus edges.
The same function serves reload (FR-19), with the **in-memory** layout instead of the file, so unsaved work on unchanged elements survives a reload.

### Session (session)
State: `{ path, text, graph, layout, selection, savedLayoutText, history: { past: Layout[], future: Layout[] }, banners }`. `unsaved = serialize(layout) !== savedLayoutText`. Commands: `open`, `reload`, `applyEdit(fn)` (pushes the previous layout onto `past`, clears `future`), `autoLayout`, `undo`, `redo`, `markSaved`, `select`. A drag previews locally in diagram-view and commits **one** `applyEdit` on pointer-up, so one gesture = one undo step. Reload clears the history (it is a new baseline; the in-memory layout is merged, not lost); when there are unsaved changes the shell asks before reloading (FR-17).

### UI behaviour (app-shell, views)
- Toolbar: Open…, Auto-layout, Undo, Redo, Save, Fit, Zoom −/+, Export SVG; an "● unsaved" marker next to the file name.
- Shortcuts: Cmd/Ctrl-Z, Cmd/Ctrl-Shift-Z, Cmd/Ctrl-S (prevents the browser's save dialog).
- `beforeunload` prompt while unsaved; `confirm()` before opening another file or reloading after a change while unsaved.
- Banners: merge report ("2 new, 1 removed"), parse error on reload, layout file ignored, save failed (keeps the unsaved marker), file deleted/moved.
- Details panel: selected node/edge, or the ontology (with its undrawn properties, each clickable to show that property's details: AC-21).
- Styling: classes = solid rectangles; individuals = rounded, different fill; external = dashed outline; subclass edges end in a hollow triangle, others in an open arrow; all in an inline `<style>` inside the SVG so export looks the same.
- Export SVG: clone the `<svg>`, drop selection/handle overlays, set `viewBox` to the content bounds plus margin, serialise with `XMLSerializer`, download as `<name>.svg` through a Blob link; the browser's download setting decides where it goes.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: app `ontology-diagram-editor` (scaffolded during this `/plan`, Q20; root [ADR-0018](../../../../../docs/architecture/adr/0018-add-ontology-diagram-editor-app.md)). No library, no dataset.
  - new `reads` / `writes` / `mayDependOn` edges: none. The app reads and writes user-chosen files under its start folder, not shared datasets.
  - dataset contract changes: none.
  - base environment variables added or changed: none.
- **App level** (`apps/ontology-diagram-editor/docs/architecture/components.json` and `architecture.md`):
- **Components added/changed:** diagram-model, ontology-reader, layout-editing, auto-layout, document-codec, session, diagram-view, source-view, app-shell, api-contract, server (table above).
- **New dependencies between components:** ontology-reader → diagram-model; layout-editing → diagram-model; auto-layout → diagram-model, layout-editing; document-codec → diagram-model, ontology-reader, auto-layout; session → diagram-model, document-codec, layout-editing, auto-layout; diagram-view → diagram-model, layout-editing; source-view → diagram-model; app-shell → session, diagram-view, source-view, api-contract; server → api-contract. Acyclic; highest Ce = 4 (session, app-shell); every edge points to a component with lower or equal instability. app-shell gets model types through the session's public entry point, not from diagram-model directly.
- **ADRs:** root [ADR-0018](../../../../../docs/architecture/adr/0018-add-ontology-diagram-editor-app.md) (new app); [ontology-diagram-editor/ADR-0001](../../architecture/adr/0001-thin-local-server-browser-does-the-work.md) (thin local server, TypeScript/Preact/N3 in the browser); [ontology-diagram-editor/ADR-0002](../../architecture/adr/0002-own-svg-renderer-and-layout-model-with-elk.md) (own SVG renderer and layout model, ELK for auto-layout); [ontology-diagram-editor/ADR-0003](../../architecture/adr/0003-layout-file-format-v1.md) (layout file format v1 and merge rules). The TypeScript quality gate gets its own root ADR from `/add-language js-ts` (T1).
- **App environment variables:** `DIAGRAM_EDITOR_PORT`, `DIAGRAM_EDITOR_OPEN_BROWSER` in `apps/ontology-diagram-editor/.env.example`.
- **New languages:** TypeScript/JavaScript → **T1 is `/add-language js-ts`** (npm workspaces assumed, since `pnpm` is not installed; `/add-language` makes the final call).

## Verification map
Unit tests live in `apps/ontology-diagram-editor/test/unit/`, end-to-end tests in `apps/ontology-diagram-editor/test/e2e/`. Run with `npm test -w apps/ontology-diagram-editor` (Vitest) and `npm run e2e -w apps/ontology-diagram-editor` (Playwright, Chromium; `--project=all` adds WebKit, i.e. Safari's engine; Firefox dropped per idea Q22).

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1  | `server/listen.test.ts` › "binds to 127.0.0.1 only" (`server.address().address === "127.0.0.1"`, request to the machine's LAN address is refused) and "rejects foreign Host headers"; `e2e/open.spec.ts` › "UI loads at the printed URL" (spawns the CLI, reads the URL from stdout) |
| AC-2  | `e2e/open.spec.ts` › "opens the file given on the command line" and "opens a file picked in the file browser"; `server/sandbox.test.ts` › "refuses ../, absolute paths and symlinks leaving the root" (403) |
| AC-3  | `source-view/source-view.test.tsx` › "shows the exact text with line numbers" (joined text === file text) and "is not editable" (no `contenteditable`, no input); `e2e/open.spec.ts` › "source left, diagram right" |
| AC-4  | `reader/classes.test.ts` › "acme v2: a node per named class" and "subclass edges to :PlatformResource" (the six listed classes); `e2e/open.spec.ts` › "acme v2 diagram shows subclass edges" |
| AC-5  | `reader/properties.test.ts` › "domain+range property becomes a labelled edge" (`:allowsCreating`, label "allows creating") and "property without domain is listed, not drawn" |
| AC-6  | `reader/restrictions.test.ts` (fixture `restrictions.owl.ttl`) › "some → `<p> some` edge", "only → `<p> only` edge", "cardinality restriction is in details, not drawn" |
| AC-7  | `reader/individuals.test.ts` (acme v2) › individual nodes for `:AcmeAnalyticalPlatform`, `:LAB`, `:DEV`, `:ACC`, `:PRD` and the four `:Status` members; `has part` ×4, `part of` ×4, `exposes platform service some` edge, `a` ×4 to `:Status`, no edge to `owl:Thing`; `diagram-view/render.test.tsx` › "individuals use the individual style" |
| AC-8  | `reader/external.test.ts` (fixture `external.owl.ttl`) › "undeclared superclass is an external node"; `diagram-view/render.test.tsx` › "external nodes are dashed" |
| AC-9  | `reader/labels.test.ts` (fixture `labels.owl.ttl`) › "prefers @en", "falls back to prefixed name"; `diagram-view/render.test.tsx` › "title element holds the full IRI" |
| AC-10 | `autolayout/full-layout.test.ts` › "200-element fixture: < 3 s, no overlapping boxes, all routes orthogonal and valid" and "auto-layout after moves recomputes every position"; `e2e/perf.spec.ts` › "opening the 200-element fixture renders within 3 s" |
| AC-11 | `layout/move-node.test.ts` › property-based (random moves over the acme layout): routes stay valid (orthogonal, ends on borders); `e2e/edit.spec.ts` › "drag node" (box at drop position, attached paths still orthogonal) |
| AC-12 | `layout/move-segment.test.ts` › "middle segment moves, route stays valid, same end nodes", "end segment slides along border / gets a stub"; `e2e/edit.spec.ts` › "drag segment" |
| AC-13 | `layout/move-label.test.ts` › "offset kept; label follows when an end node moves"; `e2e/edit.spec.ts` › "drag label, then node" |
| AC-14 | `session/history.test.ts` › "4 undos return to start, 4 redos to the end"; `e2e/edit.spec.ts` › "undo/redo with buttons and shortcuts" |
| AC-15 | `codec/layout-file.test.ts` › "has format, version, IRI keys"; `e2e/save.spec.ts` › "Save writes `<name>.owl.layout.json`; `.ttl` sha256 unchanged" |
| AC-16 | `codec/load.test.ts` › "round trip: load(serialize(layout)) deep-equals layout"; `e2e/save.spec.ts` › "restart server, reopen: every node box, route and label equals the saved file" |
| AC-17 | `session/unsaved.test.ts` › "edit sets unsaved, markSaved clears"; `e2e/save.spec.ts` › "marker visible; opening another file asks; marker gone after Save" |
| AC-18 | `codec/merge.test.ts` › "1 added + 1 removed class: others keep positions, new node does not overlap, report 1 new / 1 removed, removed key absent after serialize"; `e2e/reload.spec.ts` › "reopen after edit shows '1 new, 1 removed'" |
| AC-19 | `server/watch.test.ts` › "write and rename-replace both emit `changed`"; `e2e/reload.spec.ts` › "external edit updates source and diagram" |
| AC-20 | `reader/source-map.test.ts` › "ranges per subject, line → subject"; `e2e/sync.spec.ts` › "click :PlatformService highlights and scrolls its lines" and "click line `:Dashboard a owl:Class ;` selects and centres :Dashboard" |
| AC-21 | `reader/details.test.ts` › ":ownedBy details: IRI, label, skos:definition, :level 1, :status :DRAFT"; `e2e/sync.spec.ts` › "ontology panel lists :ownedBy; selecting it shows its details; none of them is a node or edge" |
| AC-22 | `reader/parse-error.test.ts` › "error carries line N"; `e2e/reload.spec.ts` › "broken file on open: error + line, no diagram" and "broken on disk: banner + old diagram; fixed: updated, banner gone" |
| AC-23 | `diagram-view/viewport.test.ts` › "zoom keeps the cursor point fixed, pan translates, fit contains all node boxes"; `e2e/viewport.spec.ts` › "fit shows every node" (every node's bounding box inside the pane) |
| AC-24 | `diagram-view/export.test.tsx` › "export contains every node label and edge label, no overlays"; `e2e/export.spec.ts` › "Export SVG downloads a parseable SVG with every label" |
| AC-25 | `e2e/network.spec.ts` › records every request (`page.on("request")`) during open, auto-layout, save and export, and asserts each URL's host is `127.0.0.1` |
| AC-26 | `server/atomic-write.test.ts` › "failure after the write starts leaves the old file intact and no temp file" (fault injected into the write step) and "concurrent readers see old or new, never partial"; `codec/layout-file.test.ts` › "keys sorted; serialize twice gives identical bytes" |

The quality gate (`npm run lint`, dependency-cruiser boundaries from `components.json`, complexity ≤ 10 warn / 15 fail) runs with every task (`pre-commit run --all-files`).

## Risks and mitigations
- **ELK routes and labels look cluttered on dense graphs** → tune layered options (spacing, `elk.layered.nodePlacement.strategy=NETWORK_SIMPLEX`, label spacing) against the acme and 200-element fixtures in T13; manual refinement covers the rest by design.
- **ELK blocks the UI thread** → run it in a Web Worker (`elkjs/lib/elk-worker`) in the browser; tests use the bundled synchronous build.
- **Orthogonal edit corner cases** (end segments, self-loops, overlapping boxes) → one `isValidRoute` invariant, property-based tests over random edits, and `routeBetween` as the fallback that always yields a valid route.
- **N3.js gives no positions for triples** → the source map is built from N3 lexer tokens (which carry line numbers) by tracking top-level statements; tested against acme v2 and fixtures with nested blank nodes and collections.
- **Editors save by rename, `fs.watch` loses the file** → watch the folder, filter by name, debounce, re-check existence (`deleted` event).
- **Text width differs between browsers** → node sizes are stored in the layout file; they are recomputed only when the label text changes.
- **Large or unusual files** → no promise beyond the NFR; parse errors are shown instead of crashing.
- **elkjs is EPL-2.0** → compatible with use as an unmodified dependency; noted in the app README.
- **The acme fixture becomes public when committed** → it is fictional sample data already meant for the repo; if not, swap in a synthetic fixture with the same structure.

## Out of scope for this plan
- Everything in the spec's non-goals (editing Turtle, imports, reasoning, filtering, pinning, PNG, other formats).
- Extracting the reader or layout model into `libs/` (only when a second app needs them).
- Packaging as a standalone binary or `npx` package; the app runs from the repo.
- Windows/Linux testing (spec targets macOS).
