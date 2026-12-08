# Plan 0023 · Movable connection points of arrows

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-08

Paths are under `apps/ontology-diagram-editor/`.

## Approach
An arrow's route gets an optional `placed` part: for each placed end, the side of the shape and the fraction along it ([ADR-1018](../../architecture/adr/1018-layout-file-format-v6-with-placed-ends.md)). The route still holds all points, so drawing, labels, SVG export and draw.io need no second geometry.

The main rule ([ADR-1019](../../architecture/adr/1019-placed-ends-fixed-to-the-outline.md)): **a placed end is always exactly at its point on the drawn outline; everything else is fitted around it.** An arrow without `placed` takes today's code path unchanged.

One function, `fitEdge`, replaces the four direct uses of `fitRoute` (moving, resizing, merging, draw.io copy). The handles on a selected arrow's ends already exist; they get a drag gesture. "Reset connection points" is a session command.

Three readings of the spec, approved with this plan (idea Q14) and added to the spec:
1. **Round sides.** "25% of a side" is measured on the shape's box. On the round end of a pill the point is then moved onto the pill, so it lies 1 to 2 units nearer to the middle.
2. **New levels.** A level without a layout file starts as a copy of another level's file, as today. It takes over the placed ends with the boxes, routes and label offsets. After that the levels are independent.
3. **Orthogonal arrows with one placed end.** When a shape moves, the automatic end keeps its place as long as the route still fits, as today. Only otherwise is it chosen anew. On straight arrows it is always chosen anew.

## Alternatives considered
The ADRs compare the ways to store an end and to reach the outline. Besides those:
- **Drag by offset, as for shapes:** the end would trail the pointer around corners. The gesture uses the pointer's position instead.
- **Keep the old bends of an orthogonal arrow when its end changes side:** gives knots and extra cases. An end drag makes a new route; the spec allows it (FR-7).

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/model/layout.ts` | changed | Types `Side`, `PlacedEnd`, `EdgeRoute.placed` |
| `src/guide/index.ts`, `src/ui/diagram/style.ts` | changed | `cornerRadius` moves to design-guide, so view and layout use one rule |
| `src/layout/rules.ts`, `frame-context.ts` | changed | The guide's outlines in `LayoutRules`; `outlineOf(key)` for a visible graph, also in `FrameContext` |
| `src/layout/outline.ts` | new | Placed end → point; world point → nearest placed end |
| `src/layout/detour.ts` | new | An orthogonal route between two fixed ends |
| `src/layout/fit-edge.ts` | new | `fitEdge` and `isSettled` for a whole edge |
| `src/layout/move-end.ts` | new | `moveEnd`, `resetEnds` |
| `src/layout/move-segment.ts` | changed | Slides a placed end along the outline |
| `src/layout/move-nodes.ts`, `frames.ts`; `src/autolayout/place-new.ts`, `reframe.ts`; `src/drawio/convert.ts` | changed | Use `fitEdge`; `reframe` also compares `placed` |
| `src/codec/layout-file.ts` | changed | Format v6 |
| `src/ui/diagram/end-drag.ts` | new | Pointer position, zoom and Alt → placed end, with snapping |
| `src/ui/diagram/gesture-start.ts`, `gestures.ts`, `DiagramView.tsx` | changed | Press target and gesture `end`; handles |
| `src/session/connections.ts` | new | `resetConnections`, `connectionPanel` |
| `src/ui/shell/ConnectionSection.tsx`, `DetailsPanel.tsx`, `App.tsx`, `use-editor.ts` | new/changed | The button |

## Data and interfaces
```ts
type Side = "top" | "right" | "bottom" | "left";
interface PlacedEnd { side: Side; at: number }            // 0..1, 4 decimals; from the left or the top
interface EdgeRoute { points: Point[]; label?: LabelOffset; placed?: { source?: PlacedEnd; target?: PlacedEnd } }
interface RouteContext { rules: RouteRules; outlineOf: (key: string) => Outline }

