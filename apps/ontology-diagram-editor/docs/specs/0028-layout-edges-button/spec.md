# Spec 0028 · Layout Edges button with both center-to-center algorithms

- **Status:** draft (built directly from the request, for the user to try; not reviewed yet)
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0028-layout-edges-button](../../../../../docs/ideas/0028-layout-edges-button.md)
- **Last updated:** 2026-12-22

## Problem
DiagramLayout has a button that routes all arrows again, with a choice of algorithm. This app uses the same packages but only offers Auto-layout, which also moves the shapes.

## Goals
- Route all arrows of the shown level again without moving a shape.
- Choose between "Center-to-center" and "Center-to-center improved".

## Non-goals
- A new algorithm or a new version of the npm packages; 0.2.0 has both.
- Another algorithm for Auto-layout and for frame and grid changes: they stay center-to-center (spec 0025 FR-4).
- Remembering the choice after the page is closed.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | The toolbar has the split button "Layout Edges": the button uses the chosen algorithm, "▾" lists the algorithms of `edge-layouter`. Center-to-center is chosen at the start. | must |
| FR-2 | The button, or choosing an algorithm, gives every arrow of the shown level a new route, as Layout Edges in DiagramLayout does: bend points and placed ends go, arrows inside a frame stay as they are, and no shape moves. | must |
| FR-3 | It is one undo step. | must |
| FR-4 | Dragging a shape routes its arrows with the chosen algorithm. | must |
| FR-5 | The routes are saved in the layout file and stay when it is opened again. | must |

## Acceptance criteria
- [x] AC-1 (FR-1): the list shows both algorithms with center-to-center marked; the arrow keys move in it, and Escape or a press elsewhere closes it.
- [x] AC-2 (FR-2): the routes equal the package's `layOutAll`, in whole units.
- [x] AC-3 (FR-1, FR-3): one Undo brings back the routes from before; the button repeats the algorithm chosen last.
- [x] AC-4 (FR-4): after a drag, the routes differ by the chosen algorithm.
- [x] AC-5 (FR-5): saved routes are the same after opening, with nothing unsaved.

## Edge cases and failure modes
- No diagram: the button is disabled.
- `edge-layouter` rejects an input: the layout stays and a banner says why, as for every other change.

## Open questions
_None._
