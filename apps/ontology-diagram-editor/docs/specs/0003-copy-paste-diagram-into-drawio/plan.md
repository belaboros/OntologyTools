# Plan 0003 · Copy-paste the diagram into draw.io

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-11-30
- **Reference:** [drawio-paste-reference.md](drawio-paste-reference.md) (draw.io desktop v32.7.4: version, clipboard format, cell and style mapping, manual check)
- **ADR:** [ontology-diagram-editor/ADR-0006](../../architecture/adr/0006-copy-for-drawio-as-generated-graph-model-xml.md)

## Approach
Copying is three small steps, each in the component that already owns its data:

1. **What to copy** (FR-1 – FR-5): a pure query `partToCopy(state)` in `session`. It takes `visibleGraph(graph, level)` (the only filter allowed, app rule) and the selection: selected shapes and the visible edges with both ends selected (FR-2); everything visible when no shape is selected (FR-3); a refusal `"edge"` when an edge is selected (FR-4) or `"empty"` when the level shows nothing (FR-5). It reads the current, possibly unsaved layout of the shown level (FR-1) and changes nothing (FR-8). A selection of kind `element` or `ontology` (an element not drawn, chosen in the details panel or source) selects no shape, so it counts as "nothing selected".
2. **Convert** (FR-10 – FR-14): a new pure component `drawio-export` turns the part and its layout into the text of one draw.io `<mxGraphModel>`, as fixed in [drawio-paste-reference.md](drawio-paste-reference.md): `<object>` vertices with the editor's boxes and data `iri`/`kind`/`level`; `<object>` connectors with `source`/`target`, fixed exit/entry points from the route's end points, the inner route points as waypoints, `edgeStyle=orthogonalEdgeStyle`; labels as child `edgeLabel` cells at the editor's label position; styles per kind from one table; coordinates shifted to start at 0; ids from the order of the visible graph (determinism).
3. **Put it on the clipboard** (FR-6, FR-7, FR-9, FR-15, FR-16): `app-shell` gets a **Copy for draw.io** toolbar button; `diagram-view` turns Ctrl/Cmd+C on the focused diagram into a new `copy` key command (it is swallowed today, spec 0002 X-6) and calls a new `onCopy` prop, unless a drag is in progress. Both call one `copyForDrawio()` in app-shell, which runs steps 1–2 and `navigator.clipboard.writeText(xml)`. Success shows a self-dismissing notice ("Copied 12 shapes and 15 edges for draw.io"); a refusal (edge, empty) shows a notice and does not touch the clipboard; a failed write shows the existing error banner. Ctrl/Cmd+C in the source pane or details panel is not seen by the diagram, so the browser's text copy stays.

Why this design: everything the paste needs (kinds, IRIs, exact routes and label offsets) is already in the graph and layout model, so a pure conversion is exact, deterministic and testable in Node without a DOM. The format and mapping were checked on 2026-11-30 against the draw.io v32.7.4 source and its command line (see the reference). No new dependency.

## Alternatives considered
- **Conversion inside diagram-view** (next to Export SVG): diagram-view would get a second reason to change; the conversion needs no DOM. Rejected for cohesion (ADR-0006).
- **Convert the rendered SVG**: loses kinds and IRIs, needs a DOM, parses paths back into routes. Rejected.
- **maxGraph as a dependency** to encode the model: large dependency for a small XML writer. Rejected.
- **`copy` event / `execCommand('copy')`** instead of `navigator.clipboard.writeText`: two code paths (button vs shortcut) and a deprecated API; the app always runs on `127.0.0.1`, a secure context, where `writeText` works from a click or keydown in Chrome and Safari. Rejected.
- **`text/html` or image on the clipboard as well**: draw.io prefers `text/html` and would parse it instead; other targets are non-goals. Rejected.
- **`edgeStyle=none`** (straight segments through waypoints): same route on paste, but connectors go diagonal when a shape is moved in draw.io. `orthogonalEdgeStyle` gives the same route (CLI check) and stays orthogonal. Rejected.
- **Selection rules in drawio-export**: they depend on the session's selection kinds; keeping them in `session` keeps drawio-export independent of the session. Rejected.

