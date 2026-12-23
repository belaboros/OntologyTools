# Spec 0025 · Use the diagram editor and edge layouter from npm

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0025-npm-diagram-components](../../../../../docs/ideas/0025-npm-diagram-components.md)
- **Last updated:** 2026-12-22
- **Changes:** [spec 0002](../0002-diagram-editor-visibility-levels-and-layout/spec.md) AC-24 (four Alt gestures of the draw.io scenarios), [spec 0007](../0007-diagram-design-guides/spec.md) FR-6 (no more choice of line shape), [spec 0021](../0021-crossing-grid-dual-view/spec.md) FR-5 (how a dot is selected), [spec 0023](../0023-movable-edge-connection-points/spec.md) FR-7 (orthogonal arrows) and the bend points in its FR-8 and FR-9.

## Problem
The code that draws and edits diagrams exists twice. DiagramLayout started from a copy of this app's code (commit `9c1f0ad`), improved it, and publishes it on npm as `@diagram-layout/diagram-editor` and `@diagram-layout/edge-layouter` (0.2.0 on 2026-12-22). This app still has its own canvas, gestures and edge routing. Each fix has to be made twice, and this app can't use the new layout algorithms. It also carries an orthogonal line router that no shipped design guide uses.

## Goals
- The diagram pane is the `DiagramEditor` component from npm, and arrows are routed by `edge-layouter` from npm.
- The app's own canvas, gesture and edge routing code is deleted, not kept beside the packages.
- Orthogonal lines are gone from the app: code, design guide setting and tests.
- Everything specific to ontologies works as before: levels, frames, grids, the details and source panes, and saved layouts.

## Non-goals
- Removing ELK. The npm packages route arrows but don't place shapes, so Auto-layout still uses ELK to place shapes.
- The package's own toolbar, menus and undo history. The app's undo also restores frame and grid choices across levels, which the package doesn't know.
- The package's "Copy for Draw.io". It writes no IRI, kind and level data, which spec 0003 FR-13 requires, so the app keeps its own export.
- A menu to choose the layout algorithm.
- Changes to DiagramLayout or to the committed layout files under `data/`.

## Users and scenarios
1. As an ontology author, I open, arrange and save my diagrams as before, with the same shapes, colours, frames and grids.
2. As the maintainer, I fix a drawing or layout bug once in DiagramLayout and get it here with a version update.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | **From npm.** The app depends on `@diagram-layout/diagram-editor` and `@diagram-layout/edge-layouter` from the public npm registry, both pinned to the same exact version. No copy, git link or local path is used. | must |
| FR-2 | **Canvas.** The diagram pane shows the shown level with the package's `DiagramEditor`. Shapes, frames, grids, bars, headings, dots, arrows and labels keep their position, size, text and colours from the design guide. | must |
| FR-3 | **Editing.** Selecting, moving, nudging, resizing frames and grids, moving labels and arrow ends, zoom, pan and Escape work through the package. Each edit is one undo step of the app and marks only the shown level as unsaved. | must |
| FR-4 | **Routing.** Every new arrow route comes from `edge-layouter` with the algorithm `center-to-center`: straight lines, as today. This covers Auto-layout, new elements, changed frames and grids, moves, and "Reset connection points". Placed ends stay as spec 0023 describes. | must |
| FR-5 | **Orthogonal lines removed.** The orthogonal router, segment dragging and the design guide key `lineShape` are gone. A guide that still has the key is refused at start-up with an error naming the file and the key, like any unknown key. | must |
| FR-6 | **Auto-layout.** ELK still places the shapes. Its arrow routes are not used. | must |
| FR-7 | **Saved layouts.** Layout files of versions 1 to 6 still open. Opening one changes no shape position or route that is still valid, and does not mark a level as unsaved. | must |
| FR-8 | **App commands.** Cmd/Ctrl+C (Copy for draw.io), Save, Undo, Redo, Fit, zoom buttons, selecting from the source pane, and Export SVG keep working. Export SVG contains no selection marks or grid lines. | must |
| FR-9 | **No duplicates left.** App code and dependencies that nothing uses after the switch are deleted, and the architecture documents say what comes from npm. | must |

## Accepted differences
These follow from package version 0.2.0. Each can come back later through a DiagramLayout release.

