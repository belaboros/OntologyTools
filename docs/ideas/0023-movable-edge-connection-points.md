# 0023 · Movable connection points of arrows on their source and target shapes

- **Status:** done
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-12-08
- **Spec:** [spec 0023](../../apps/ontology-diagram-editor/docs/specs/0023-movable-edge-connection-points/spec.md), [plan](../../apps/ontology-diagram-editor/docs/specs/0023-movable-edge-connection-points/plan.md)

## Original idea

> I want to be able to change the connection points of arrows in the source and target shapes
> to have a cleaner layout of edges.

## Q&A log

### 2026-12-08 · spec · Q1
**Asked by:** Claude
**Q:** [spec · scope] I think this concerns only the app ontology-diagram-editor: no other app, library or shared dataset contract changes. The saved layout files (L1–L4.json) may get a new format version, which only this app owns. Is that right?
**Options offered:** Only the diagram editor (Recommended): the spec lives in apps/ontology-diagram-editor/docs/specs/ · System-wide: other apps, libraries or repo tooling are affected too
**A:** "Only the diagram editor (Recommended)"
**Effect:** Scope is the app `ontology-diagram-editor`.

### 2026-12-08 · spec · Q2
**Asked by:** Claude
**Q:** [spec · interview] Where on a shape's border may you put the end of an arrow?
**Options offered:** Anywhere, with snapping (Recommended): the end slides freely along all four sides and snaps to the middle and quarter points of a side when it comes close · Anywhere, no snapping: the end goes exactly where you drop it on the border · Fixed points only: each shape offers a fixed set of points (e.g. corners, middles and quarters of the sides); the end always goes to the nearest one
**A:** "Anywhere, with snapping (Recommended)"
**Effect:** An end can be placed anywhere on the border and snaps to the middle and quarter points.

### 2026-12-08 · spec · Q3
**Asked by:** Claude
**Q:** [spec · interview] You placed an arrow's end by hand. Later you move that shape or the shape at the other end. Today, straight arrows are then recalculated to point at the shapes' centres. What should happen to your placed end?
**Options offered:** It stays where I put it (Recommended): the end keeps its side and relative position (e.g. 25% along the top), even if the line then crosses its own shape. You can reset it. Needs a new layout file version that marks placed ends · It stays while it looks fine: the end is kept as long as the line leaves the shape outward; otherwise the editor chooses a new point and your choice is lost · It is recalculated: moving a shape resets the arrow's ends, as today. You place them again
**A:** "It stays where I put it (Recommended)"
**Effect:** A placed end keeps its side and relative position after moves; it can be reset; the layout file format gets a new version.

### 2026-12-08 · spec · Q4
**Asked by:** Claude
**Q:** [spec · interview] The current design guide draws straight arrows, and you cannot add bends to them with the mouse. Should this spec also cover bend points?
**Options offered:** Only the two ends (Recommended): exactly your idea. Bend points on straight arrows can be a separate idea · Ends and bend points: you can also add, move and remove bends on straight arrows. Noticeably larger
**A:** "Only the two ends (Recommended)"
**Effect:** Bend points on straight arrows are a non-goal.

### 2026-12-08 · spec · Q5
**Asked by:** Claude
**Q:** [spec · interview] The Auto-layout button today replaces every position and route. What should it do with arrow ends you placed by hand?
**Options offered:** Clear them (Recommended): auto-layout starts fresh, as it does for everything else. One undo brings your ends back · Keep them: placed ends keep their side and position on the rearranged shapes, which may then give odd lines
**A:** "Clear them (Recommended)"
**Effect:** Auto-layout clears all placed ends of the shown level; undo restores them.

### 2026-12-08 · spec · Q6
**Asked by:** Claude
**Q:** [spec · interview] How do you want to reset a placed end so the editor chooses its point again?
**Options offered:** Button in details panel (Recommended): with an arrow selected, the details panel offers "Reset connection points", which resets both ends · Double-click the end: double-clicking the end's handle resets that end only. Quick, but you have to know it exists · Both: the button resets both ends; a double-click on a handle resets that one end
**A:** "Button in details panel (Recommended)"
**Effect:** "Reset connection points" in the details panel resets both ends; no double-click reset.

### 2026-12-08 · spec · Q7
**Asked by:** Claude
**Q:** [spec · interview] Each visibility level (L1–L4) has its own layout file. If you place an arrow's end on one level, should it also change on the other levels that show the arrow?
**Options offered:** Only the shown level (Recommended): as with shape positions and label positions today: each level has its own layout · All levels with that arrow: the side and relative position are copied to every level, though the shapes may be arranged differently there
**A:** "Only the shown level (Recommended)"
**Effect:** Placed ends belong to one level.

### 2026-12-08 · spec · Q8
**Asked by:** Claude
**Q:** [spec · interview] Design guides can draw straight or orthogonal (horizontal/vertical) arrows; your current guide uses straight ones. For which should movable ends work?
**Options offered:** Both (Recommended): with orthogonal arrows the editor adds or adjusts bends so that all segments stay horizontal or vertical · Straight only: smaller. Orthogonal arrows keep today's segment dragging, which can slide an end along its side but not move it to another side
**A:** "Both (Recommended)"
**Effect:** Movable ends work with both line shapes.

