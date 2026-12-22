# Plan 0025 · Use the diagram editor and edge layouter from npm

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-22

## Approach
The app keeps its own `Layout` (the saved file, undo, levels, frame choices). `diagram-view` turns the visible graph, its layout and the design guide into the package's neutral `Diagram`, shows it with `DiagramEditor`, and turns each edit back into a `Layout`. `layout-editing` keeps what the package can't know (frame and grid sizes for reframing and new elements) and gets every route from `edge-layouter`. See [ADR-1020](../../architecture/adr/1020-canvas-and-edge-routes-from-the-npm-packages.md).

## Alternatives considered
- The package's whole `Editor` with toolbar and history: its undo knows one diagram, while the app's undo also restores frame choices and other levels.
- Replacing `Layout` by `Diagram` everywhere: looks and texts would have to be kept out of the file, history and merge; a much larger change without a benefit to the user.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/ui/diagram/to-diagram.ts` | new | Layout and guide to `Diagram`: roles, looks, texts, sizes of frames and grids |
| `src/ui/diagram/from-diagram.ts` | new | An edit of the package back into a `Layout`, in whole units |
| `src/ui/diagram/DiagramView.tsx` | rewritten | `DiagramEditor` with the app's selection, colours and extra keys |
| `src/ui/diagram/keys.ts`, `selection.ts`, `viewport.ts`, `export.ts` | reduced | Only what the package doesn't do |
| `src/ui/diagram/` gestures, snapping, wheel, shapes, styles | deleted | |
| `src/layout/routing.ts` | new | The only caller of `edge-layouter`: new routes, fitted routes, settled check, reset |
| `src/layout/` straight, orthogonal, detour, segment, end and label edits, `resizeFrame` | deleted | |
| `src/autolayout/elk.ts` | changed | ELK for positions only |
| `src/guide/schema.ts`, `design-guides/variant-b.yaml` | changed | No `lineShape` |

## Data and interfaces
- **Whole units.** `edge-layouter` rounds to 0.01; layout files store whole units (format v6, unchanged). Routes are rounded when they enter a `Layout`, so memory and file agree. AC-4 compares after this rounding.
- **Settled routes.** A saved route stays if its ends are within 1.5 units of the drawn outline or on the box border (older files), and no end runs through its own shape. A placed end must be within 1.5 units of its place.
- **Parallel arrows.** `edge-layouter` spreads only the arrows it routes in one call. A new arrow beside kept ones takes the first lane it offers that no kept arrow uses, so kept arrows don't move (spec 0016 FR-7).
- **Bend points.** The app's own changes (a frame that grows, a longer label) keep them with `attachEnds`; a drag follows the package (accepted difference).

## Architecture impact
- **System level:** none. No library, dataset or base variable changes.
- **App level:** no component added or removed, no new dependency between components; new responsibilities of layout-editing, auto-layout and diagram-view.
- **ADRs:** ontology-diagram-editor/ADR-1020, supersedes ADR-1011.
- **App environment variables:** none. **New languages:** none.

## Verification map
| Acceptance criterion | How it is verified |
|----------------------|--------------------|
| AC-1 | `test/unit/packages.test.ts`; `npm ci` and `npm run build` |
| AC-2 | `test/unit/diagram-view/edits.test.tsx`, `guide-look.test.tsx`, `grid.test.tsx`, `grid-headings.test.tsx` |
| AC-3 | `test/e2e/edit.spec.ts`, `frames.spec.ts`, `grid.spec.ts`, `connection-points.spec.ts`; `test/unit/diagram-view/edits.test.tsx` |
| AC-4 | `test/unit/layout/routing.test.ts`, `test/unit/autolayout/full-layout.test.ts`, `test/unit/session/connections.test.ts`, `test/unit/autolayout/edge-layouter-routes.test.ts` |
| AC-5 | `test/unit/session/connections.test.ts`, `test/e2e/connection-points.spec.ts` |
| AC-6 | `test/unit/guide/load.test.ts`, `guide-startup.test.ts`, `no-orthogonal.test.ts` |
| AC-7 | `test/unit/autolayout/full-layout.test.ts` |
| AC-8 | `test/unit/codec/old-versions.test.ts`, `committed-layouts.test.ts` |
| AC-9 | `test/unit/shell/`, `test/unit/diagram-view/keys.test.tsx`, `export.test.tsx`, `test/unit/drawio/` |
| AC-10 | the gate; `test/unit/packages.test.ts` |
| Edge case "`edge-layouter` rejects an input" | `test/unit/shell/routing-refused.test.tsx` |
| AC-11 | `test/e2e/perf.spec.ts`; `npm run e2e -- --project=all` |

## Risks and mitigations
- A drag makes a new `Diagram` on each pointer move → the package edits its own diagram during the drag; the conversion runs once per edit. Checked by the performance tests.
- `DiagramEditor` is at version 0.x → exact versions, both raised together.

## Out of scope for this plan
- Bringing back the accepted differences through DiagramLayout releases.
