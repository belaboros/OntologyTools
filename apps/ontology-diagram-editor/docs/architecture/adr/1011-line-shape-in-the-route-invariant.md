# ADR-1011: Let the route invariant follow the guide's line shape, and refit route ends instead of re-routing

- **Status:** superseded by [ADR-1020](1020-canvas-and-edge-routes-from-the-npm-packages.md)
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-01
- **Related:** spec 0007 (FR-6, FR-10, AC-7, AC-11), spec 0001 (orthogonal routes), idea 0007 (Q7, Q9, Q12), [plan 0007](../../specs/0007-diagram-design-guides/plan.md), [ADR-1010](1010-design-guides-as-checked-yaml-loaded-by-the-server.md)

## Context
Every route is orthogonal today. `isValidRoute` checks this, and every layout edit keeps it true. Spec 0007 adds `lineShape: straight | orthogonal`, and Variant B uses `straight`: one segment between the box borders on the line between the centres, or straight segments through bend points the user placed. Saved layouts must keep their positions and bend points while box sizes change (FR-10), and the layout file format must not change. The layout file stores no marker that tells a user's bend apart from one ELK made.

## Decision
We will:
- give `isValidRoute` and `isCleanRoute` the line shape. With `orthogonal`, the rules are those of today. With `straight`, segments may be diagonal; points stay integers, there are at least two, there is no zero-length segment, and the ends are on the box borders;
- add one function, `fitRoute`, in layout-editing, which every edit uses when a box moves or changes size. It keeps a route that is still clean. Otherwise it keeps the interior points and recomputes the two ends (`refitEnds`). With `straight`, an end is the border point towards the nearest interior point (or the other centre); with `orthogonal`, an end slides along its end segment to the new border. Only if that fails does it compute a new route (`straightRoute` or today's `routeBetween`);
- let auto-layout with `straight` use ELK for positions only, and give every edge a `straightRoute` (parallel edges offset by the lane step; overlapping boxes and self-loops use the loop route);
- keep `moveSegment` for `orthogonal` only. With `straight`, dragging a line selects it and changes nothing (idea Q12).

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Store orthogonal routes and straighten them only when drawing | No change to the invariant | ELK bends look like user bends, so straight edges would still bend; draw.io export, hit-testing and labels need a second geometry | Fails FR-6 |
| Store only bend points for straight lines and compute the ends on every draw | Ends always exact | Changes the layout file format | Forbidden by FR-10 |
| Re-route every edge whose box changed size (today's merge rule) | No new code | Drops saved bend points | Fails AC-11 |

## Consequences
- **Positive:** both line shapes share one layout model and one file format; saved bend points survive a new guide; draw.io gets the same points as waypoints.
- **Negative / trade-offs:** a saved orthogonal route opened with `straight` keeps its bends and gets diagonal end segments until the user runs auto-layout; every route function takes a rules parameter.
- **Follow-up:** spec 0001's orthogonal-only rule applies only with `orthogonal` (spec 0007 FR-6); app `CLAUDE.md` rule "routes must satisfy `isValidRoute`" gets "for the guide's line shape"; the layout-editing responsibility in `components.json` and `architecture.md` drops "orthogonality-preserving". Mouse editing of waypoints on straight lines is a later spec.
