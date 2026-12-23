# ADR-1007: Store frame boxes in a `frames` section of layout file format v2, and still read v1

- **Status:** superseded by [ADR-1012](1012-layout-file-format-v3-with-frame-choices.md)
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-11-30
- **Related:** spec 0006 (FR-12, AC-12), plan 0006; [ADR-1008](1008-frames-in-the-visible-graph-and-the-layout.md); restates and, once accepted, supersedes [ADR-1004](1004-layout-file-per-visibility-level.md)

## Context
The editor saves one layout file per visibility level, `<name>.owl.ttl.L<n>.json` (ADR-1004), in format v1: `nodes` maps each shape's IRI to its box, `edges` maps each edge key to its route. Spec 0006 draws some elements as **frames**: a rounded rectangle around the shapes that belong to it, with its own position and a size the user can change. A frame is keyed by its owner's IRI, the same key the owner had as a plain shape.

So one IRI can be a 120 × 32 node box at one moment and a 400 × 200 frame box the next: when the author adds or removes `drawAs` in the Turtle, when the user opens an older file, or when the same element is a frame at level 3 and a plain shape at level 2. If the file did not say which kind of box an entry is, the editor would take a node box as a frame (a frame squeezed to node size around members that lie outside it) or the other way round (a shape blown up to frame size). Spec 0006 asks for a new format version, for files of the current version to keep opening, and for frames missing from a file to be placed as new elements.

## Decision
We will keep everything ADR-1004 decided (one file per level, server-computed paths, derivation from the nearest level, atomic per-level saving, merging by key) and change only the content:

- **Format v2:** `{ "format": "ontology-diagram-editor/layout", "version": 2, "nodes": { <IRI>: {x, y, w, h} }, "frames": { <owner IRI>: {x, y, w, h} }, "edges": { <edge key>: { points, label? } } }`. `nodes` holds only plain shapes and `frames` only frame boxes. `frames` is always written, as `{}` when there are none. Sorted keys, integer coordinates, 2-space indent, trailing newline, as in v1.
- **Reading:** `parseLayout` accepts version 1 (read as v2 with no frames) and version 2. Any other version, an unknown format, invalid JSON or invalid entries are reported for the level and ignored, as before.
- **In memory:** a frame's box stays in `Layout.nodes` under its owner's key, so routes, hit tests, snapping and export find every box in one place. A new optional `Layout.frames` lists, sorted, the keys whose box is a frame box. `serializeLayout` splits on that list, so turning a layout into text still needs no graph.
- **Merging:** an entry is kept only if its kind matches what the element is at that level now (a frame in the visible graph and listed in `frames`, or neither). Otherwise it counts as removed and the element is placed as new (a frame fitted around its members). So a v1 file opens with its plain shapes kept and its frames placed as new elements.
- **Writing:** a level is always written as v2. Opening a v1 file without frames does not mark the level unsaved: the saved baseline is the file re-serialised as v2. The first save after any change upgrades the file.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Keep v1, put frame boxes in `nodes` | No format change | A node box and a frame box can't be told apart: older files and `drawAs` changes give wrong boxes | Spec FR-12; see Context |
| v2 with a `frames: [keys]` list beside `nodes` | One box map, like in memory | A frame box in `nodes` looks like a node box to anyone reading the file; mistakes are easy | A separate object is explicit and diffs per entry |
| Separate `Layout.frames: Record<key, Box>` in memory too | Mirrors the file | Every box lookup (routes, moves, hits, snapping, export, viewport) needs a two-map lookup | The key list keeps one box map |
| Upgrade every v1 file on open (mark unsaved) | Files converge fast | Every existing layout shows unsaved changes it doesn't have | Unsaved must mean the user changed something |

## Consequences
- **Positive:** old files keep opening; a change of `drawAs` merges like any other change (n new, m removed); the file says plainly which boxes are frames.
- **Negative / trade-offs:** an owner that switches kind loses its old position (placed as new); a v2 file can't be read by a pre-0006 editor (it reports "unknown version 2" and auto-lays out that level).
- **Follow-up:** `document-codec` (`LAYOUT_VERSION = 2`, `parseLayout`, `serializeLayout`, baseline, derive, merge), `diagram-model` (`Layout.frames`), the app `architecture.md` and `components.json` (responsibility of document-codec), app ADR index. When accepted, ADR-1004's status becomes "superseded by ADR-1007". Tests in `test/unit/codec/layout-file.test.ts`, `levels.test.ts` and `merge.test.ts`.
