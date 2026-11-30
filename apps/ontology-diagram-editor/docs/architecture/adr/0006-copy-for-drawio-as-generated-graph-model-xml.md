# ADR-0006: Copy for draw.io by generating draw.io graph-model XML in a new drawio-export component and writing it as plain text with the Clipboard API

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-11-30
- **Related:** spec 0003 (FR-9 – FR-14, FR-16), idea 0003 Q4, Q5, Q8; plan 0003; [drawio-paste-reference.md](../../specs/0003-copy-paste-diagram-into-drawio/drawio-paste-reference.md); [ADR-0002](0002-own-svg-renderer-and-layout-model-with-elk.md), [ADR-0005](0005-drawio-interaction-parity-by-reimplementation.md)

## Context
Spec 0003 asks that the picture in the editor can be copied and pasted into the draw.io desktop app as native, editable shapes and connectors, with the exact layout, a similar look, and the ontology IRIs as draw.io data. The editor has its own layout model and SVG renderer (ADR-0002); draw.io uses the mxGraph model. Something has to translate one into the other, and something has to put the result on the system clipboard in a form draw.io's paste handler accepts. The editor runs in Chrome and Safari on localhost; nothing may leave the machine. The existing SVG export (spec 0001 FR-24) pastes into draw.io only as one picture.

## Decision
- **Format:** we write the copied part as the XML text of one `<mxGraphModel>` (draw.io's own clipboard format: what its native-clipboard copy writes and its paste handler accepts), for the draw.io desktop app v32.7.4. Each shape is an `<object>` vertex with the data properties `iri`, `kind`, `level`; each edge an `<object>` connector with `source`/`target` set, fixed exit/entry points, the inner route points as waypoints and `edgeStyle=orthogonalEdgeStyle`; an edge label is a child `edgeLabel` cell. The exact mapping lives in `drawio-paste-reference.md`.
- **Where:** a new app component **drawio-export** (`src/drawio/`) turns a set of visible shapes and edges with their layout into that XML. It is pure (no DOM, no clipboard), depends only on `diagram-model` and `layout-editing`, and is used by `app-shell`. What to copy (selection rules FR-2 – FR-5) is a pure query in `session`, which owns the selection.
- **Clipboard:** `app-shell` writes the text with `navigator.clipboard.writeText` from the click or keydown handler, for both the button and Ctrl/Cmd+C, and reports a refused write as an error.
- **No new dependency:** the XML is built with a small string writer that escapes attribute values; no mxGraph/maxGraph library.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Put the conversion into diagram-view, next to the SVG export | No new component | diagram-view renders and handles gestures; it would gain a second, unrelated reason to change, and the conversion needs no DOM | Lower cohesion |
| Convert the rendered SVG DOM to draw.io | Uses exactly what is drawn | Needs a DOM (no Node unit tests), loses kinds and IRIs, reverse-engineers routes from path strings | Fragile; the layout model already has every value |
| Use maxGraph (draw.io's engine) to build and encode the model | Exact draw.io encoding | A large new dependency for writing ~30 lines of XML; still needs our own mapping | Cost far above gain |
| `copy` event with `clipboardData.setData` (or `execCommand('copy')`) | Works without the async Clipboard API, also in insecure contexts | Only inside a copy event: the button would need `execCommand`, which is deprecated; two code paths | One path with `writeText` is simpler; the app always runs on `127.0.0.1`, a secure context |
| Also write `text/html` / an image (`ClipboardItem`) | Richer paste into other apps | Other targets are non-goals (spec Q5); draw.io prefers `text/html` and would parse our HTML instead | Not needed; risk of a worse paste |
| URL-encode the XML (draw.io's older textarea copy) | Accepted by draw.io too | Unreadable when pasted elsewhere; draw.io's current native copy writes plain XML | No benefit for the target |
| `edgeStyle=none` (straight segments through waypoints) | Same exact route on paste | Moving a shape in draw.io makes the end segments diagonal | Orthogonal style draws the same route (checked with the CLI) and stays orthogonal |

## Consequences
- **Positive:** the conversion is a pure, deterministic function tested in Node; the format is pinned to one draw.io version and written down; no new dependency; nothing leaves localhost.
- **Negative / trade-offs:** the style table duplicates the editor's colours (a unit test keeps them in step); a later draw.io release may change its paste handling, which is only noticed by the CLI test and the manual check; if the browser refuses clipboard access there is no fallback.
- **Follow-up:** app `components.json` and `architecture.md`: new component `drawio-export`, new dependency `app-shell → drawio-export`, a "Copy for draw.io" runtime flow; app-shell and diagram-view responsibilities mention the copy command. Tests: `test/unit/drawio/*`, `test/e2e/copy.spec.ts`, `test/e2e/drawio-cli.spec.ts`.
