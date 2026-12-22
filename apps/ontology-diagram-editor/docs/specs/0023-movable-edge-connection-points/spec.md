# Spec 0023 · Movable connection points of arrows

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0023-movable-edge-connection-points](../../../../../docs/ideas/0023-movable-edge-connection-points.md)
- **Last updated:** 2026-12-08
- **Builds on:** [spec 0002](../0002-diagram-editor-visibility-levels-and-layout/spec.md) and [spec 0007](../0007-diagram-design-guides/spec.md). It replaces "Dragging an end does nothing" in spec 0002 (exception X-2, and that gesture in AC-25): an end can now be moved, but only on its own shape. It limits the centre-line rule of spec 0007 FR-6 to arrows without placed ends.
- **Partly replaced by:** [spec 0025](../0025-npm-diagram-components/spec.md). Orthogonal arrows no longer exist (FR-7), and bend points stay only for arrows inside a frame when a shape moves (FR-8, FR-9).

## Problem
The editor decides where an arrow touches its source and target shapes. Straight arrows always aim at the centres of the two shapes. Where several arrows meet at one shape, they crowd together, cross each other or run through other shapes. The author can only move whole shapes to fix that, which often makes another part of the diagram worse.

## Goals
- The author decides where an arrow leaves its source and where it reaches its target.
- That choice lasts: it survives moving shapes, saving and reopening.
- Arrows the author never touched behave as today.

## Non-goals
- Connecting an arrow to another shape. The ontology decides what an arrow connects.
- Adding, moving or removing bend points on straight arrows (idea Q4).
- A better automatic choice of connection points, for example spreading arrows along a side.
- Keeping placed ends through auto-layout (idea Q5).
- Copying placed ends to other visibility levels (idea Q7).
- Fixing the segment drag in WebKit (idea 0018; Q11).
- Changing any saved layout file, including those of ACME B (idea Q12).

## Users and scenarios
1. As an ontology author, I drag the end of an arrow from the crowded left side of a shape to its top, so that it no longer crosses two other arrows.
2. As an ontology author, I place three arrows at the quarter points and the middle of one side, so that they arrive evenly spaced.
3. As an ontology author, I move a shape later, and its arrows still leave from the sides I chose.
4. As an ontology author, I don't like my choice any more and let the editor choose again.

## Terms
- **End**: the point where an arrow touches its source shape or its target shape. Each arrow has two.
- **Placed end**: an end the user dragged to a point. Every other end is **automatic**.
- **Relative position**: the side of the shape and how far along that side the end is, for example 25% along the top from the left. It is measured on the box around the shape; beside a round corner, the point is then moved onto the drawn outline (Q14).
- **Shape**: anything an arrow can attach to: a plain shape, a frame, a crossing grid, and a bar or heading of a grid.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | **Dragging an end.** When an arrow is selected, each of its two ends has a handle. Dragging a handle moves that end along the outline of its own shape, on all four sides. The end follows the point of the outline nearest to the pointer, also when the pointer is inside the shape, far outside it or over another shape. The arrow is redrawn during the drag. A click on a handle without a drag changes nothing. | must |
| FR-2 | **Same shapes.** Dragging an end never changes which shapes the arrow connects, and never changes the ontology. | must |
| FR-3 | **Snapping.** Near the middle or a quarter point (25%, 50%, 75%) of a side, the end snaps to it. "Near" means within 6 screen pixels along the side, at every zoom. Holding Alt turns snapping off, as when moving shapes. | must |
| FR-4 | **Visible outline.** A placed end touches the drawn outline of its shape, also on the round parts of a pill. | must |
| FR-5 | **The other end.** Dragging one end does not move the other end, and does not make it a placed end. | must |
| FR-6 | **Straight arrows.** With `lineShape: straight`, only the dragged end changes. Existing bend points stay. | must |
| FR-7 | **Orthogonal arrows.** With `lineShape: orthogonal`, every segment stays horizontal or vertical, and the arrow leaves a placed end away from the shape. The editor adds, moves or removes bends as needed. Dragging a segment works as today; if it slides a placed end, that end stays placed, at its new position. | must |
| FR-8 | **Placed ends stay.** A placed end keeps its relative position when either shape moves, changes size or changes its form (for example, to a frame), even if a straight line then crosses its own shape. If only one end is placed, the automatic end is chosen anew when one of the shapes moves; on a straight arrow it then aims from its shape's centre at the next point of the line; on an orthogonal arrow it keeps its place as long as the route still fits (Q14). | must |
| FR-9 | **Reset.** With an arrow selected that has a placed end, the details panel offers "Reset connection points". It makes both ends automatic and lets the editor choose them at once. A straight arrow keeps its bend points; an orthogonal arrow gets a new route. The label keeps its offset from the line. Without a placed end, the button is disabled. | must |
| FR-10 | **Auto-layout** makes every end at the shown level automatic. | must |
| FR-11 | **Undo and unsaved changes.** An end drag and a reset are each one undo step and mark the shown level as unsaved. Undo and redo, also of auto-layout, restore which ends are placed and where. Escape during a drag cancels it. | must |
| FR-12 | **Levels.** A placed end belongs to the shown level. Other levels do not change. A level without a layout file still starts as a copy of another level's file, placed ends included (Q14). | must |
| FR-13 | **Saving.** The layout file of the level stores which ends are placed and where. After saving and reopening, they are the same and still behave as placed. Files of all earlier versions still open, with every end automatic and every arrow drawn as before; opening one does not mark the level as unsaved. | must |
| FR-14 | **Ontology reload.** When the `.ttl` changes, placed ends of arrows that still exist are kept. Those of removed arrows are dropped with the arrow. | must |
| FR-15 | **Copy for draw.io and SVG export.** A copied arrow is attached in draw.io at the same points as in the editor. The exported SVG shows the arrows as drawn, without handles. | must |

