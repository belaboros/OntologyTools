# Spec 0002 · Diagram editor: resizable panes, visibility levels and layout tools

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0002-diagram-editor-visibility-levels-and-layout](../../../../../docs/ideas/0002-diagram-editor-visibility-levels-and-layout.md)
- **Last updated:** 2026-11-30
- **Builds on:** [spec 0001](../0001-ontology-drawing-app/spec.md) (implemented). Where this spec changes a 0001 requirement, it says so.

> **Replaced in part (2026-12-08):** [spec 0023](../0023-movable-edge-connection-points/spec.md) replaces X-2 and the part of AC-25 about dragging an edge's end. Dragging an end now moves it along the outline of its own shape; it still never connects the edge to another shape.

> **Replaced in part (2026-12-22):** [spec 0025](../0025-npm-diagram-components/spec.md) draws the canvas with the npm package `@diagram-layout/diagram-editor`. The draw.io scenarios S6, S7, S37 and S44 (gestures with Alt) no longer apply, and edge segments can no longer be dragged.

## Problem
The ACME ontology tags its elements with a `:level` (1 = core concepts for newcomers … 4 = technical / modelling elements), but the diagram editor always draws everything. An author who wants to explain the core to a newcomer, or the simplest happy path, has to look at the full, crowded picture. Each audience needs its own picture, arranged for that audience and kept between sessions. Arranging those pictures also needs better tools: room to work (the source and details panes take space), moving several shapes at once, and an auto-layout that packs only what is shown.

## Goals
- Pick a visibility level (1 core, 2 basic, 3 detailed, 4 technical) and see only the elements of that level and below.
- Keep a separately arranged and saved layout for each level.
- Auto-layout only what is visible, so a smaller view is compact.
- Select several shapes and move them together.
- Zoom, pan, drag and select exactly as in draw.io, so users already know how it works and tests have a clear reference.
- Resize or hide the source and details panes to give the diagram more room.

## Non-goals
- Editing `:level` values (or anything else) in the ontology; the `.ttl` stays read-only.
- More than four levels, or user-defined level names.
- Reading, writing, migrating or deleting the old `<name>.owl.layout.json` (Q13).
- Selecting edges as part of a multi-selection (Q19); auto-layout of only the selected shapes; a choice of layout algorithms (Q12).
- Copy, paste, delete, align or distribute of shapes, and any other draw.io feature outside zoom, pan, drag and selection (exceptions X-1 to X-10).
- Remembering the selected level between sessions (opening always selects level 1, Q8).

## Users and scenarios
1. As an ontology author, I want to choose level 1 and see only the core concepts and the edges between them, so that I can explain the ontology to a newcomer.
2. As an ontology author, I want each level to keep its own arrangement and save it next to the ontology, so that every audience gets a picture I arranged for it.
3. As an ontology author, I want to auto-layout just what the current level shows, so that a small view is compact instead of full of gaps left by hidden elements.
4. As an ontology author, I want to drag a rectangle around several shapes (or Shift+click them) and move them together with their inner edges, so that I can rearrange a whole area at once.
5. As an ontology author, I want to shrink or hide the source and details panes, so that the diagram gets the whole window when I arrange it.

## Functional requirements

### Visibility levels
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-1  | An element's **level** is the integer value of a property whose IRI's local name is `level` (after the last `#` or `/`, in any namespace) on that element. Values above 4 count as 4, below 1 as 1. An element with no such value, or a value that is not an integer, has level 4. When an element has several values, the lowest counts. | must |
| FR-2  | The toolbar has a level selector with exactly four entries: `1: core`, `2: basic`, `3: detailed`, `4: technical`. Opening a file (and every reopen, e.g. after choosing another file) selects level 1. | must |
| FR-3  | A node (class, individual or external node) is visible when its level ≤ the selected level. | must |
| FR-4  | An edge is visible when both its end nodes are visible and, if the element that defines the edge (the object property of a property, restriction or assertion edge) has a level, that level ≤ the selected level. Subclass and `a` edges have no level of their own. An edge level lower than its end nodes' levels has no extra effect and gives no warning. | must |
| FR-5  | The details panel of an element shows its effective level (FR-1). | should |
| FR-6  | Clicking a source line that defines an element hidden at the current level selects nothing in the diagram and shows a short message naming the lowest level at which it is visible; the level is not switched automatically. | must |