## Components and files
All paths under `apps/ontology-diagram-editor/`.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/drawio/index.ts` | new | Public entry of **drawio-export**: `toDrawioXml`, `DRAWIO_STYLES` |
| `src/drawio/convert.ts` | new | Part + layout → cells: shift to origin, vertex boxes, exit/entry fractions, waypoints, label offset from the unrounded route midpoint, edge level |
| `src/drawio/styles.ts` | new | The style table of the reference (common + per node kind / edge kind, edge label) |
| `src/drawio/xml.ts` | new | Writes the `<mxGraphModel>` text: attribute escaping, line breaks → spaces in labels, fixed element and attribute order |
| `src/session/copy.ts` | new | `partToCopy(state)`: FR-1 – FR-5 selection rules over `visibleGraph` and the current layout |
| `src/session/index.ts` | changed | Export `partToCopy`, `CopyPart`, `CopyRefusal` |
| `src/ui/diagram/keys.ts` | changed | `{ type: "copy" }` for Cmd (macOS) / Ctrl + C; V, X, D stay swallowed |
| `src/ui/diagram/DiagramView.tsx` | changed | `onCopy?: () => void` prop; the `copy` command calls it unless `gestures.dragging()` |
| `src/ui/shell/copy.ts` | new | `copyForDrawio(session, clipboard)`: part → XML → `writeText`; returns the notice or error text (messages, singular/plural) |
| `src/ui/shell/use-editor.ts` | changed | `notice` state with a 4 s auto-dismiss timer; `copy()` command that uses `copyForDrawio` and `setProblem` on failure |
| `src/ui/shell/Toolbar.tsx` | changed | **Copy for draw.io** button (disabled without a diagram), title "Copy for draw.io (Cmd/Ctrl-C)" |
| `src/ui/shell/App.tsx` | changed | Wire button and `DiagramView onCopy` to `editor.copy`; show the notice in `Banners` (`role="status"`, class `banner-info`) |
| `src/ui/shell/styles.css` | changed | `banner-info` style |
| `test/fixtures/drawio-kinds.owl.ttl` | new | A class, an individual, an external node and one edge of every edge kind; a label with `< & " é` and a line break; two parallel edges; a self-loop if the reader draws one (else via a hand-built layout in the unit test) |
| `test/unit/drawio/*.test.ts`, `test/unit/session/copy.test.ts`, `test/unit/shell/copy.test.tsx`, `test/unit/diagram-view/keys.test.tsx` | new / changed | See verification map |
| `test/e2e/copy.spec.ts`, `test/e2e/drawio-cli.spec.ts`, `test/e2e/network.spec.ts`, `test/e2e/support.ts` | new / changed | See verification map; support gets `readClipboard(page)` and a Chromium context with clipboard permissions |
| `docs/architecture/components.json`, `docs/architecture/architecture.md` | changed | New component, dependency, flow (see below) |
| `CLAUDE.md` (app) | changed | Note that `drawio-cli.spec.ts` needs the draw.io desktop app and is skipped without it |

## Data and interfaces
```ts
// session/copy.ts
export interface CopyPart { level: Level; nodes: DiagramNode[]; edges: DiagramEdge[]; layout: Layout }
export type CopyRefusal = { refused: "edge" } | { refused: "empty" };
export function partToCopy(state: SessionState): CopyPart | CopyRefusal;

// drawio/index.ts
export function toDrawioXml(part: { nodes: readonly DiagramNode[]; edges: readonly DiagramEdge[]; layout: Layout }): string;

// ui/diagram/keys.ts
type KeyCommand = … | { type: "copy" };
// DiagramViewProps
onCopy?: () => void;

// ui/shell/copy.ts
export type CopyResult = { ok: true; notice: string } | { ok: false; notice: string } | { ok: false; error: string };
export function copyForDrawio(state: SessionState, clipboard: Pick<Clipboard, "writeText"> | undefined): Promise<CopyResult>;
```
- Clipboard content: `text/plain`, the `<mxGraphModel>` XML text (reference "Clipboard format").
- Messages: success `Copied N shape(s) and M edge(s) for draw.io` (FR-15); edge selected `An edge cannot be copied on its own. Select shapes, or nothing to copy the whole level.` (FR-4); empty `Nothing to copy at level <label>.` (FR-5); failure `Copy for draw.io failed: <browser message>` (FR-16), also when `navigator.clipboard` is missing ("the browser gives no clipboard access").
- Edge `level` data: the lowest level at which the editor draws the edge, max(source level, target level, own level if any) (reference; spec FR-13 "effective level").

