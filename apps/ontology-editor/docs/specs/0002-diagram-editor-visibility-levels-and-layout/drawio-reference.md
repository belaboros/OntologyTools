# draw.io interaction reference for spec 0002

- **Reference:** draw.io web app **v32.7.7** (GitHub `jgraph/drawio`, tag `v32.7.7`, released 2026-11-25; the current release on 2026-11-30), default settings, macOS, Chrome. Spec 0002 FR-22, Q24; [ontology-diagram-editor/ADR-1005](../../architecture/adr/1005-drawio-interaction-parity-by-reimplementation.md).
- **Status:** drafted 2026-11-30 from the v32.7.7 source and **accepted as drafted 2026-11-30** (task T1, idea Q35): the rows were not replayed by hand in draw.io; the two rows first marked *unverified* were settled from the source. A later mismatch with draw.io v32.7.7 is a bug: correct the row and the app.
- **Source abbreviations** (paths under `src/main/webapp/`): G = `js/grapheditor/Graph.js`, UI = `js/grapheditor/EditorUi.js`, E = `js/grapheditor/Editor.js`, mxG = `mxgraph/src/view/mxGraph.js`, GH = `mxgraph/src/handler/mxGraphHandler.js`, RB = `mxgraph/src/handler/mxRubberband.js`, GU = `mxgraph/src/util/mxGuide.js`. Line numbers are approximate.
- **Toggle modifier:** in draw.io, "toggle" means Cmd (macOS) or Ctrl (others) **or Shift** (G:1393, mxG:9181). Below, "Shift/Cmd" means either.

## Values copied into the app

| Constant | Value | Source |
|----------|-------|--------|
| Drag start tolerance (pointer must move more than this, per axis) | 4 px (screen) | mxG:894, GH:1240 |
| Grid size; grid enabled | 10; on | mxG:774, G:8757, E:2035 |
| Grid drawn on the canvas | yes: grid lines every grid size, shown by default (settled from the source in T1) | G:8757, E:2035 |
| Snap rule | moved shape's top-left snaps to the grid (absolute position); with Alt: whole pixels, no guides | mxG:8372, mxG:8416, G:35586 |
| Guides enabled; tolerance | on; half the grid (5) with grid on, else 2; scaled by zoom, ≥ 2 px | G:35577, GU:120–210 |
| Guide candidates | centre–centre and left/right/top/bottom edges in both axes; nearest wins; equal-spacing guides on and preferred | GU:78, GU:370–405 |
| Guide vs grid | a guide snap overrides the grid on its axis; the other axis still snaps to the grid | GU:423 |
| Arrow step; Shift+Arrow step | 1 px; grid size (10) | UI:13196, UI:13178, E:1833 |
| Zoom ladder | ×1.2 per step (`zoomFactor`); pinch uses a slower smooth factor | mxG:1413, G:23057, UI:8150 |
| Zoom range | 5 % – 16 000 % | UI:7950 |
| Zoom anchor | the cursor (X-10: always, since the app has no scrollbars) | UI:7903–7915 |
| Wheel classification | `Graph.zoomWheel = Graph.trackpadDetection` (Chrome or Firefox on macOS or Windows): there a plain mouse wheel zooms one step and a detected trackpad scrolls (pans); elsewhere a plain wheel scrolls. The classifier is `Graph.prototype.isTrackpadWheelEvent` (read on 2026-12-07 from the draw.io desktop app v32.8.0; it was not readable from the source fetched for v32.7.7): Chromium's legacy `wheelDelta` is 120 per mouse notch, a trackpad's is 3× its pixel delta on macOS and 1× on Windows, on both axes and with a tolerance of 1 (`wheelDelta` is an integer, the pixel delta can be fractional); the first event decides for the whole gesture, which ends after a pause of more than 250 ms (`wheelGestureDelay`); Firefox reports line deltas for a mouse and pixel deltas for a trackpad. Safari pinch: one zoom step per 0.2 change of the gesture scale (mxEvent.addMouseWheelListener, copied). | G:1999–2004, UI:708, mxEvent |
| Auto-scroll | on while dragging near the edge, timer-based | mxG:14503, UI:6610, G:1033 |
| Scroll to moved shapes after a move | off | G:1039 |

## Scenarios (AC-24)

Diagram for every scenario unless stated: shapes A, B, C in a row with 100 px gaps, D overlapping a rubberband's edge, edge A→B, edge A→C; zoom 100 %. "Sel" = selection afterwards; "View" = viewport change; "Pos" = shape positions. Rows marked X-n are excepted and differ from draw.io on purpose.

