# ADR-1019: Fix a placed end to the drawn outline by side and fraction, and fit the rest of the route around it

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-08
- **Related:** spec 0023 (FR-4 – FR-9), plan 0023; [ADR-1018](1018-layout-file-format-v6-with-placed-ends.md); changes [ADR-1011](1011-line-shape-in-the-route-invariant.md) for arrows with a placed end: their ends are no longer always recomputed, and no longer always on the box border

## Context
ADR-1011 says what makes a route valid: its two ends lie on the borders of the shapes' boxes, and orthogonal segments are horizontal or vertical. When a box moves or changes size, `fitRoute` recomputes the ends. With straight lines they always aim at the centres of the shapes.

Spec 0023 adds ends that the user placed. They must stay at the same relative position, whatever happens to the shapes. They must also touch the outline that is drawn, which is not the box border where corners are round: an individual is drawn as a pill, and its box corner is about 10 units away from the pill. The layout itself does not know outlines. They follow from the design guide, the kind of the shape, and whether it is drawn as a frame, a grid, a bar or a heading.

## Decision
We will:
- describe a placed end by a **side** and a **fraction** of that side of the box. Its point is that place on the box border, moved towards the centre of the corner's arc onto the drawn outline if it lies beside a round corner, and rounded to whole units. Every fraction from 0 to 1 gives one point, every point of the outline belongs to one side, and a corner stays a corner at any size;
- extend the route invariant: a placed end is **always** exactly at its point, also when shapes overlap. An automatic end is on the box border, as before. With orthogonal lines, the segment at a placed end leaves in the direction of its side. A straight line may cross its own shape;
- fit routes through one function in layout-editing, `fitEdge`. Without a placed end it does what `fitRoute` does today. With one, it keeps the bends and moves the automatic end. If that gives no valid route, it makes a new one between the fixed ends (`detour`), a small search over routes with few bends that avoids the two shapes;
- pass the outlines to the layout edits as a function from a shape's key to its outline, made from the guide's values and the visible graph. They are not stored in the layout.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Keep ends on the box border and move them to the outline only when drawing | The invariant stays; layout edits need no outlines | A second geometry for drawing, label positions, handles, SVG and draw.io; an orthogonal end segment would become diagonal | The same reason as in ADR-1011 |
| Clip the line at the shape, by drawing it behind the shape up to the centre | No outline geometry | The arrowhead would be hidden; the place would depend on the line's direction, not on the user | FR-1, FR-8 |
| Describe the end by an angle from the centre | One number for any outline | 25% of a side is not a fixed angle when the size changes | FR-3, FR-8 |
| Let ELK route arrows with fixed ports | Good routes around all shapes | Asynchronous, so not usable during a drag; moves other arrows | Speed, and FR-5 |

## Consequences
- **Positive:** one geometry for the view, SVG and draw.io; untouched arrows take the same code path as before; a new outline in a design guide needs no change to saved layouts.
- **Negative / trade-offs:** functions that fit routes need the outlines as well as the rules; `isValidRoute` alone no longer says whether an arrow with a placed end is valid; `detour` avoids only the two shapes of its arrow, not others. Beside a round corner, "25% of the side" is measured on the box, so the point on the pill lies slightly nearer to the middle.
- **Follow-up:** `architecture.md` (Design guide, Drag a selection), the route rule in the app `CLAUDE.md`, the responsibility of layout-editing, session and diagram-view in `components.json`.