## Architecture impact
- **System level:** none. No app, library or dataset added; no `reads`/`writes`/`mayDependOn` edges; no contract change; no base env variable. `tools/monorepo/system-map.sh` still runs in the quality gate and must stay green.
- **App level** (`apps/ontology-diagram-editor/docs/architecture/components.json` and `architecture.md`, task T2):
- **Components added/changed:**
  - new **drawio-export** (`src/drawio/**`): "Turns a set of visible shapes and edges with their layout into draw.io graph-model XML." `mayDependOn`: diagram-model, layout-editing. Stable leaf next to diagram-view (Ce 2, Ca 1).
  - **session**: responsibility gains "and answers which shapes and edges a copy takes" → reworded as "Holds the open document's state (…) and applies commands and queries to it."
  - **diagram-view**: responsibility mentions the copy shortcut among the keyboard gestures.
  - **app-shell**: responsibility mentions the Copy for draw.io command and notices.
- **New dependencies between components:** app-shell → drawio-export. Acyclic; drawio-export depends only on components below it (diagram-model, layout-editing).
- **Diagrams:** component flowchart gets `drawio-export`; new runtime flow "Copy for draw.io" (user → app-shell → session.partToCopy → drawio-export.toDrawioXml → Clipboard API → notice); context diagram gets "System clipboard → draw.io desktop app".
- **ADRs:** [ontology-diagram-editor/ADR-0006](../../architecture/adr/0006-copy-for-drawio-as-generated-graph-model-xml.md) (proposed; accepted with this plan).
- **App environment variables:** none.
- **New languages:** none (TypeScript only).

## Verification map
Unit tests run with `npm test -w apps/ontology-diagram-editor`, e2e with `npm run e2e -w apps/ontology-diagram-editor`. Clipboard e2e tests run in Chromium (granted `clipboard-read`/`clipboard-write`) and are skipped in WebKit, where Playwright cannot read the clipboard; Safari is covered by the manual check. "Clipboard model" below = the clipboard text parsed with `DOMParser`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `test/unit/session/copy.test.ts` "nothing selected takes every visible shape and edge of the level" (acme-v2 level 1: counts equal `visibleGraph`, `:Status` and its members absent); e2e `copy.spec.ts` "Copy at level 1 holds one vertex per drawn shape and one connector per drawn edge" (counts equal `g.node` / `g.edge` counts; no `iri` of a hidden element) |
| AC-2 | e2e `copy.spec.ts` "an unsaved move is copied": drag `:TDS` by (40, 30), copy, the vertex offset to another vertex differs from the saved one by (40, 30) |
| AC-3 | `test/unit/session/copy.test.ts` "selected shapes and only the edges between them" (A, B selected with A–B and A–C) ; `test/unit/drawio/convert.test.ts` same part → 2 vertices, 1 connector |
| AC-4 | `test/unit/session/copy.test.ts` "an edge selection is refused"; `test/unit/shell/copy.test.tsx` "edge selected: no write, notice shown"; e2e `copy.spec.ts` "edge selected keeps 'before' on the clipboard" |
| AC-5 | `test/unit/session/copy.test.ts` "an empty level is refused"; e2e `copy.spec.ts` "empty level keeps 'before'" (`external.owl.ttl` at level 1: no level values, so nothing is drawn) |
| AC-6 | e2e `copy.spec.ts` "Cmd/Ctrl+C on the diagram equals the button" (texts identical) and "Cmd/Ctrl+C in the source pane copies source text"; `test/unit/diagram-view/keys.test.tsx` "Cmd+C (mac) / Ctrl+C gives copy; nothing while dragging" |
| AC-7 | `test/unit/shell/copy.test.tsx` "copy changes no session state" (unsaved move, selection, undo/redo at two levels; session object deep-equal before/after, button and shortcut) |
| AC-8 | e2e `drawio-cli.spec.ts` "the clipboard content of AC-1 loads and exports in draw.io desktop": writes the clipboard text to `copy.drawio`, runs `/Applications/draw.io.app/Contents/MacOS/draw.io -x -f svg`, expects exit 0 and every shape and edge label in the SVG; skipped when the app is not installed |
| AC-9 | `test/unit/drawio/convert.test.ts` "vertex positions keep pairwise differences; size and label equal the editor's" (acme-v2 level 1) |
| AC-10 | `test/unit/drawio/convert.test.ts` "connector source/target, exit/entry × box = route ends, waypoints = inner route points shifted, label child at the editor's label centre" (incl. straight route, self-loop, parallel edges) |
| AC-11 | `test/unit/drawio/styles.test.ts` "every kind gets the style of the reference table" (`drawio-kinds.owl.ttl`) and "colours match `SVG_STYLE`" |
| AC-12 | `test/unit/drawio/convert.test.ts` "`:PlatformService` has iri, kind=class, level=1; every connector has iri, kind, level, source-iri, target-iri" |
| AC-13 | `test/unit/shell/copy.test.tsx` "success notice names the counts and disappears after 4 s" (fake timers; counts equal vertices/connectors in the written text) |
| AC-14 | `test/unit/shell/copy.test.tsx` "a refused write shows an error banner; layout, selection, unsaved unchanged" (`writeText` rejects with `NotAllowedError`; also `navigator.clipboard` undefined); e2e `copy.spec.ts` "refused clipboard" (`writeText` stubbed to reject by an init script) |
| AC-15 | e2e `copy.spec.ts` "200-element fixture at level 4: written within 1 s, twice identical" (time from click to the success notice; two clipboard texts equal); `test/unit/drawio/convert.test.ts` "same input twice gives identical text" |
| AC-16 | e2e `network.spec.ts` extended: Copy for draw.io pressed during the recorded session; no request leaves 127.0.0.1 |
| AC-17 | Manual check in [drawio-paste-reference.md](drawio-paste-reference.md) "Manual check", result row filled in (task T13) |

