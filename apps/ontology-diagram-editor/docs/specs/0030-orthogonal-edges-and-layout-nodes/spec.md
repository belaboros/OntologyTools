# Spec 0030 · Orthogonal edges and Layout Nodes

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0030-orthogonal-edges-and-layout-nodes](../../../../../docs/ideas/0030-orthogonal-edges-and-layout-nodes.md)
- **Last updated:** 2026-12-23

## Problem
DiagramLayout can route arrows with right angles ("Orthogonal" in Layout Edges) and place all shapes with such arrows ("Layout Nodes"). This app has neither.

## Goals
- Both features work as in DiagramLayout, with the same names, options and results.
- Their right-angled arrows survive saving, and stay right-angled when the app itself changes a frame or grid.

## Non-goals
- Replacing Auto-layout: it stays as it is, with straight arrows.
- Remembering the chosen algorithm and options after the page is closed (as in spec 0028).
- Bend points that the user can move.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | Layout Edges also offers "Orthogonal". It routes the arrows around the shapes with horizontal and vertical lines and rounded bends. Center-to-center stays the first choice. | must |
| FR-2 | The toolbar has the split button "Layout Nodes" before Layout Edges. "▾" lists the options Direction, Edges, Frame content and Grid content, with the choices and defaults of DiagramLayout. The list stays open when an option is chosen, and choosing one changes no shape. | must |
| FR-3 | The button places all shapes of the shown level and gives every arrow outside the frames that stay as they are a right-angled route, as DiagramLayout does. It is one undo step, and the diagram is fitted to the pane. | must |
| FR-4 | After Layout Nodes, "Orthogonal" is the chosen algorithm, so arrows stay right-angled when a shape is dragged. The option Edges decides whether the bends of new right-angled routes are rounded or sharp. | must |
| FR-5 | With Grid content "Re-layout", a new order of columns and rows is kept as if the user had moved them, if the grid was made at the shown level. A grid made at another level keeps its order. | must |
| FR-6 | The layout file keeps which arrows are right-angled and whether their bends are rounded. Files of earlier versions still open. | must |
| FR-7 | When the app routes a right-angled arrow again (a frame or grid changes, a chosen end is reset, the ontology changes), it stays right-angled. New arrows and those of Auto-layout are straight. | must |
| FR-8 | Export SVG and Copy for draw.io show rounded bends. | must |

## Acceptance criteria
- [x] AC-1 (FR-1): the list shows the three algorithms; "Orthogonal" gives only horizontal and vertical lines, equal to the package's `layOutAll` in whole units, with rounded bends.
- [x] AC-2 (FR-2): the option list has the four groups, their first choices marked; choosing one marks it, keeps the list open and leaves the diagram as it is; the arrow keys move in it, and Escape or a press elsewhere closes it.
- [x] AC-3 (FR-3, FR-4): Layout Nodes gives the package's result in whole units, with right-angled arrows; one Undo brings everything back; "Orthogonal" is chosen afterwards.
- [x] AC-4 (FR-4): with "sharp bends" neither Layout Nodes nor a later Layout Edges gives rounded bends.
- [x] AC-5 (FR-5): a new order of columns and rows is stored for a grid of the shown level, undone together with the layout; a grid of another level keeps its order, and its arrows end at its bars.
- [x] AC-6 (FR-6): a saved result is the same after opening, with nothing unsaved; version 1 to 6 files still open.
- [x] AC-7 (FR-7): after converting a shape to a frame, the right-angled arrows at it are right-angled still, and the other arrows straight.
- [x] AC-8 (FR-8): the copy for draw.io has rounded connectors for rounded arrows only.
- [x] AC-9 (FR-3): an edit made while Layout Nodes runs is kept, and the result of Layout Nodes is dropped. If the layout fails, the diagram stays and a banner says why.

## Edge cases and failure modes
- No diagram: both buttons are disabled.
- Layout Nodes is pressed again while it runs: the second press does nothing.
- An older version of the app reports an unknown version for a new file and leaves it alone.

## Open questions
_None._