### Layout per level
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-7  | Each level has its own layout file next to the ontology: `<name>.owl.ttl` → `<name>.owl.ttl.L1.json` … `<name>.owl.ttl.L4.json`. A level's file holds only the elements visible at that level, in the same form as spec 0001 FR-15 (format version, positions, routes, label positions keyed by IRI). This replaces the file name of spec 0001 FR-15; `<name>.owl.layout.json` is ignored. | must |
| FR-8  | When a level is shown and its file exists, its saved layout is shown exactly as saved (spec 0001 FR-16), with spec 0001 FR-18 merging applied per level when the ontology changed. | must |
| FR-9  | When a level is shown for the first time in a session and has no file, its layout is derived: positions, routes and label positions are taken for its visible elements from the nearest higher level that has a file, else the nearest lower level that has one; elements not found there are placed without moving the others (spec 0001 FR-18). If no level has a file, the visible elements are auto-laid out (FR-12). A derived layout counts as unsaved for that level. | must |
| FR-10 | Edits, the unsaved marker and undo/redo are per level: switching levels keeps each level's unsaved changes and history for the session; undo/redo act on the level shown. The unsaved marker shows whether the current level, and whether any level, has unsaved changes. | must |
| FR-11 | Save (button and Ctrl/Cmd-S) writes the file of every level with unsaved changes, each atomically; afterwards no level is marked unsaved. Leaving the page, opening another file, or reloading after a file change asks for confirmation if any level has unsaved changes (spec 0001 FR-17). | must |

### Auto-layout
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-12 | Auto-layout (toolbar button) lays out only the elements visible at the current level, as spec 0001 FR-10 does for all elements (no overlaps, orthogonal routes, label placement), and replaces that level's layout. It is one undo step of that level and does not change other levels. | must |

### Interaction reference: draw.io
Zooming, panning, dragging (moving shapes, edge segments and labels), and selecting and deselecting work **exactly as in draw.io** (Q23). This is the rule for every case the requirements below do not settle, and the oracle for tests: for a gesture, the expected result is what draw.io does with the same gesture on a comparable diagram.

- **Reference version:** the draw.io web app (app.diagrams.net) release that is current on 2026-11-30, with its default settings: **v32.7.7** (released 2026-11-25), recorded by `/plan` (Q24) with the copied values and the AC-24 scenarios in [drawio-reference.md](drawio-reference.md). A later draw.io change does not change this app's behaviour unless this spec is updated.
- **Exceptions:** the cases below differ from draw.io on purpose. Any other draw.io behaviour in these areas that is unclear, or that does not fit the app, is raised as a question by `/plan` or `/implement`, logged in the idea, and added to this list (Q27).

