# 0003 · Copy-paste the diagram into draw.io

- **Status:** in-progress
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-11-30
- **Spec:** [0003](../../apps/ontology-diagram-editor/docs/specs/0003-copy-paste-diagram-into-drawio/spec.md) (approved) · [plan](../../apps/ontology-diagram-editor/docs/specs/0003-copy-paste-diagram-into-drawio/plan.md) (approved)

## Original idea

> New feature: copy-paste the diagram into draw.io.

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
**Q:** [spec · clarifying question] Scope: I propose this is a feature of the existing app `ontology-diagram-editor` only (no libraries, datasets or env variables). Is that right?
**Options offered:** ontology-diagram-editor (Recommended) · New app · System
**A:** ontology-diagram-editor (Recommended)
**Effect:** Scope set to app `ontology-diagram-editor`; spec goes to `apps/ontology-diagram-editor/docs/specs/0003-copy-paste-diagram-into-drawio/`.

### 2026-11-30 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] What should be copied: the whole diagram at the current level, or the current selection?
**Options offered:** Selection, else whole (Recommended) · Whole diagram only · Selection only
**A:** Selection, else whole (Recommended)
**Effect:** FR: copy the selected shapes and the edges between them; with nothing selected, everything visible at the current level.

### 2026-11-30 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the user trigger the copy?
**Options offered:** Button + Ctrl/Cmd+C (Recommended) · Button only · Button + download .drawio
**A:** Button + Ctrl/Cmd+C (Recommended)
**Effect:** FR: toolbar button and Ctrl/Cmd+C with diagram focus; changes spec 0002 exception X-6 for Copy.

### 2026-11-30 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] In draw.io, what should the pasted result be?
**Options offered:** Native, editable shapes (Recommended) · Picture only · Both available
**A:** Native, editable shapes (Recommended)
**Effect:** FR: paste yields native draw.io shapes and connectors with the app's positions, routes, labels and look.

### 2026-11-30 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] Where will you paste? draw.io accepts its own XML from the clipboard in all of these, but each must be in the acceptance tests.
**Options offered:** (multi-select) draw.io web app · draw.io desktop app · draw.io in VS Code · Confluence/other hosts
**A:** draw.io desktop app
**Effect:** The target is the draw.io desktop app on macOS only; other hosts are non-goals (they may work but are not tested).

### 2026-11-30 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] Should the pasted shapes keep a link to the ontology?
**Options offered:** IRI as shape data (Recommended) · Nothing extra · IRI as tooltip + link
**A:** IRI as shape data (Recommended)
**Effect:** FR: each pasted shape and connector carries its IRI, kind and level as draw.io data properties, invisible on the canvas.

### 2026-11-30 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] When a single edge is selected (clicking an edge selects it alone, spec 0002), what does Copy do?
**Options offered:** Copy the whole level (Recommended) · Copy edge + its two shapes · Do nothing
**A:** Do nothing
**Effect:** FR: with only an edge selected, Copy puts nothing on the clipboard and shows a short message that an edge cannot be copied alone.

### 2026-11-30 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] Pasting into the draw.io desktop app can't be driven by the app's Playwright tests. How should 'pastes correctly' be verified?
**Options offered:** Automated + one manual check (Recommended) · Automated only · Manual only
**A:** Automated + one manual check (Recommended)
**Effect:** ACs: automated checks of the clipboard XML (shapes, geometry, routes, data) and a load/export through the draw.io desktop CLI; plus one documented manual paste check in the desktop app.

### 2026-11-30 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] How close must the look be in draw.io?
**Options offered:** Same layout, similar style (Recommended) · Pixel-identical · Layout only, draw.io defaults
**A:** Same layout, similar style (Recommended)
**Effect:** FR: exact positions, sizes, routes and label positions; equivalent shape kinds, colours, dash styles and arrow heads; fonts may differ.

### 2026-11-30 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] Where should the pasted diagram land in draw.io?
**Options offered:** draw.io's normal paste (Recommended) · Same absolute coordinates
**A:** draw.io's normal paste (Recommended)
**Effect:** FR: relative positions are kept; where the group lands is up to draw.io.

### 2026-11-30 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] What feedback after copying?
**Options offered:** Short toast (Recommended) · None
**A:** Short toast (Recommended)
**Effect:** FR: a short message with the number of shapes and edges copied; an error message if the clipboard is refused.

### 2026-11-30 · spec · Q12
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0003 (Copy-paste the diagram into draw.io) as written, including the defaults listed under Open questions?
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Spec 0003 set to `approved`; idea set to `specified`; ideas and specs indexes updated.

### 2026-11-30 · plan · Q13
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0003 (plan.md, tasks.md, drawio-paste-reference.md, ADR-1006)? In short: target draw.io desktop 32.7.4 (latest); clipboard gets plain-text <mxGraphModel> XML via navigator.clipboard.writeText; new pure component drawio-export (src/drawio/), selection rules in session, button + Cmd/Ctrl+C in diagram-view/app-shell; orthogonal connectors with fixed ends and waypoints (verified exact with the draw.io CLI); an edge's `level` data = the lowest level at which it is drawn (max of its two ends and its own level); 13 tasks, AC-8 via the draw.io CLI (skipped where draw.io isn't installed), AC-17 manual in Chrome and Safari.
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Plan 0003 set to `approved`; ontology-diagram-editor/ADR-1006 set to `accepted`; idea set to `planned`; ideas and specs indexes updated.