fitEdge(layout, edgeKey, ctx: RouteContext): EdgeRoute
moveEnd(layout, edgeKey, which: "source" | "target", to: PlacedEnd, ctx): Layout   // same object: refused
resetEnds(layout, edgeKey, ctx): Layout
```
`placed` is absent, never empty. All functions stay pure and take at most 5 parameters.

### Outline
- A corner has the radii `rx = min(r, w/2)` and `ry = min(r, h/2)`, as SVG draws it, with `r` from `cornerRadius`. A turned heading swaps width and height first. Grids use the frame outline, bars their own radius.
- **End → point:** take the place on the box border. Beside a corner (nearer than `rx` and `ry`), move it towards the centre of the arc until it is on the arc. Round last.
- **Point → end:** the nearest point of the outline, inside or outside the shape, and then the inverse of the step above. On an arc, the diagonal of the corner separates the two sides. Equal distances: top, right, bottom, left.

### Fitting
`isSettled`: every placed end is at its point, every automatic end is on the box border, no segment has length 0; orthogonal: segments are horizontal or vertical and both ends leave outward (a placed end in the direction of its side). Merging keeps a saved route with a placed end if its boxes are as saved and it is settled. It must not ask for `isCleanRoute`: a straight line may cross its own shape, and refitting would move the automatic end (AC-13).

`fitEdge` with a placed end:
- **Straight:** drop bends inside a box, as today. Placed ends go to their points. An automatic end is `borderToward` the next point of the line. If there is no next point outside its box, the line has no length, or a self-loop has no bend left: `detour`.
- **Orthogonal:** move each placed end to its point and slide the bend next to it (`moveFirstEnd`); slide automatic ends as `refitEnds` does. If the result is not settled: `detour`.

`detour(start, end)`: both ends get a stub of `loopGap` outward. Candidates join the stubs with one free horizontal or vertical line, at the stubs, halfway between them, and `loopGap` outside both boxes. After `normaliseRoute`, the best settled candidate wins: least length inside the two boxes, then fewest bends, then shortest, then first. An automatic end tries the middle of each side and the place straight opposite the fixed end. If both ends are the same point on the same side, the result is a small fixed loop, so a route always exists.

### Edits
- `moveEnd`, straight: replaces one point, nothing else. Orthogonal: `detour` between the new end and the other end, which keeps its point and direction. It is refused if the two ends, or the end and the next point of a straight line, would be the same point.
- `resetEnds` removes `placed`. Straight: then `fitRoute`. Orthogonal: `routeBetween` in the edge's lane. The label offset stays.
- `moveSegment`: if an end segment with a placed end slides within the part of the outline that belongs to its side, the end gets the new fraction, and the segment takes the coordinate of its rounded point. Beyond that part it gets a stub, as today.
- Moving both shapes shifts the route; `placed` stays. Auto-layout builds new routes without `placed`, so FR-10 needs a test only.

### Gesture
- Press target `{ kind: "end", key, end }`. A press within the drag tolerance (4 px) is a click on the arrow. Alt at the press does not start a rubberband here.
- During a drag: pointer → world point → nearest end of the arrow's **own** shape → snapping to 0.25, 0.5 or 0.75 if the distance along the side of the box is at most 6 px / scale and Alt is up; the nearest one wins.
- `moveEnd` runs on the layout from before the drag. If it refuses, the preview and the release use the last position that worked. Escape already drops the preview.
- The handles are keyed by `source` and `target`, not by coordinates, and have the same size on screen at every zoom. They are drawn last, so they get the press, and are in an `.overlay`, so exports leave them out.

## Architecture impact
- **System level:** none (no app, library, dataset, contract or base environment variable).
- **App level:**
  - **Components added/changed:** no new component. The responsibilities of layout-editing (placed ends), diagram-view (end drag) and session (reset) get a few words in `components.json` and `architecture.md`.
  - **New dependencies between components:** session → layout-editing is used for the first time; `mayDependOn` already allows it and it adds no cycle.
- **ADRs:** [ADR-1018](../../architecture/adr/1018-layout-file-format-v6-with-placed-ends.md) (supersedes ADR-1016), [ADR-1019](../../architecture/adr/1019-placed-ends-fixed-to-the-outline.md) (changes ADR-1011 for placed ends).
- **App environment variables, new languages:** none.

## Verification map
Unit tests are under `test/unit/`, e2e tests under `test/e2e/`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `diagram-view/end-drag.test.tsx` › "four sides", "dropped on a third shape"; `connection-points.spec.ts` › "drag to each side" (compares the `.ttl` bytes) |
| AC-2 | `diagram-view/end-drag.test.tsx` › "a click changes nothing" |
| AC-3 | `diagram-view/end-drag.test.tsx` › table of zoom × distance × Alt |
| AC-4 | `layout/outline.test.ts` › distance to the outline for every shape kind, at all fractions; `diagram-view/end-drag.test.tsx` › same radii as the drawn `rx` |
| AC-5 | `layout/move-end.test.ts` › "straight: only the dragged end" |
| AC-6 | `layout/move-end.test.ts` › "orthogonal: four sides"; `layout/move-segment.test.ts` › "a placed end stays placed" |
| AC-7 | `layout/fit-edge.test.ts` › move A, move B across, resize, × both line shapes; random edits stay settled; `autolayout/reframe.test.ts` › shape to frame |
| AC-8 | `layout/fit-edge.test.ts` › "the automatic end aims from its centre" |
| AC-9 | `session/connections.test.ts` (3 cases and the disabled button); `shell/connection-section.test.tsx` |
| AC-10 | `session/connections.test.ts` › "auto-layout and undo" |
| AC-11 | `session/connections.test.ts` › "drag, reset, undo twice, redo twice"; `diagram-view/end-drag.test.tsx` › "Escape" |
| AC-12 | `session/connections.test.ts` › "other levels"; "a level without a layout file" (second half of FR-12) |
| AC-13 | `codec/layout-file.test.ts` › v6 round trip; `codec/merge.test.ts` › "kept although it crosses its own shape"; `connection-points.spec.ts` › "save and reopen" |
| AC-14 | `codec/old-versions.test.ts`: routes of v1 to v5 files in both line shapes against a snapshot made **before** any other change; no level unsaved |
| AC-15 | `session/reload.test.ts` › "placed ends" |
| AC-16 | `drawio/convert.test.ts` › "placed ends"; `diagram-view/export.test.tsx` › "placed ends, no handles" |
| AC-17 | `npm run e2e -w apps/ontology-diagram-editor -- --project=all connection-points.spec.ts` |
| AC-18 | `perf.spec.ts` › "dragging an arrow's end stays smooth" (level 4 of the 200-element fixture, under 50 ms per move) |
| Edge cases | `layout/fit-edge.test.ts` › self-loop, overlap and apart again, corner, other line shape; `diagram-view/end-drag.test.tsx` › refused position; `codec/layout-file.test.ts` › invalid `placed` |

## Risks and mitigations
- **The end drag fails in WebKit for the unknown reason of idea 0018** → the first e2e test runs in both browsers right after the gesture exists (T7), before the panel.
- **Untouched arrows change** → the snapshot test of T1; existing layout tests pass unchanged except for signatures.
- **Reopening marks a level unsaved** because fitting is not repeatable → a property test: `fitEdge` of its own result gives the same route.
- **Straight arrows keep the bends of a detour** after overlapping shapes are moved apart. Untouched arrows do the same today, and bend editing is a non-goal. Auto-layout removes them.
- **An orthogonal detour crosses a third shape** → accepted, as for today's routes; the user can drag segments.

## Out of scope for this plan
- The non-goals of the spec, including any change to files under `data/`.
- Auto-scroll while an end is dragged (segments and labels have none either).
