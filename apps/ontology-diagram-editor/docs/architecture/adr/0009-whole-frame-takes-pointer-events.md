# ADR-0009: Let the whole frame take pointer events, as a draw.io container

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-01
- **Related:** spec 0006 (FR-11, AC-11, changed 2026-12-01), idea 0006 Q31; supersedes only the hit-testing point ("The view hit-tests with SVG") of [ADR-0008](0008-frames-in-the-visible-graph-and-the-layout.md); the rest of ADR-0008 stands

## Context
ADR-0008 made only a frame's border band and its name take pointer events. A press on the empty interior reached the canvas, so it cleared the selection or started a rubberband (spec 0006 FR-11 as first written). In use this differed from draw.io, which the editor follows (ADR-0005). A tap inside a frame did not select it, and a selected frame could not be dragged from inside. With a touchpad, hitting the 10-pixel border band is hard. The user chose draw.io's behaviour (idea 0006 Q31).

## Decision
We will let the whole frame take pointer events. The frame's hit rectangle is filled transparently with `pointer-events="all"`, so the interior, the border band (which still reaches half the band outside the box) and the name all start a node press on the owner. Members and nested frames are drawn on top of the frame, so a press on them reaches them first. Edges are drawn on top of frames too. Alt+drag from inside a frame starts an intersect rubberband, as it does from a node (gesture-start, unchanged). Hit-testing stays with SVG `pointer-events`; no JavaScript geometry is added.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Keep border band and name only (ADR-0008) | A rubberband can start inside a frame without Alt | Unlike draw.io; a frame is hard to hit with a touchpad; a selected frame cannot be dragged from inside | User reported both as bugs (idea Q31) |
| Interior selects on click, but a drag from it rubberbands | Keeps plain rubberbands inside frames | Two behaviours for one press; still unlike draw.io; dragging a frame still needs the border | User chose draw.io behaviour |

## Consequences
- **Positive:** frames select and move like draw.io containers; a frame is easy to grab with a touchpad.
- **Negative / trade-offs:** a rubberband that starts inside a frame needs Alt (and, being an intersect rubberband, also selects the frame it starts in), or must start on the canvas outside the frame.
- **Follow-up:** diagram-view `FrameShape` (shapes.tsx); `architecture.md` "Drag a selection" flow; tests `frames.test.tsx`, `gestures.test.tsx` (frame gestures), `test/e2e/frames.spec.ts` › "AC-11: frame selection"; plan 0006 AC-11 row and T10.