| # | Start selection | Gesture | Expected in draw.io v32.7.7 | Expected in the app | Source |
|---|-----------------|---------|-----------------------------|---------------------|--------|
| S1 | none | drag on empty canvas around A and B | Sel = {A, B}, edge A→B also selected; view unchanged | Sel = {A, B} (X-1: no edges) | mxG:13130, mxG:13832 |
| S2 | {A} | drag rectangle around B, C (no modifier) | Sel = {B, C} (replaced) | same | mxG:13832 |
| S3 | {A, B} | Shift+drag rectangle around B, C | B toggled out, C toggled in: Sel = {A, C} | same | G:1563 |
| S4 | {A} | Cmd+drag rectangle around B | Sel = {A, B} | same | G:1563 |
| S5 | none | drag rectangle that covers only part of D | D not selected (full containment) | same | G:1536, G:2017 |
| S6 | _(no longer applies, spec 0025)_ none | Alt+drag rectangle that covers only part of D | Sel = {D} (intersect mode) | same | G:1538 |
| S7 | _(no longer applies, spec 0025)_ none | Alt+drag starting on A | rubberband starts instead of a move; A not moved | same | RB:154 |
| S8 | {A, B} | click empty canvas | Sel = {} | same | mxG:2648–2735 |
| S9 | {A, B} | Shift+click empty canvas | Sel unchanged | same | mxG:2648–2735 |
| S10 | {A} | click B | Sel = {B} | same | mxG:13799 |
| S11 | {A} | Shift+click B, then Shift+click B | {A, B}, then {A} | same | G:1393, mxG:13805 |
| S12 | {A} | Cmd+click B, then Cmd+click B | {A, B}, then {A} | same | G:1393, mxG:13805 |
| S13 | {A, B} | click A without moving | Sel = {A} (applied on release) | same | GH:484, GH:507 |
| S14 | {A, B} | drag A by (40, 0) | A and B move by (40, 0) (grid-snapped); edge A→B moves with them; A→C stays attached | same | GH:1240–1268 |
| S15 | {A, B} | drag C by (0, 40) | Sel = {C} on press; only C moves | same | GH:594–640, GH:731 |
| S16 | {A} | Shift+drag C by (0, 40) | C added: Sel = {A, C}; both move | same | GH:1240–1268 |
| S17 | {A} | drag A by (3, 3) then release | no move (below 4 px tolerance); Sel = {A} | same | mxG:894 |
| S18 | {A} | drag A by (37, 12) | A's top-left lands on the grid | same | mxG:8372 |
| S19 | {A} | Alt+drag A by (37, 12) | A moves exactly (37, 12); no guides | same | mxG:8416, mxG:9191 |
| S20 | {A} | Shift+drag A by (50, 12) | move locked to x: (50, 0); no guides | same | mxG:9201, GH:1380 |
| S21 | {A} | drag A until its centre is level with B's | a guide is shown; A snaps level with B | same; a hidden shape never gives a guide | GU:370–423 |
| S22 | {A} | drag A to a point between B and C with equal gaps | equal-spacing guide shown and preferred | same | GU:78, GU:405 |
| S23 | {A} | press Escape during a drag | move cancelled; A where it was | same | GH:43–48 |
| S24 | {A} | drag A to the diagram's edge and hold | canvas auto-scrolls | same (Q32) | mxG:14503 |
| S25 | {A, B} | Arrow Right | both move 1 px right; one undo step | same | UI:13196 |
| S26 | {A, B} | Shift+Arrow Right | both move 10 px right | same | UI:13178 |
| S27 | {A} | Alt+Arrow Right | Sel = {B} (nearest shape to the right) | same | UI:13183 |
| S28 | none | Shift+Arrow Right | moves keyboard focus, nothing moves | nothing moves | UI:5081 |
| S29 | any | Cmd+A | all shapes and connectors selected | all visible shapes (X-1) | Actions:528, mxG:13714 |
| S30 | {A, B} | Cmd+Shift+A | Sel = {} | same | Actions:529 |
| S31 | {A, B} | Escape | Sel = {} | same | UI:13242 |
| S32 | none | Escape during a rubberband | rubberband cancelled; Sel unchanged | same | UI:1550 |
| S33 | — | Space+drag on canvas or on a shape | view pans; nothing moves | same | UI:676–690 |
| S34 | — | right-button drag | view pans | same | UI:676–690, UI:512 |
| S35 | — | middle-button drag | view pans | same | UI:676–690 |
| S36 | — | Ctrl+left drag on empty canvas (not Shift) | view pans (on macOS Ctrl+left is a popup trigger, which starts panning before the rubberband; settled from the source in T1) | same | G:51679 |
| S37 | _(no longer applies, spec 0025)_ {A, B} | Alt+Shift+drag from empty canvas | A and B move | same | GH:604 |
| S38 | — | two-finger trackpad scroll | view pans | same | UI:8042, G:1999 |
| S39 | — | plain mouse wheel (Chrome, mouse detected) | zoom one ladder step at the cursor | same | G:1999–2004 |
| S40 | — | Alt+wheel / Alt+Shift+wheel | scrolls vertically / horizontally | same | UI:8112 |
| S41 | — | Cmd/Ctrl+wheel | zoom at the cursor | same | G:16047 |
| S42 | — | pinch | smooth zoom at the cursor | same (incl. Safari `gesture*` events) | UI:8150 |
| S43 | — | Space+wheel | zoom | same | UI:708 |
| S44 | _(no longer applies, spec 0025)_ {A} | Alt+click on B where B overlaps A | selects the shape behind | same | G:16097, mxG:2665 |

### Excepted draw.io gestures (AC-25)

| # | Gesture | draw.io | App | Exception |
|---|---------|---------|-----|-----------|
| E1 | rectangle around an edge only | edge selected | nothing selected | X-1 |
| E2 | drag an edge's end to another shape | re-attaches | moves the end along the outline of its own shape; both shapes stay connected ([spec 0023](../0023-movable-edge-connection-points/spec.md)) | X-2, replaced by spec 0023 |
| E3 | Cmd+Arrow / Cmd+Shift+Arrow | resizes | nothing | X-3 |
| E4 | hover a shape | blue arrows | nothing | X-4 |
| E5 | double-click shape / canvas / edge | edit text / shape picker / add label | same as a single click | X-5 |
| E6 | Delete, Cmd+C/V/X, Cmd+D, Cmd+drag, Alt+Shift+Arrow | delete / copy / duplicate / clone | nothing is created or deleted; Cmd+drag on a shape acts as Cmd+click (draw.io's original does not move either). Since [spec 0003](../0003-copy-paste-diagram-into-drawio/spec.md) FR-7, Cmd/Ctrl+C on the focused diagram is **Copy for draw.io**: it writes the clipboard and still changes nothing in the diagram | X-6 |
| E7 | Cmd+Shift+Alt drag | insert space | nothing | X-9 |
| E8 | page outline and scrollbars | shown | none | X-10 |