| Today | After the switch |
|-------|------------------|
| Clicking a dot of a crossing grid shows its links | The dot can't be clicked; its links are reached through the grid's section in the details panel |
| Hovering a shape or arrow shows its IRI as a tooltip | No tooltip; the details panel shows the IRI after a click |
| Bend points of an arrow stay when one of its shapes moves | They stay only for arrows inside a frame; other arrows become straight. Three arrows in the committed layouts have bend points |
| The guide sets the snap grid, line widths of the selection and any font weight | The package fixes the grid at 10 and the selection line at 2.5, which are the shipped guide's values, and knows only normal and bold text |
| The guide sets the arrowhead size, the width and colour of the outline behind arrow labels, the fill of hollow arrowheads, the distance of a frame's label from its border, and how far a self-loop reaches out | The package fixes them for the canvas. The shipped guide looks the same; another guide would not change them. Copy for draw.io still uses all but the outline width and the loop |
| Alt+rubberband also selects shapes it only touches (scenario S6) | Alt makes no difference: only shapes fully inside are selected |
| Alt+drag that starts on a shape draws a rubberband (S7) | It moves the shape, without snapping |
| Alt+Shift+drag from empty canvas moves the selection (S37) | It draws a rubberband |
| Alt+click selects the shape behind the clicked one (S44) | It selects the shape in front |
| The outline of a selected column bar is drawn over the rows | It is drawn under the rows |

## Apps and shared data affected
This app only. No library, dataset contract or base environment variable changes. `data/` is read by the tests and not changed.

## Non-functional requirements
- **Privacy:** no network calls beyond localhost at runtime, as today.
- **Speed:** the existing budgets for opening, dragging and zooming the 200-element fixture still hold.
- **Browsers:** Chromium and WebKit, as today.

## Acceptance criteria
- [x] AC-1 (FR-1): `package-lock.json` resolves both packages from `registry.npmjs.org` at one version, and a clean `npm ci` followed by the app's build succeeds.
- [x] AC-2 (FR-2): For each committed ontology and each level, every visible shape and arrow is drawn once, with the box of its layout and the colours of the guide.
- [x] AC-3 (FR-3): End-to-end tests move a shape, a multiple selection and a frame, resize a frame and a grid, and move a label and an arrow end. Each is undone by one undo and marks only the shown level.
- [x] AC-4 (FR-4): For the same boxes, the app's route of an arrow without placed ends equals the result of `layoutEdges` with `center-to-center`, after Auto-layout, after a frame change and after a reset.
- [x] AC-5 (FR-4): An end placed at 25% of a side is still there after either shape moved and after saving and reopening.
- [x] AC-6 (FR-5): A guide with `lineShape` stops the start with exit code 78 and a message naming the key. No source file or shipped guide of the app contains an orthogonal line shape.
- [x] AC-7 (FR-6): Auto-layout of the 200-element fixture gives no overlapping shapes, and all its routes come from `edge-layouter`.
- [x] AC-8 (FR-7): Opening the committed layout files, and fixtures of versions 1 to 6, keeps all boxes and all still valid routes, and marks a level as unsaved only where the app did so before this change (a saved box or arrow that no longer fits the ontology).
- [x] AC-9 (FR-8): Tests cover each command of FR-8; the copied draw.io XML still carries `iri`, `kind` and `level`.
- [x] AC-10 (FR-9): `src/ui/diagram/` contains no gesture, snapping or SVG shape code, and lint, type check, boundaries and unit tests pass.
- [ ] AC-11 (Speed, browsers): The performance tests pass with unchanged budgets, and the end-to-end tests pass in Chromium and WebKit. _Open (2026-12-22): not run in WebKit yet. On the slow Linux machine used for the build, the two 3 s tests failed or passed by chance with the old and the new code alike._

## Edge cases and failure modes
- A saved arrow whose route is no longer valid gets a new route, as today.
- A level with nothing to draw shows today's message instead of an empty canvas.
- A file that is not valid Turtle shows the parse error, as today.
- `edge-layouter` rejects an input: the app keeps the layout it had and shows an error banner.

## Open questions
_None. The spec and its accepted differences were approved on 2026-12-22 (idea Q1; the four Alt gestures: Q2)._
