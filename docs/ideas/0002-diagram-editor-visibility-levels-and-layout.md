# 0002 · Diagram editor: resizable panes, visibility levels and layout tools

- **Status:** done
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-11-30
- **Spec:** [0002](../../apps/ontology-diagram-editor/docs/specs/0002-diagram-editor-visibility-levels-and-layout/spec.md)

## Original idea

> Extra featrures:
> * user should be able to resize the left-pane and the right pane with the including and allow 0 pane width
> * allow the user to select the "visibility level"
>     - "1: core - core concepts and elements"
>     - "2: basic - elements for the simplest happy path"
>     - "3: all - elements for happy and unhappy paths"
>     - "4: all - technical / modelling elements"
> * a rectangle of an ontology element should be visible if its :level property is less than or equal to the selected "visibility level"
> * arrow between elements should be visible if both the source and target elements are visible
> * save a dedicated layous JSON file for each visibility level.
> * Add an "automatic layout" function
> * allow selecting a group of shapes and dragging them together

## Q&A log

<!--
Append one entry per question, oldest first. Never delete entries.

### YYYY-MM-DD · <stage: idea | spec | plan | implement | review | architecture | scaffold> · Q<n>
**Asked by:** Claude | user
**Q:** [<skill · stage>] <question exactly as asked>
**Options offered:** <list, or "free text">
**A:** <the answer, verbatim if it is the user's; a summary if it is Claude's>
**Effect:** <what changed because of it, e.g. "added FR-4 to spec">
-->

### 2026-11-30 · spec · Q1
**Asked by:** Claude
**Q:** [spec · scope] I propose the scope is the existing app `ontology-diagram-editor` only: no other app, library, shared dataset, contract or base env variable changes (layout files stay next to the .ttl, owned by the app). Do you agree?
**Options offered:** App only (Recommended) — spec lives in apps/ontology-diagram-editor/docs/specs/0002-…/; changes to the layout file format are an app ADR · System — something here should become a library or shared dataset
**A:** App only (Recommended)
**Effect:** Scope set to app `ontology-diagram-editor`; spec placed in `apps/ontology-diagram-editor/docs/specs/0002-diagram-editor-visibility-levels-and-layout/`.

### 2026-11-30 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] Which element property defines an element's level? In the ACME ontology it is `:level` in the ontology's own namespace (http://analytical.platform.acme.org#level).
**Options offered:** Local name 'level' (Recommended) — any annotation/data property whose IRI ends in #level or /level, in any namespace · Exact ACME IRI · Configurable — default local name 'level', overridable by an env var
**A:** Local name 'level' (Recommended)
**Effect:** FR on reading levels: any property whose IRI's local name is `level`.

### 2026-11-30 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] Which level does an element WITHOUT a :level value (or with a non-integer value) get, e.g. an external (dashed) node or an undeclared element?
**Options offered:** Level 4 (Recommended) — shown only at the 'technical / modelling' level · Level 1 — always shown · Inherit — external nodes take the lowest level of a visible neighbour; other untagged elements are level 4
**A:** Level 4 (Recommended)
**Effect:** Nodes without a valid integer level are treated as level 4.

### 2026-11-30 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] Object properties also carry :level (e.g. `:allowsCreating :level 1`). When is an edge visible?
**Options offered:** Ends + own level (Recommended) — both end nodes visible AND, if the defining property has a :level, that level ≤ selected; subclass and 'a' edges use only the ends · Ends only — visible iff source and target are visible
**A:** "If an edge does not have a :level property, anmd both its source and target shapes are visible, then the edge shall be visible. The optional :edge property can be used for hiding an edge even if their shapes are visible. NOTE: the :level property of the edge is not supposed to be lower than the :levels of its shapes."
**Effect:** Edge rule: visible iff both end nodes are visible and, when the edge's defining element has a level, that level ≤ the selected level. "`:edge` property" read as the edge's optional `:level` (confirmed in Q5).

### 2026-11-30 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] In your edge answer you wrote 'the optional :edge property'. Did you mean the edge's own optional :level (taken from the property that defines it, e.g. `:allowsCreating :level 1`, or the restriction's property)? And if an edge's :level is LOWER than its shapes' levels, what happens?
**Options offered:** :level; ignore lower (Recommended) — a lower edge level has no effect, no warning · :level; warn if lower — the edge's details panel flags the inconsistency
**A:** :level; ignore lower (Recommended)
**Effect:** Edge level comes from the edge's defining property; a level lower than its end nodes' has no effect and no warning.