| #   | draw.io behaviour | In this app | Why |
|-----|-------------------|-------------|-----|
| X-1 | Rectangle selection, Shift+click and Ctrl/Cmd+A also select edges. | Multi-selection holds shapes only. Clicking an edge selects that edge alone. | Edges come from the ontology and are always attached to their shapes, so selecting them for a group move adds nothing (Q19, Q25). |
| X-2 | You can drag an edge's end away from its shape and drop it on another shape. | Edge ends stay attached to their shapes. Dragging an end does nothing. | Which shapes an edge connects is fixed by the ontology (Q25). |
| X-3 | Shapes have resize and rotate handles. | No handles. Shapes keep the size the app gives them. | Spec 0001: node sizes come from their labels. |
| X-4 | Hovering a shape shows blue connection arrows, and dragging from them creates a new connection or shape. | No hover arrows. Nothing new can be created. | The `.ttl` file is read-only (spec 0001). |
| X-5 | Double-clicking a shape, edge or label edits its text; double-clicking the canvas inserts a shape. | Double-clicking does nothing beyond a single click. | The `.ttl` file is read-only. |
| X-6 | Delete/Backspace, Cut/Copy/Paste, Duplicate (Ctrl/Cmd+D), and Alt/Ctrl-drag to clone. | These do nothing. A drag with a modifier key moves the shapes, as long as draw.io also moves them with that key held (for example Alt, which turns snapping off). | The `.ttl` file is read-only. |
| X-7 | Adding or removing waypoints, and changing an edge's style (straight, curved). | Edges stay orthogonal and are changed only by dragging a segment (spec 0001 FR-12). | Spec 0001 non-goal. |
| X-8 | Groups, layers, z-order, containers. | None of these exist. | Not in scope. |
| X-9 | Its own menus, format panel, context menu and keyboard shortcuts for features this app does not have. | Not provided. Only the shortcuts listed in this spec and in spec 0001 work. | Not in scope. |
| X-10 | A page outline and scrollbars around the diagram (default page view). | No pages and no scrollbars: the canvas is unbounded. Where draw.io anchors zoom at the cursor only with scrollbars on, the app always anchors at the cursor. | The diagram has no page size (Q32). |

| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-22 | Zooming, panning, dragging, and selecting and deselecting behave like the reference draw.io version in every case: gestures, modifier keys, which elements a selection rectangle catches, what a click does to the selection, cursor-anchored zoom, and the rules for starting a drag. The only differences are the exceptions X-1 to X-10. The more specific requirements below (FR-13 to FR-18, FR-23, FR-24) are examples of this rule; where one of them seems to disagree with draw.io, draw.io decides (unless an exception applies), and the requirement is corrected. | must |
| FR-23 | The arrow keys move the selected shapes the way draw.io does (Shift+arrow by the larger step). Each key press is one undo step of the current level. Edges follow the shapes as in FR-16. | must |
| FR-24 | While shapes are dragged, they snap to a grid and alignment guides to nearby visible shapes are shown, with the same grid size, guide behaviour, grid display and modifier keys (Alt turns snapping off) as the draw.io defaults. Snapping and guides only take visible shapes into account. Arrow-key moves do not snap: they move by exactly draw.io's steps (FR-23; corrected from draw.io per FR-22, Q36). | must |

### Selecting and moving several shapes
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-13 | Dragging on empty canvas draws a selection rectangle; on release, the visible shapes (nodes) inside it become the selection. Shift or Ctrl/Cmd while dragging toggles each enclosed shape in or out of the current selection, as in draw.io (Q30). Clicking empty canvas clears the selection. Dragging on empty canvas no longer pans (changes spec 0001 FR-23). | must |
| FR-14 | Shift+click or Ctrl/Cmd+click on a shape adds it to the selection or removes it (Q30). A plain click on a shape selects only it. Clicking an edge selects only that edge (spec 0001 behaviour); edges are never part of a multi-selection. | must |
| FR-15 | Ctrl/Cmd+A, while the diagram has focus, selects every visible shape. Escape clears the selection. | must |
| FR-16 | Dragging that starts on a selected shape moves all selected shapes by the same offset. Edges with both ends selected move with them (route and label shifted unchanged). Edges between a selected and an unselected shape stay attached to both and orthogonal, re-routing their ends. The whole drag is one undo step. Dragging an unselected shape selects it alone and moves it (spec 0001 FR-11). | must |
| FR-17 | With several shapes selected, the source pane highlights the definition lines of every selected shape, and the details panel lists the selected elements; clicking an entry shows that element's full details. | must |

### View navigation
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-18 | Panning and zooming use the gestures of the reference draw.io version (FR-22). These include: a two-finger trackpad scroll pans the view; a plain mouse wheel zooms, as draw.io does on Chrome and Firefox when it detects a mouse rather than a trackpad, using draw.io's detection (Q31); Ctrl/Cmd+wheel and a trackpad pinch zoom around the cursor; draw.io's drag-to-pan gestures (such as right-button drag or Space+drag) pan the view; and dragging shapes near the edge of the diagram scrolls it, as draw.io's auto-scroll does (Q32). The zoom buttons and fit-to-window stay (spec 0001 FR-23). Panning and zooming never change the layout. | must |

