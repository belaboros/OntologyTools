# ADR-1020: Take the canvas and the edge routes from the DiagramLayout npm packages

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-22
- **Related:** spec 0025, idea 0025 (Q1, Q2), [plan 0025](../../specs/0025-npm-diagram-components/plan.md); supersedes [ADR-1011](1011-line-shape-in-the-route-invariant.md); replaces the rendering, gesture and routing parts of [ADR-1002](1002-own-svg-renderer-and-layout-model-with-elk.md), [ADR-1005](1005-drawio-interaction-parity-by-reimplementation.md) and [ADR-1019](1019-placed-ends-fixed-to-the-outline.md)

## Context
DiagramLayout started from a copy of this app's canvas and routing code and publishes it on npm as `@diagram-layout/diagram-editor` and `@diagram-layout/edge-layouter`. Since then every fix has to be made twice. This app also carries an orthogonal router that no shipped design guide uses. Undo in this app restores more than one diagram: frame and grid choices, and the layouts of several levels. The layout files store whole units and must open unchanged.

## Decision
We will:
- use both packages from the npm registry, pinned to the same exact version and raised together;
- keep the app's own `Layout` as the model for files, undo, levels and merging. Only `diagram-view` converts: `to-diagram.ts` makes the package's neutral `Diagram` from the visible graph, the layout and the guide, and `from-diagram.ts` turns an edit back into a `Layout`. The package's `Editor` with its toolbar and history is not used;
- route every arrow with `edge-layouter` and the algorithm `center-to-center`. `layout/routing.ts` is the only file of layout-editing that calls it. It rounds routes to whole units, and keeps a saved route while it is still settled (`isSettled`). All lines are straight; the orthogonal router, segment dragging and the guide key `lineShape` are removed;
- keep ELK, for positions only. The packages don't place shapes;
- keep the app's own draw.io export, because it writes IRI, kind and level.

What stays from the older ADRs: the pure `Layout` model of ADR-1002, the draw.io reference of ADR-1005 as the description of the gestures and its scenario test, and the side and fraction of a placed end of ADR-1019.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| The package's whole `Editor` | Least code here | Its undo knows one diagram, not frame choices or other levels; its export has no IRIs | Breaks undo and Copy for draw.io |
| `Diagram` as the app's only model | No conversion | Texts and looks would have to be kept out of files, history and merging | Much larger change without a benefit for the user |
| Copy the package's code, or a git link | Can be changed here | The second copy is the problem to solve | Fails FR-1 |

## Consequences
- **Positive:** one place to fix drawing, gestures and routing; about 2,200 lines of source code fewer in this app; new routing algorithms become available by a version update.
- **Negative / trade-offs:** the behaviour of the canvas follows the package. Spec 0025 lists what was lost with version 0.2.0 (clickable dots, IRI tooltips, some bend points, four Alt gestures). A missing gesture now needs a DiagramLayout release.
- **Negative / trade-offs:** some guide values no longer change the canvas (arrow size, label halo and hollow arrowhead fill, frame label inset, selection width, snap grid, loop gap); `design-guides/variant-b.yaml` says so at each value.
- **Follow-up:** when the package handles the `contextmenu` event of a right-button pan itself, remove the handler in `DiagramView.tsx`.