### 2026-11-30 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] Levels 3 and 4 are both named 'all' in the idea. What labels should the level selector show?
**Options offered:** 1 core, 2 basic, 3 detailed, 4 technical (Recommended) · Exactly as in the idea
**A:** 1 core, 2 basic, 3 detailed, 4 technical (Recommended)
**Effect:** Selector entries: "1: core", "2: basic", "3: detailed", "4: technical".

### 2026-11-30 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] The ontology says 'Level-4+'. What about levels above 4 (5, 6…) or below 1?
**Options offered:** Clamp to 1–4 (Recommended) — "≤4 levels shown at 4; levels ≤1 treated as 1. Selector has exactly 4 entries." · Selector grows — lists 1..max level found in the file, each with its own layout file
**A:** Clamp to 1–4 (Recommended)
**Effect:** Levels > 4 count as 4, levels < 1 count as 1 (the option text's "≤4" was a typo for "≥4"); the selector has exactly four entries.

### 2026-11-30 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] Which level is selected when a file is opened?
**Options offered:** Last used for that file (Recommended) · Always 4 · Always 1
**A:** Always 1
**Effect:** Opening a file always selects level 1 (core).

### 2026-11-30 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] 'A dedicated layout JSON file per visibility level': how should the files be named, and what happens to today's single `<name>.owl.layout.json`?
**Options offered:** <name>.owl.layout.L1..L4.json (Recommended) — an existing x.owl.layout.json is used as the start for any level without its own file and left untouched · Keep old name for level 4 · Folder per ontology (x.owl.layouts/level-1.json …)
**A:** "<name>.owl.ttl.L?.json"
**Effect:** Layout file per level is named `<name>.owl.ttl.L<n>.json` (e.g. `x.owl.ttl.L1.json`). Treatment of the legacy `x.owl.layout.json` asked in Q13.

### 2026-11-30 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] When a level has no layout file yet (first switch to level 2, say), what does the diagram show?
**Options offered:** Derive from nearest (Recommended) — take positions from the closest higher level that has a layout (else the legacy file), keep them for visible elements, auto-place anything missing, not saved until the user saves · Fresh auto-layout — of just the visible elements
**A:** Derive from nearest (Recommended)
**Effect:** FR: a level without its own file derives its layout from the nearest higher level that has one.

### 2026-11-30 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] How do Save, the unsaved marker and undo/redo behave across levels?
**Options offered:** Per level (Recommended) — own edits, unsaved flag and undo history per level; Save writes every level with unsaved changes; switching keeps unsaved work · Save current only — switching away from unsaved level asks to save or discard
**A:** Per level (Recommended)
**Effect:** Per-level edit state, unsaved flags and undo histories; Save writes all levels with unsaved changes.

### 2026-11-30 · spec · Q12
**Asked by:** Claude
**Q:** [spec · clarifying question] Auto-layout already exists (toolbar button, spec 0001 FR-10). What should the new 'automatic layout' function add?
**Options offered:** (multi-select) Layout visible only · Layout selection · Choice of algorithm · Nothing new
**A:** Layout visible only
**Effect:** Auto-layout lays out only the elements visible at the current level, into that level's layout.

### 2026-11-30 · spec · Q13
**Asked by:** Claude
**Q:** [spec · clarifying question] With per-level files named `<name>.owl.ttl.L1.json` … `L4.json`, what happens to an existing `<name>.owl.layout.json` (spec 0001's file, e.g. the ACME one you may have saved)?
**Options offered:** Read as fallback (Recommended) — never written or deleted by the app · Ignore it — the app no longer reads it; first open auto-lays out · Migrate on save — read as fallback, deleted after the first successful per-level save
**A:** Ignore it
**Effect:** The legacy `<name>.owl.layout.json` is neither read nor written nor deleted; spec 0001 FR-15/FR-16 file naming is superseded by per-level files.

### 2026-11-30 · spec · Q14
**Asked by:** Claude
**Q:** [spec · clarifying question] How does the user select a group of shapes?
**Options offered:** (multi-select) Rubber-band drag · Shift/Cmd-click toggle · Select all (Cmd-A)
**A:** "It should provide the same capabilities as draw.io: rectangular selection. If dragging starts ower a selected shape then it will move it aroud. Shift+click includes/excludes a shape from selection."
**Effect:** FRs: rectangle selection by dragging on empty canvas; dragging from a selected shape moves the whole selection; Shift+click toggles a shape. Pan gesture asked in Q17.

### 2026-11-30 · spec · Q15
**Asked by:** Claude
**Q:** [spec · clarifying question] When a group of shapes is dragged, what happens to edges?
**Options offered:** Inner move rigidly (Recommended) — inner edges move as-is; edges to outside shapes stay orthogonal and re-route their ends; one undo step · Re-route all touched
**A:** "it should work like in draw.io: inner edges move with the shapes; edges to unselected shapes stay orthogonal and re-route their ends."
**Effect:** FR: group drag moves inner edges (routes and labels) with the shapes; edges to unselected shapes stay attached and orthogonal; one undo step.

### 2026-11-30 · spec · Q16
**Asked by:** Claude
**Q:** [spec · clarifying question] Pane resizing: how should it work in detail?
**Options offered:** (multi-select) Drag handles — splitters, drag to 0, handle stays grabbable · Toggle buttons — collapse to 0 and restore previous width · Remember widths — kept in the browser across reloads and files
**A:** Drag handles, Toggle buttons, Remember widths
**Effect:** FRs for splitters, collapse/restore toggles and remembered widths.

### 2026-11-30 · spec · Q17
**Asked by:** Claude
**Q:** [spec · clarifying question] Today dragging on empty canvas pans the diagram. If that becomes rectangle selection (as in draw.io), how should the user pan?
**Options offered:** (multi-select) Space + drag · Right/middle-button drag · Wheel / trackpad scroll
**A:** "Cmd+A to select all shapes. Then move the cursor over a selected shape. The drag moves everything. (This is equal to pan)."
**Effect:** FR: Cmd/Ctrl+A selects every visible shape; dragging empty canvas no longer pans. Consequence (moving shapes is a layout edit, not a view change) confirmed in Q20.

### 2026-11-30 · spec · Q18
**Asked by:** Claude
**Q:** [spec · clarifying question] When several shapes are selected, what do the source pane and details panel show?
**Options offered:** Highlight all, list in details (Recommended) · Last clicked only
**A:** Highlight all, list in details (Recommended)
**Effect:** FR: multi-selection highlights the definition lines of every selected shape; the details panel lists them, each clickable for full details.

### 2026-11-30 · spec · Q19
**Asked by:** Claude
**Q:** [spec · clarifying question] Can edges be part of a multi-selection (as in draw.io, where a rectangle also picks edges inside it)?
**Options offered:** Shapes only (Recommended) — a single edge can still be clicked to select it alone · Shapes and edges
**A:** Shapes only (Recommended)
**Effect:** Multi-selection contains shapes only; single-edge selection and segment/label drag stay as in spec 0001.

### 2026-11-30 · spec · Q20
**Asked by:** Claude
**Q:** [spec · clarifying question] Cmd+A then drag moves every shape, which is a layout EDIT (it marks the level unsaved, is undoable and changes the saved coordinates), not a view pan. Wheel currently zooms at the cursor, and Fit-to-window remains. Is that OK, or should there also be a pure view pan?
**Options offered:** Also trackpad scroll pans (Recommended) — two-finger scroll / wheel pans; Ctrl/Cmd+wheel or pinch zooms; Cmd+A+drag still moves everything as an edit · Edit-move is fine · Space + drag pans
**A:** Also trackpad scroll pans (Recommended)
**Effect:** FR: wheel/two-finger scroll pans the view; Ctrl/Cmd+wheel and pinch zoom at the cursor (changes spec 0001 FR-23's gestures).

### 2026-11-30 · spec · Q21
**Asked by:** Claude
**Q:** [spec · clarifying question] A file is opened for the first time with no per-level layout files at all. What should level 1 show?
**Options offered:** Auto-layout visible only (Recommended) — other levels without a file derive from the nearest higher level with a layout, else nearest lower, else their own auto-layout · Lay out level 4, project down
**A:** Auto-layout visible only (Recommended)
**Effect:** FR: a level with no file and nothing to derive from gets an auto-layout of its visible elements; derivation order is nearest higher, then nearest lower.

### 2026-11-30 · spec · Q22
**Asked by:** Claude
**Q:** [spec · design approval] Spec 0002 (app ontology-diagram-editor) is drafted: 21 FRs (20 must, FR-5 should), 23 ACs. Highlights: level = any `…#level`/`…/level` value, clamped 1–4, missing → 4, lowest of several wins; edge visible iff both ends visible and its property's level (if any) ≤ selected; selector 1 core/2 basic/3 detailed/4 technical, opens at 1; per-level files `<name>.owl.ttl.L1..L4.json`, old `.owl.layout.json` ignored; missing level derives from nearest higher, then lower, else auto-layout; per-level unsaved/undo, Save writes all dirty levels; auto-layout of visible elements only; draw.io-style rectangle/Shift-click/Cmd-A selection and group drag; wheel pans, Ctrl/Cmd+wheel zooms; resizable, collapsible, remembered side panes. Unasked defaults: details panel shows level; clicking a hidden element's source line shows a message (no auto level switch); Shift+rectangle adds; Escape clears; diagram has a minimum width. No open questions. Approve?
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Spec 0002 set to approved; idea set to specified; ideas and specs indexes updated.

### 2026-11-30 · spec · Q23
**Asked by:** user
**Q:** "Let's include explicitely in the specification that zomming, dragin, selection/unselection should work exactly the same way as it works in the current latest stabile version of draw.io. This will help testing as well as clarifying extra ambiguous cases."
**Options offered:** free text (a change request after approval)
**A:** Claude: will add draw.io as the normative reference for zooming, dragging and selection; first asks (Q24–Q27) how to pin the version and how to resolve conflicts with Q17 and Q19.
**Effect:** Spec 0002 to be revised; status stays approved only after the revision is confirmed.

### 2026-11-30 · spec · Q24
**Asked by:** Claude
**Q:** [spec · clarifying question] 'Current latest stable draw.io' keeps changing, so tests need a fixed reference. How should the spec pin it?
**Options offered:** Pin at plan time (Recommended) — the draw.io web app (app.diagrams.net) release current on 2026-11-30; /plan records its exact version number · Always follow latest
**A:** Pin at plan time (Recommended)
**Effect:** Spec names the draw.io web app release current on 2026-11-30 as reference; `/plan` records the exact version.

### 2026-11-30 · spec · Q25
**Asked by:** Claude
**Q:** [spec · clarifying question] In draw.io, rectangle selection and Cmd+A also select EDGES (and Shift+rectangle adds them). Earlier (Q19) you chose 'shapes only'. Which wins?
**Options offered:** draw.io: edges selectable (Recommended) — replaces Q19 · Keep shapes only — exception to draw.io
**A:** "Shapes only. This is a reasonable exception. Because edges in Draw.io can be detached from their shapes and re-attached to different shapes. But this functionality is impossible for this application. The edges are defined by the ontology and they are attached to their shapes."
**Effect:** Q19 stands; listed as a deliberate exception to the draw.io reference, with the reason.

### 2026-11-30 · spec · Q26
**Asked by:** Claude
**Q:** [spec · clarifying question] draw.io also pans with gestures beyond the scroll wheel (e.g. right-button drag, Space+drag), and its arrow keys nudge the selection. Earlier (Q17/Q20) you chose Cmd+A+drag and scroll for moving the view. Should those draw.io gestures come in too?
**Options offered:** Yes, all of draw.io's (Recommended) — every draw.io pan gesture and arrow-key nudge; scroll-pan and Cmd+A+drag stay · Pan gestures only · No, keep current spec
**A:** Yes, all of draw.io's (Recommended)
**Effect:** FR-18 now includes all draw.io pan gestures; new FR for arrow-key nudging of the selection.

### 2026-11-30 · spec · Q27
**Asked by:** Claude
**Q:** [spec · clarifying question] draw.io has interactions that make no sense here (resizing shapes, drawing new connections, hover arrows, editing text). How should the spec treat draw.io behaviour the app has no equivalent for?
**Options offered:** Excluded explicitly (Recommended) — reference covers only zoom, pan, selection and moving; create/delete/resize/connect/edit-text gestures do nothing · Decide case by case — list each excluded gesture in the spec; /plan raises any gap as a question
**A:** Decide case by case
**Effect:** Spec lists each excluded draw.io gesture with its reason; any draw.io behaviour `/plan` finds that the list does not cover is raised as a question and logged.

### 2026-11-30 · spec · Q28
**Asked by:** Claude
**Q:** [spec · clarifying question] By default, dragging in draw.io snaps shapes to a grid (Alt held = no snap) and shows blue alignment guides to nearby shapes. Spec 0002 currently lists 'alignment guides or snapping' as a non-goal. With draw.io as the reference for dragging, which applies?
**Options offered:** Like draw.io (Recommended) — grid snapping and alignment guides while dragging, Alt to drag freely; removed from non-goals · Guides only · Neither (exception)
**A:** Like draw.io (Recommended)
**Effect:** New FR for grid snapping and alignment guides as in draw.io; removed from non-goals.

### 2026-11-30 · spec · Q29
**Asked by:** Claude
**Q:** [spec · design approval] Spec 0002 revision: a new section 'Interaction reference: draw.io' makes the draw.io web app as of 2026-11-30 (default settings; /plan records the exact version) the rule and test oracle for zoom, pan, drag and select/deselect (FR-22). It lists 9 exceptions with reasons: X-1 edges not in multi-selection, X-2 edge ends can't be detached, X-3 no resize/rotate, X-4 no hover arrows or new connections, X-5 double-click does nothing extra, X-6 no delete/copy/paste/duplicate/clone, X-7 no waypoints or edge styles, X-8 no groups/layers, X-9 no draw.io menus or shortcuts for features the app lacks. Any further gap is asked and logged. Added: draw.io pan gestures (FR-18), arrow-key nudging (FR-23), grid snapping and alignment guides (FR-24, removed from non-goals), and AC-24 to AC-27 (a recorded draw.io scenario list replayed against the app). Approve the revision?
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Revised spec 0002 stays approved (24 FRs, 27 ACs).

### 2026-11-30 · plan · Q30
**Asked by:** Claude
**Q:** [plan · spec conflict] In draw.io v32.7.7, Shift (and Cmd/Ctrl) during a rubberband TOGGLES each enclosed shape (already-selected ones get deselected). Spec FR-13/AC-13 say Shift+rectangle ADDS. FR-22 says draw.io decides. Correct FR-13/AC-13 to 'toggles', and make Cmd/Ctrl+click toggle like Shift+click?
**Options offered:** Follow draw.io (Recommended) — FR-13: Shift or Cmd/Ctrl + rectangle toggles enclosed shapes; FR-14: Cmd/Ctrl+click toggles like Shift+click; AC-13/AC-14 updated · Keep 'adds' (exception X-10)
**A:** Follow draw.io (Recommended)
**Effect:** Spec FR-13, FR-14, AC-13, AC-14 corrected: Shift or Cmd/Ctrl with a rectangle toggles the enclosed shapes; Cmd/Ctrl+click toggles like Shift+click.

### 2026-11-30 · plan · Q31
**Asked by:** Claude
**Q:** [plan · spec conflict] draw.io v32.7.7 treats a plain wheel differently by device: with a detected trackpad, two-finger scroll pans; with a mouse wheel on Chrome/Firefox (Mac/Windows), the plain wheel ZOOMS (Alt/Ctrl/pinch also zoom). Spec FR-18/AC-18 says a plain wheel always pans. Which applies?
**Options offered:** Follow draw.io (Recommended) — copy draw.io's trackpad detection: trackpad scroll pans, plain mouse wheel zooms; Ctrl/Cmd+wheel and pinch zoom; FR-18 and AC-18 rewritten · Always pan (exception X-10)
**A:** Follow draw.io (Recommended)
**Effect:** Spec FR-18 and AC-18 rewritten: trackpad scroll pans, a plain mouse wheel zooms (as draw.io v32.7.7 on Chrome/Firefox), Ctrl/Cmd+wheel and pinch zoom; device detection copied from draw.io.

### 2026-11-30 · plan · Q32
**Asked by:** Claude
**Q:** [plan · draw.io gap] By default draw.io shows a page outline with scrollbars around the diagram, and auto-scrolls the canvas when you drag a shape near the window edge. The app has an unbounded canvas without pages or scrollbars. Neither is in the spec's exception list. How should the spec treat them?
**Options offered:** Auto-scroll only (Recommended) — implement auto-scroll near the edge; exception: no page outline, no scrollbars · Neither (exception) · All of them
**A:** Auto-scroll only (Recommended)
**Effect:** Spec FR-18 adds auto-scroll while dragging near the diagram edge; new exception X-10: no page outline and no scrollbars.

### 2026-11-30 · plan · Q33
**Asked by:** Claude
**Q:** [plan · plan approval] Plan 0002 drafted (plan.md, tasks.md with 23 tasks, drawio-reference.md): reader computes levels and one `visibleGraph` filter feeds everything; per-level session state; all four `<name>.owl.ttl.L<n>.json` read on open, missing levels derived (higher, then lower, else auto-layout), each unsaved level saved separately; ADR-0004 (file per level, schema v1, supersedes ADR-0003); ADR-0005 (draw.io v32.7.7 re-implemented in diagram-view, 44 recorded scenarios + 8 excepted gestures replayed by e2e; T1 confirms the table in draw.io first); spec corrected per Q30–Q32; no new components, dependencies, env variables or system changes. Approve?
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Plan 0002 approved; app ADR-0004 and ADR-0005 accepted, ADR-0003 superseded by ADR-0004; idea set to planned; indexes updated.

### 2026-11-30 · implement · Q34
**Asked by:** Claude
**Q:** [implement · T1 manual check] Task T1 asks for every one of the 52 rows in drawio-reference.md to be replayed by hand in draw.io v32.7.7 before any gesture code (T14–T19) is written. Claude can't do that reliably. The level, layout, session, shell and pane tasks (T2–T13, T20–T21) don't depend on it. How should implementation go on?
**Options offered:** Skip T1 for now (Recommended) — implement T2–T13 and T20–T21; T1 unticked; stop before T14–T19 until the user has confirmed the table · Trust the drafted table — implement everything with the drafted table as the oracle · Try it in a browser — replay with browser automation
**A:** Skip T1 for now (Recommended)
**Effect:** Implementation order: T2–T13, then T20–T21 (and the level-related parts of T22–T23). T1 stays unticked; the gesture tasks T14–T19 wait until the user has confirmed drawio-reference.md in draw.io v32.7.7.

### 2026-11-30 · implement · Q35
**Asked by:** Claude
**Q:** [implement · T1 manual check] Every task in spec 0002 that doesn't depend on draw.io is done (T2–T13, T20–T21, and the level parts of T22/T23). The rest (T14–T19 gestures, the 50-shape drag part of T22, the gesture docs in T23) waits on T1: someone has to replay the 52 rows of drawio-reference.md by hand in draw.io v32.7.7. The table is still marked 'to be confirmed'. How should I go on?
**Options offered:** Stop here for now (Recommended) · I've checked it · Trust the drafted table — treat the table drafted from the v32.7.7 source as the oracle, mark T1 done with that caveat, build T14–T19 · Try browser automation
**A:** Trust the drafted table
**Effect:** drawio-reference.md is accepted as drafted from the v32.7.7 source (not replayed by hand); rows marked *unverified* are settled by the source reading noted in each row. T1 ticked with that caveat; T14–T19 start. A later mismatch with draw.io is a bug against the table, fixed by correcting the row and the app.

### 2026-11-30 · review · Q36
**Asked by:** Claude
**Q:** [review-spec · spec conflict] Spec 0002 FR-24 says shapes also snap to the grid and show guides when moved with the arrow keys. The draw.io reference (S25/S26) says arrow keys move exactly 1 px (Shift: 10 px) with no snapping, and that is what was built. FR-22 says draw.io decides and the requirement gets corrected. Correct FR-24 to say snapping and guides apply only while dragging?
**Options offered:** Follow draw.io (Recommended) — reword FR-24: snapping and guides apply to drags only; arrow keys move by exactly 1 px / 10 px · Snap arrow moves too — keep FR-24, add exception X-11, code change
**A:** Follow draw.io (Recommended)
**Effect:** Spec FR-24 reworded: snapping and guides apply while shapes are dragged; arrow keys move by exactly draw.io's steps (FR-23). No code change.

### 2026-11-30 · review · Q37
**Asked by:** Claude
**Q:** [review-spec · follow-ups] The review passed, with smaller findings: (a) remembered pane widths shrink for good after the window is briefly narrowed; (b) an edit made while a level switch or auto-layout is still running can be overwritten; (c) the reader accepts string and language-tagged `level` values ("3"@en), beyond FR-1's integers; (d) two timing-sensitive tests flaked once under load. How should I handle them?
**Options offered:** Fix now, then close (Recommended) · Close, add follow-up tasks · Leave spec open
**A:** Fix now, then close (Recommended)
**Effect:** Follow-up tasks T24–T27 added to tasks.md and fixed test-first in this session; then spec 0002 is set to implemented and idea 0002 to done.
