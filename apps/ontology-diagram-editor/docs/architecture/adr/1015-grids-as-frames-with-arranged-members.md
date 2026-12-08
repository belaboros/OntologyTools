# ADR-1015: Treat a crossing grid as a frame whose members are chosen by class and arranged by one function, and settle grids together with frames

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-07
- **Related:** spec 0021 (FR-5, FR-6, FR-8 – FR-13), plan 0021; [ADR-1014](1014-layout-file-format-v4-with-grids.md); extends [ADR-1008](1008-frames-in-the-visible-graph-and-the-layout.md) and [ADR-1013](1013-frames-from-the-users-choices-settled-across-levels.md), which both stay in force

## Context
A crossing grid draws one whole (the owner) as a frame, in which the parts of one class are columns and the parts of another class are rows (the bars). Where a row and a column are linked, a dot marks their crossing.

In many ways a grid is a frame: the owner's box is the outline, the bars move with it, the arrows between owner and bars are hidden, it can be inside another frame, and it applies at every more detailed level. All of that exists, and every consumer reads it from the frame tree of `visibleGraph`.

In three ways it is not:

- Its members follow from two classes and the ontology, not from ticks.
- Members have no free position. Their boxes are always a function of the grid's box.
- Grids and frames can claim the same shape, within a level and across levels.

## Decision
- **A grid is a `Frame` with a `grid` part.** In the frame tree its `members` are the bars, and `grid` holds the two classes, the ordered columns and rows, and the crossings with their links. Moving, snapping, nesting, hiding the links to the owner, drawing order and draw.io containers therefore work through the code that frames use. Code that treats the two differently asks for `frame.grid`.
- **One function arranges the bars.** `arrangeBars` in layout-editing computes all bar boxes from the grid's box, the order and the measured name widths. `growFrames` and `resizeFrame` call it, and nothing else sets a bar's box. A bar that is asked to move stands for its grid, which `withDescendants` resolves in one place, so drag, snapping and arrow keys behave the same.
- **Grids are settled with the frames.** `LevelFrames` gets an optional `grids`, and `settleFrames` stays the one place with the rules. It goes from level 1 to 4, and in a level it settles frames, then members, then grids in `rank` order. A dropped grid has the same reasons as a dropped frame (`stale`, `conflict`, `redundant`), so undo, messages and the removed count work unchanged.
- **Claims decide who gets a part.** A settled grid claims every part of its two classes that is linked to it at any level from its own up, unless the part is a frame, a grid, or a member of a frame at the same or a less detailed level, or is claimed by an earlier grid. What a more detailed level says against a claim is dropped as a conflict. The bars at a level are the claimed parts that are visible and linked there. A claim is computed, never stored.
- **`visibleGraph` also hides** the "a" arrow of a bar to the class of its direction, and the links shown by a dot. Nothing else filters them.
- **Auto-layout sees one block.** A grid is an ELK leaf with its current size, and an arrow at a bar is laid out as if it ended at the grid. Afterwards the bars are arranged and these arrows get a route to the bar itself.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| A separate list `VisibleGraph.grids` beside the frame tree | Frame code untouched | Moving, snapping, nesting, growing of outer frames, drawing order, copying and undo would each need a second path | Same behaviour written twice |
| Draw the grid as one node and the bars only as decoration | Auto-layout and moves need no change | Arrows could not attach to a bar, and a bar could not be selected | Fails FR-6 and FR-10 |
| Store the bars as ticked members, with a class only as a filter for the panel | No claims; the rules of ADR-1013 are enough | A new part would stay outside until the user ticks it | Fails FR-8 |
| A second settling function for grids | `settleFrames` stays small | Frames and grids can contradict each other in both directions across levels, so neither can be settled first | The rules must run level by level for both |
| Let a bar keep its own box and correct it after each edit | No arranging step in growing and resizing | Every edit must remember the correction; a missed one shows bars out of line | One function that always computes the boxes can't be out of line |

## Consequences
- **Positive:** few changes in the code that uses frames; the crossings can't come out of line; frames and grids share undo, messages and level rules.
- **Negative / trade-offs:** "frame" in the code now means "frame or grid", and code that means only one of them must say so. Settling needs the whole graph of level 4 to compute claims. A part linked to two grids at different levels belongs to the same grid at every level.
- **Follow-up:** diagram-model (`grids.ts`, `claims.ts`, `frame-choices.ts`, `frames.ts`, `levels.ts`), layout-editing (`grids.ts`, `frames.ts`), auto-layout, session, diagram-view, drawio-export; responsibilities in `components.json`, "Frames" flow in `architecture.md`, app `CLAUDE.md`.
