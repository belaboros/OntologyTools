# ADR-0002: Own the layout model and SVG renderer; use ELK.js only to compute auto-layouts

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-11-29
- **Related:** spec 0001 (FR-10 – FR-16, FR-23, FR-24), idea 0001 Q7, Q10, Q16, Q19; ADR-0001

## Context
Users auto-layout the diagram, then drag nodes, orthogonal edge segments and edge labels, undo any of it, save it, and must get exactly the same picture back. Diagram libraries (JointJS, maxGraph, React Flow) provide dragging, but keep their own model and routing, which we would have to map to and from our layout file and bend to the spec's orthogonal-segment and label-anchor rules. Auto-layout with orthogonal routing and label placement is hard to write well.

## Decision
We will keep our **own layout model** (node boxes, orthogonal routes as point lists, label offsets relative to the route's midpoint, keyed by IRI) as plain immutable data, with every edit a pure function `Layout → Layout`. We will **render it ourselves as SVG** with Preact, including drag gestures, zoom/pan and SVG export. **ELK.js** (layered algorithm, orthogonal edge routing, edge-label placement), run in a Web Worker in the browser, computes full auto-layouts; new elements in an existing layout are placed by a small local placer and router of our own, so nothing else moves. Undo/redo is a stack of layout snapshots.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| JointJS core + ELK | Segment, vertex and label tools | Its model ≠ our file; adapting orthogonal behaviour | User chose own renderer (Q19) |
| maxGraph + ELK | Mature editing | Large API, heavyweight model | Same |
| Dagre for auto-layout | Small, simple | No orthogonal routing, weak labels | FR-10 needs orthogonal routes |
| Undo as inverse commands | Less memory | Every command needs a correct inverse | Snapshots are tiny at ~200 elements |

## Consequences
- **Positive:** the model is the file format, so restore is exact; all geometry rules are unit-testable; SVG export is the rendered SVG.
- **Negative / trade-offs:** we write and maintain the drag and routing code; ELK (EPL-2.0) is a sizeable dependency.
- **Follow-up:** components `diagram-model`, `layout-editing`, `auto-layout`, `diagram-view` in the app's `components.json` and `architecture.md`.