### 2026-12-08 · spec · Q9
**Asked by:** Claude
**Q:** [spec · interview] You move only one end of a straight arrow. What should the other end do, if you never placed it yourself?
**Options offered:** Stay exactly where it is (Recommended): only the end you drag moves. The other end is chosen anew only when one of the two shapes moves later · Adjust automatically: the other end slides along its shape so that the line keeps pointing at that shape's centre
**A:** "Stay exactly where it is (Recommended)"
**Effect:** Dragging one end leaves the other end where it is.

### 2026-12-08 · spec · Q10
**Asked by:** Claude
**Q:** [spec · interview] Individuals are drawn as pills with round ends, but the editor attaches arrows to the rectangle around them. Near a corner, a placed end would float a few pixels away from the pill. What should happen there?
**Options offered:** Touch the visible outline (Recommended): ends you place always touch the drawn outline, also on the round parts of a pill · Keep to the rectangle: simpler. Near the corners of a pill there can be a small gap between the arrow and the shape
**A:** "Touch the visible outline (Recommended)"
**Effect:** Placed ends touch the drawn outline.

### 2026-12-08 · spec · Q11
**Asked by:** Claude
**Q:** [spec · interview] Idea 0018 records that dragging a line segment does nothing in WebKit (Safari's engine). Cause unknown. Must dragging arrow ends work there?
**Options offered:** Ends yes, 0018 stays separate (Recommended): the new end dragging is tested in Chromium and WebKit. The old segment bug stays its own idea · Fix 0018 here too: this spec also covers finding and fixing the segment bug · Chromium only: end dragging is tested only in Chromium
**A:** "Ends yes, 0018 stays separate (Recommended)"
**Effect:** End dragging must work in Chromium and WebKit; idea 0018 is a non-goal.

### 2026-12-08 · spec · Q12
**Asked by:** Claude
**Q:** [spec · interview] Should this work also tidy the arrows in the saved ACME B diagrams (levels 1–4), as spec 0022 did for the grid?
**Options offered:** No, I do it myself (Recommended): the spec delivers the feature. You place the ends in the diagrams to your taste; no saved layout file changes · Yes, tidy them: Claude places arrow ends in the four ACME B layout files as part of the work, and you review the result
**A:** "No, I do it myself (Recommended)"
**Effect:** No saved layout file changes as part of this spec.

### 2026-12-08 · spec · Q13
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0023, movable connection points of arrows?

Scope: only ontology-diagram-editor; the layout files get a new version, old files still open.

Must-haves: drag either end of a selected arrow anywhere along its own shape's visible outline; it snaps to the middle and quarter points within 6 screen pixels (Alt turns that off). The other end stays put. A placed end keeps its side and relative position when shapes move, and is saved per level. "Reset connection points" in the details panel undoes the choice; auto-layout clears all placed ends. Works for straight and orthogonal arrows, undo, Copy for draw.io, Chromium and WebKit.

Not included: bend points on straight arrows, reconnecting to another shape, bug 0018, changes to the ACME B diagrams.

Open questions: none.
**Options offered:** Approve: the spec is set to approved, and /plan 0023 is the next step · Change something: tell me what to change; the spec stays a draft until you approve it
**A:** "Approve"
**Effect:** Spec 0023 approved.

### 2026-12-08 · plan · Q14
**Asked by:** Claude
**Q:** [plan · approval] Do you approve the plan for spec 0023 (movable connection points of arrows), including ADR-1018 and ADR-1019?

Design: each end you place is stored as a side plus a fraction along it (e.g. top, 0.25), in a new layout file version 6; versions 1 to 5 still open. A placed end always stays exactly there on the drawn outline, and the rest of the arrow is fitted around it. Arrows you never touched keep today's code path. 10 tasks; the first one records how old files are drawn today, so that any change shows up.

Three readings of the spec that you approve with it:
1. On the round end of a pill, "25% of the side" is measured on the box around it, so the point lies 1 to 2 units nearer to the middle.
2. A level that has no layout file yet starts as a copy of another level's file, as today, and that copy includes placed ends. After that the levels are independent.
3. On orthogonal arrows with one placed end, the other end keeps its place when a shape moves, as long as the route still fits. On straight arrows it is always chosen anew.

Known limit: if you move two shapes on top of each other, a straight arrow can get bends that stay after you move them apart, as happens today. Auto-layout removes them.
**Options offered:** Approve: the plan is set to approved and both ADRs to accepted; /implement 0023 is the next step · Change something: tell me what to change; the plan stays a draft until you approve it
**A:** "Approve"
**Effect:** Plan 0023 approved, ADR-1018 and ADR-1019 accepted, ADR-1016 superseded. The three readings were added to the spec (Terms, FR-8, FR-12).