### Resizable panes
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-19 | A drag handle between the source pane and the diagram, and one between the diagram and the details panel, resize the neighbouring side pane. A side pane can be dragged down to 0 width; its handle stays visible and grabbable. The diagram keeps a minimum width so it never disappears. | must |
| FR-20 | Each side pane has a toggle button that collapses it to 0 width and restores it to the width it had before collapsing. | must |
| FR-21 | Side pane widths (including 0) are remembered in the browser across reloads and across files. | must |

## Apps and shared data affected
- **App:** `ontology-diagram-editor` only (Q1).
- **Datasets:** none. The app still reads `.ttl` files under its start folder and now writes `<name>.owl.ttl.L1.json` … `L4.json` next to them; these are app-owned files, not shared datasets. No contract changes.
- **Libraries:** none.
- **Base env variables:** none. Pane widths live in browser storage; no new configuration.
- **Within the app:** the layout file naming and per-level content change the format owned by `document-codec`, so `/plan` needs an app ADR superseding [ontology-diagram-editor/ADR-1003](../../architecture/adr/1003-layout-file-format-v1.md). Spec 0001 FR-15 (file name), FR-17 (unsaved per level) and FR-23 (canvas drag pans) are changed by FR-7, FR-10/FR-11 and FR-13/FR-18 here.

## Non-functional requirements
- **Size and speed:** as spec 0001 (up to ~200 drawn elements). Switching levels shows the new level within 1 s; auto-layout of a level within 3 s; dragging a selection of up to 50 shapes stays smooth.
- **Reliability:** each level file is written atomically, with sorted keys and integer coordinates (spec 0001 NFR). A failed save of one level does not mark other, successfully saved levels unsaved, and reports which level failed.
- **Privacy and security:** unchanged from spec 0001: localhost only, no network calls, the server writes only the four level files next to an open `.ttl`, through the sandbox.
- **Platform:** macOS, current Chrome and Safari, as spec 0001.