## Apps and shared data affected
This app only. The layout files (`<name>.owl.ttl.L1.json` to `L4.json`) store more per arrow, which needs a new format version and an app ADR that supersedes [ADR-1016](../../architecture/adr/1016-layout-file-format-v5-with-class-shapes.md). The rule that route ends are always recomputed ([ADR-1011](../../architecture/adr/1011-line-shape-in-the-route-invariant.md)) changes for placed ends; `/plan` records how.

No dataset contract, library or base environment variable is touched. The domain-ai-expert does not read layout files.

## Non-functional requirements
- **Speed:** dragging an end stays smooth with about 200 drawn elements, as for other drags (spec 0001).
- **Browsers:** dragging an end works in Chromium and WebKit.
- **Look:** new visual values, if any, come from the design guide (spec 0007).

## Acceptance criteria
- [x] AC-1 (FR-1, FR-2): Given a selected arrow from A to B, when its target handle is dragged to each of B's four sides in turn, then the end lies on that side each time and the arrow still connects A and B. When it is dropped on a third shape C, then it lies at the point of B's outline nearest to the pointer. The `.ttl` is unchanged on disk.
- [x] AC-2 (FR-1): Given a selected arrow, when a handle is clicked without a drag, then the route, the undo history and the unsaved mark do not change.
- [x] AC-3 (FR-3): Given zoom levels of 50%, 100% and 200%, when an end is dropped 5 screen pixels from a side's 25%, 50% or 75% point, then it lies on that point (rounded to whole units). When it is dropped 8 screen pixels away, or 5 with Alt held, then it does not snap.
- [x] AC-4 (FR-4): Given an individual drawn as a pill, when an end is placed on a round part, then its distance to the drawn outline is at most 1 unit. The same holds for the straight parts, and for class shapes, frames, grids, bars and headings.
- [x] AC-5 (FR-5, FR-6): Given a straight arrow with one bend point, when its source end is dragged, then the bend point and the target end have the same coordinates as before, and only the source end is placed.
- [x] AC-6 (FR-7): Given an orthogonal design guide, when an end is dragged to each of the four sides, then every segment is horizontal or vertical, the end segment leaves the shape outward, and the other end has not moved. When the end segment is then dragged along the side, the end is still placed, at the new position.
- [x] AC-7 (FR-8): Given an end placed at 25% of the top of A, when A is moved, when B is moved to the other side of A, and when A changes size, then the end is still at 25% of A's top (within 1 unit). This holds for both line shapes.
- [x] AC-8 (FR-8): Given a straight arrow without bends whose source end is placed and whose target end is automatic, when B is moved, then the target end lies on the line from B's centre to the source end (within 1 unit).
- [x] AC-9 (FR-9): Given a straight arrow without bends and with two placed ends, when "Reset connection points" is pressed, then the arrow has the route the editor chooses for an untouched arrow between the same boxes, its label offset is unchanged and the button is disabled. Given an orthogonal arrow, the same holds. Given a straight arrow with a bend point, the bend point is kept.
- [x] AC-10 (FR-10, FR-11): Given a level with placed ends, when auto-layout runs, then no end is placed. When it is undone, then the same ends are placed at the same points.
- [x] AC-11 (FR-11): Given an end drag and then a reset, when undo is pressed twice and redo twice, then each step gives the matching earlier or later state. Given a drag in progress, when Escape is pressed, then the layout and the undo history are as before the drag.
- [x] AC-12 (FR-12): Given an arrow shown at levels 1 and 2, when its end is placed at level 2, then the layout of level 1 is unchanged and level 1 is not marked as unsaved.
- [x] AC-13 (FR-13): Given placed ends, when the level is saved and reopened, then the routes are identical; when a shape is then moved, AC-7 still holds. Saving again without a change writes identical bytes.
- [x] AC-14 (FR-13): Given layout files of versions 1 to 5, when they are opened, then every arrow is drawn as before this spec, no end is placed and no level is marked as unsaved because of the older version.
- [x] AC-15 (FR-14): Given two arrows with placed ends, when the `.ttl` changes so that one arrow disappears and a new class appears, then the other arrow's placed ends are unchanged.
- [x] AC-16 (FR-15): Given an arrow with placed ends, when it is copied for draw.io, then its exit and entry points equal its ends in the editor (within 1 unit). The exported SVG contains the same route and no handles.
- [x] AC-17 (Browsers): The end-to-end test that drags an end, saves and reopens passes in Chromium and WebKit.
- [x] AC-18 (Speed): Given the 200-element fixture, when an end is dragged, then the drag meets the same time budget as the existing drag performance test.

## Edge cases and failure modes
- **Several arrows at the same point:** allowed. The editor does not push them apart.
- **Arrow from a shape to itself:** both ends can be placed on that shape; the loop between them stays visible.
- **Shapes that overlap or touch:** if both ends would fall on the same point, a drag keeps the last position where the arrow still has a length. If moving a shape causes it, the arrow is drawn with a visible route, and the placed ends return to their places once the shapes are apart.
- **End handle over a label, a line or another shape:** the handle gets the press.
- **Corner of a shape:** belongs to one of its two sides; the end stays at that corner when the shape changes size.
- **Both shapes moved together:** the whole route moves unchanged, as today.
- **Other design guide with the other line shape:** placed ends stay placed at the same relative positions.
- **Invalid placed end in a hand-edited file:** the file is reported as invalid, as for other invalid entries today.

## Open questions
_None. All questions were asked and answered in the idea's Q&A log (Q1–Q14). The 6-pixel snapping distance (FR-3) is a default chosen by Claude._
