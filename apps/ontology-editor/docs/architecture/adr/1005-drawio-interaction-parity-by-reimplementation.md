# ADR-1005: Match draw.io v32.7.7 interaction by re-implementing it in diagram-view, checked by recorded scenarios

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-11-30
- **Related:** spec 0002 (FR-13 – FR-18, FR-22 – FR-24, exceptions X-1 – X-10, AC-24 – AC-27), idea 0002 Q23 – Q28; plan 0002; [ADR-1002](1002-own-svg-renderer-and-layout-model-with-elk.md)

## Context
Spec 0002 requires zooming, panning, dragging and selecting to work "exactly as in draw.io" (the draw.io web app as current on 2026-11-30, default settings), except for ten listed cases (X-1 – X-10) that make no sense for a read-only ontology diagram, such as selecting edges in a group or detaching edge ends. "Latest draw.io" keeps changing, so tests need a fixed version and a written record of what that version does. The app draws its diagram with its own SVG renderer and layout model (ADR-1002), whose layout *is* the saved file format; draw.io itself is built on mxGraph/maxGraph, a different model.

## Decision
- **Reference:** draw.io web app **v32.7.7** (GitHub `jgraph/drawio` tag `v32.7.7`, released 2026-11-25, current on 2026-11-30), default settings. A later draw.io release changes nothing here until the spec is updated.
- **Record:** the values copied from the reference (grid size, guide tolerance, nudge steps, click tolerance, zoom factor, rubberband rule, pan gestures) and a scenario table (gesture, modifiers, starting selection, expected selection/view/positions) live in `docs/specs/0002-…/drawio-reference.md`. They were drafted from the v32.7.7 source and are confirmed by replaying them in draw.io v32.7.7 before gesture work starts.
- **Implementation:** re-implement the behaviour in `diagram-view` on the existing renderer, as pure functions where possible (selection reducer, rubberband hit test, grid snapping and guides, wheel dispatch), with group moves in `layout-editing` (`moveNodes`). ADR-1002 stands.
- **Check:** an e2e test replays every row of the scenario table against the app (AC-24) and the excepted gestures (AC-25); unit tests cover the pure functions.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Switch the renderer to maxGraph (draw.io's engine) | Closest parity by construction | Reverses ADR-1002; its model is not our file format; orthogonal segment drags and route-anchored labels must be rebuilt; most of what it adds must be switched off (X-1 – X-10) | Cost and risk far above the gain for ~200 elements |
| Embed draw.io itself (iframe / embed mode) | Exact behaviour | Network or a large bundled app, its own file model, edges detachable, editing everywhere; conflicts with the read-only `.ttl` and localhost-only rules | Contradicts spec 0001 NFRs |
| Follow "latest draw.io" without pinning | Always current | Tests have no stable oracle; behaviour changes without a spec change | Spec Q24 |

## Consequences
- **Positive:** one renderer and model stay; every rule is testable; the expected behaviour is written down, so "exactly as draw.io" is checkable.
- **Negative / trade-offs:** parity is only as good as the recorded table; behaviour outside the table may still differ and is fixed when found (spec Q27 process); more interaction code to maintain in `diagram-view`.
- **Follow-up:** app `components.json` / `architecture.md`: diagram-view responsibility (selection, keyboard and draw.io-style gestures), layout-editing (group moves). Tests: `test/e2e/drawio-parity.spec.ts`, `test/e2e/drawio-scenarios.ts`, `test/unit/diagram-view/*`.