## Acceptance criteria
Fixture names below are examples; the plan names the real fixtures and tests.
- [x] AC-1 (FR-1): Given a fixture with elements having `:level 1`, `ex:level "2"^^xsd:integer` in another namespace, `:level 7`, `:level 0`, `:level "high"`, no level, and two values `:level 3, 2`, then their levels are 1, 2, 4, 1, 4, 4 and 2.
- [x] AC-2 (FR-2): Given a file is opened, then the selector shows the four entries `1: core`, `2: basic`, `3: detailed`, `4: technical` and level 1 is selected; when level 3 is chosen and another file is opened, then level 1 is selected again.
- [x] AC-3 (FR-3): Given `acme-analytical-platform-v2.owl.ttl` at level 1, then `:AcmeAnalyticalPlatform` and `:PlatformService` are drawn and `:Status` and its four members are not; at level 4 all of them are drawn.
- [x] AC-4 (FR-4): Given a fixture with nodes A (level 1), B (level 1), C (level 3), an object-property edge A→B whose property has level 2, a subclass edge A→B, and an edge A→C whose property has level 1: at level 1 the subclass edge A→B is visible, the property edge A→B is hidden and A→C is hidden; at level 2 both A→B edges are visible and A→C is hidden; at level 3 all are visible.
- [x] AC-5 (FR-5): Given `:PlatformService` is selected, then the details panel shows level 1; given an element without a level, it shows level 4.
- [x] AC-6 (FR-6): Given level 1 is selected, when the user clicks the line `:DRAFT a owl:NamedIndividual, :Status ;`, then no diagram element is selected, the message names level 4, and the selector still shows level 1.
- [x] AC-7 (FR-7): Given layout changes at levels 1 and 4, when Save is pressed, then `x.owl.ttl.L1.json` and `x.owl.ttl.L4.json` exist next to `x.owl.ttl`, `L1` contains no key for an element hidden at level 1, and an existing `x.owl.layout.json` is byte-for-byte unchanged and was not read (its content has no effect on what is shown).
- [x] AC-8 (FR-8): Given saved files for levels 1 and 4, when the app is restarted and the file reopened, then level 1 shows exactly its saved positions, routes and label positions, and after switching to level 4 so does level 4; given one level-1 class was added to the `.ttl` since, then level 1 reports "1 new, 0 removed" and keeps all other positions.
- [x] AC-9 (FR-9): Given only `L4.json` exists, when level 2 is shown, then every visible element is at its `L4` position and level 2 is marked unsaved; given only `L1.json` exists, when level 3 is shown, then the level-1 elements are at their `L1` positions and the others are placed without overlapping them; given no level file exists, when the file is opened, then level 1 is auto-laid out with only its visible elements.
- [x] AC-10 (FR-10): Given a node moved at level 1 and another at level 2, when the user switches back to level 1 and presses undo, then only the level-1 move is undone; the level-2 move is still there when level 2 is shown again; both levels are shown as unsaved.
- [x] AC-11 (FR-11): Given unsaved changes at levels 1 and 2 only, when Save is pressed, then exactly `L1.json` and `L2.json` are written and no unsaved marker remains; given unsaved changes at level 2 while level 1 is shown, when the user opens another file, then they are asked to confirm.
- [x] AC-12 (FR-12, NFR size): Given the 200-element fixture at level 1, when auto-layout is pressed, then within 3 s only level-1 elements are placed, without node overlaps and with orthogonal edges, the level-4 layout is unchanged, and one undo restores the previous level-1 layout.
- [x] AC-13 (FR-13): Given three shapes, when the user drags a rectangle around two of them from empty canvas, then exactly those two are selected and the view has not moved; with Shift held, a second rectangle around the third adds it; with Shift held, a rectangle around the first removes it; clicking empty canvas clears the selection.
- [x] AC-14 (FR-14): Given one shape selected, when another is Shift+clicked, then both are selected; when it is Shift+clicked again, then only the first remains; the same holds for Ctrl/Cmd+click; when an edge is clicked, then only that edge is selected.
- [x] AC-15 (FR-15): Given level 1 with N visible shapes and the diagram focused, when Ctrl/Cmd+A is pressed, then exactly those N shapes are selected and no hidden shape is; when Escape is pressed, then nothing is selected.
- [x] AC-16 (FR-16): Given shapes A and B selected with an edge A–B and an edge A–C (C unselected), when A is dragged by (dx, dy), then A and B moved by (dx, dy), every point and the label of edge A–B moved by (dx, dy), edge A–C still ends on the borders of A and C and is orthogonal, C has not moved, and one undo restores all of it; given Cmd+A then a drag, every visible shape and edge moved by the same offset.
- [x] AC-17 (FR-17): Given `:PlatformService` and `:Dashboard` selected, then the definition lines of both are highlighted in the source pane and the details panel lists both; clicking `:Dashboard` there shows its full details.
- [x] AC-18 (FR-18): Given a diagram, when trackpad-style scroll events without modifiers are sent, then the view is panned and the layout and unsaved state are unchanged; when mouse-wheel-style events without modifiers are sent (as classified by draw.io's detection), then the view is zoomed; when a wheel event with Ctrl/Cmd is sent, then the view is zoomed around the cursor position; when a selected shape is dragged to the edge of the diagram, then the view scrolls.
- [x] AC-19 (FR-19): Given the source pane is dragged by its handle to 0 width, then it has width 0, its handle is still visible and dragging it back restores a visible pane; the same holds for the details panel; dragging a handle into the diagram stops at the diagram's minimum width.
- [x] AC-20 (FR-20): Given the details panel is 320 px wide, when its toggle is pressed, then it is 0 px wide; when pressed again, then it is 320 px wide.
- [x] AC-21 (FR-21): Given the source pane is set to 0 and the details panel to 250 px, when the page is reloaded and another file is opened, then the widths are still 0 and 250 px.
- [x] AC-22 (NFR reliability): Given saving `L2.json` fails (read-only file) while `L1.json` succeeds, then an error names level 2, level 2 stays unsaved and level 1 is not; every written level file has sorted keys and saving twice without changes gives identical files.
- [x] AC-23 (NFR speed): Given the 200-element fixture with saved layouts, when the user switches between levels, then each level is shown within 1 s.
- [x] AC-24 (FR-22): Given a written list of interaction scenarios (gesture, modifier keys, starting selection, and the result in the reference draw.io version, recorded by `/plan` from that version), covering at least: rectangle selection with and without Shift, Ctrl/Cmd and Alt, a rectangle that only partly covers a shape, Shift+click on selected and unselected shapes, a click on empty canvas, drags that start on selected and unselected shapes, wheel and pinch zoom, and every pan gesture. When each scenario is replayed in the app, the selection, the view and the positions match the recorded result, except where an exception X-n applies.
- [x] AC-25 (FR-22, X-1 – X-9): Given a diagram, when each excepted gesture is tried (a rectangle around an edge, dragging an edge's end, double-clicking a shape, Delete, Ctrl/Cmd+C then Ctrl/Cmd+V, Ctrl/Cmd+D, hovering a shape), then the ontology view and the layout do not change and nothing new appears. The one exception is the rectangle, which selects only the shapes inside it.
- [x] AC-26 (FR-23): Given two selected shapes, when the right arrow is pressed once and then Shift+right arrow once, then both shapes moved right by draw.io's small step and then its large step, their inner edges moved with them, and two undos restore the start.
- [x] AC-27 (FR-24): Given snapping is on, when a shape is dropped at a position off the grid, then it lands where draw.io would put it (on the grid, or lined up with a guide); when it is dragged with Alt held, then it lands exactly at the drop position; while it is dragged level with another visible shape, an alignment guide is shown, and a hidden shape never causes a guide.

## Edge cases and failure modes
- **The `.ttl` changes on disk while open** (spec 0001 FR-19): every level loaded in the session is re-merged (spec 0001 FR-18); an element whose level changed appears in or disappears from the affected levels like an added or removed element. Unsaved edits are kept where their elements still exist.
- **A selected shape becomes hidden** (level switch or reload): it leaves the selection.
- **Level switch during a drag:** not possible; the selector is not reachable while dragging.
- **A level shows no elements:** an empty diagram with a message naming the level; auto-layout and Save still work (an empty level file is valid).
- **A level file is corrupt or of an unknown version:** reported for that level, which is then treated as having no file (FR-9); the file is not overwritten until the user saves that level.
- **A level file is not writable:** see AC-22; nothing is lost in the session.
- **Edge between hidden and visible node:** hidden (FR-4); it is not stored in that level's file.
- **Several `level` properties in different namespaces on one element:** all count; the lowest wins (FR-1).
- **Ctrl/Cmd+A while the source pane has focus:** the browser's normal text selection in the source pane; the diagram is not affected.
- **Both side panes at 0 width:** the diagram fills the window; both handles and toggles stay usable.
- **Browser storage unavailable** (private window, blocked): panes start at default widths; nothing else breaks.
- **SVG export** (spec 0001 FR-24): exports what the current level shows.

## Open questions
_None. All questions were asked and answered in the idea's Q&A log (Q1–Q32). `/plan` recorded the reference draw.io version (v32.7.7) and the scenario list of AC-24 in [drawio-reference.md](drawio-reference.md) (Q24), and corrected FR-13, FR-14, FR-18 and added X-10 from it (Q30–Q32). Defaults chosen without a question and listed for approval: several level values → the lowest counts (FR-1); the details panel shows the effective level (FR-5, should); a source click on a hidden element shows a message instead of switching level (FR-6);  Escape clears the selection (FR-15); the diagram keeps a minimum width (FR-19); a partly failed save reports the failing level (NFR); edge cases above._