Edge cases: special characters and line breaks → `test/unit/drawio/xml.test.ts`; straight route, self-loop, parallel edges → `convert.test.ts`; hidden selected shapes already pruned → covered by spec 0002 `pruneSelection` tests plus `copy.test.ts` "only visible shapes"; copy during drag → `keys.test.tsx`; Clipboard API missing → `shell/copy.test.tsx`.

## Risks and mitigations
- **draw.io paste handling differs from what the source and CLI suggest** (the CLI loads files, it does not paste) → the manual check (AC-17) is run before the feature is called done (T13); any difference is corrected in the reference and code.
- **Safari refuses `writeText` after an `await`** (user activation lost) → `copyForDrawio` computes the XML synchronously and calls `writeText` before any `await`; covered by the manual check in Safari.
- **Colours drift between the editor and the draw.io style table** → `styles.test.ts` compares them with `SVG_STYLE`.
- **Floating-point exit/entry fractions** (e.g. 1/3) → draw.io accepts decimals; the test checks `box.x + exitX × box.w` equals the route end within 1e-9; output is deterministic.
- **Edge `level` interpretation** (spec FR-13 says "effective level"; edges have none of their own for `subclass`/`type`) → defined as the lowest level at which the edge is drawn; recorded in the reference; flagged for approval with this plan.
- **Cmd+C behaviour change** (spec 0002 X-6 and the parity scenarios swallow Cmd+C) → in T7, update the tests that expect Cmd+C to be swallowed (`test/unit/diagram-view/keys.test.tsx` "E6 …" and "AC-25 …": Cmd+C now calls `onCopy` and still changes no layout or selection) and add a note to row E6 of spec 0002's [drawio-reference.md](../0002-diagram-editor-visibility-levels-and-layout/drawio-reference.md) that Cmd/Ctrl+C is "Copy for draw.io" since spec 0003 FR-7.

## Out of scope for this plan
- Paste into the editor, Cut, Duplicate, Delete (spec non-goals; Cmd+V/X/D stay swallowed).
- Other draw.io hosts, `.drawio` files, copy as image.
- Placing the paste at a given point in draw.io.
