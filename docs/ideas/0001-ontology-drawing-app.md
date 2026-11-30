# 0001 · Ontology drawing application

- **Status:** done
- **Scope:** ontology-diagram-editor (new app)
- **Captured:** 2026-11-29
- **Spec:** [0001-ontology-drawing-app](../../apps/ontology-diagram-editor/docs/specs/0001-ontology-drawing-app/spec.md) (approved) · [plan](../../apps/ontology-diagram-editor/docs/specs/0001-ontology-drawing-app/plan.md) (approved)

## Original idea

> Let's create an ontology drawing application.
>
> Intended usage for MVP version
>  - the application runs locally on one single computer
>  - the user can open *.owl.ttl files
>  - the application shows the source-code on the left-pane and the visual diagram on the right pane
>  - the right pane has functions change the layout of the nodes and endges
>  - auto-layout the whole ontology (both nodes and edges)
>  - the user can drag nodes to new places
>  - the user can drag the edges to go differently (e.g.: to avoid arrows crossing each other)
>  - the user may drag the arrow-labels to avoid overlap
>  - the user can save the diagram next to the ontology file, so that next time it can see the same layout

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

### 2026-11-29 · spec · Q1
**Asked by:** Claude
**Q:** [spec · scope] The repo has no apps yet. I propose this becomes one new app, `ontology-diagram-editor`, that reads .owl.ttl files the user picks from anywhere on disk (not a shared dataset) and writes its layout file next to them; no library or shared dataset yet. Does that fit?
**Options offered:** New app, as proposed (Recommended) · New app, other name · System: app + library
**A:** New app, as proposed (Recommended)
**Effect:** Scope = new app `ontology-diagram-editor`; spec lives at the root until `/plan` scaffolds the app. No shared dataset, library or base env variable.

### 2026-11-29 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] The left pane shows the Turtle source. In the MVP, can the user edit it there?
**Options offered:** Read-only, synced selection (Recommended) · Editable, diagram follows · Read-only, no sync
**A:** Read-only, synced selection (Recommended)
**Effect:** Source pane is read-only with two-way selection sync; app reloads when the file changes on disk. Editing Turtle is a non-goal.

### 2026-11-29 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] What should appear as nodes and edges in the diagram?
**Options offered:** Classes + subClassOf · Object properties as edges · Restrictions as edges · Individuals + their links (multi-select)
**A:** Classes + subClassOf, Object properties as edges, Restrictions as edges, Individuals + their links
**Effect:** All four element kinds are drawn; each becomes a functional requirement.

### 2026-11-29 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the app run on the one computer?
**Options offered:** Local web app in browser (Recommended) · Desktop app window · Leave it to /plan
**A:** Local web app in browser (Recommended)
**Effect:** App is a local server started from the terminal with the UI in the browser, bound to localhost only.

### 2026-11-29 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] The saved layout goes next to the ontology. How should it look on disk?
**Options offered:** <name>.layout.json (Recommended) · Inside the .ttl as annotations · Standard diagram format
**A:** <name>.layout.json (Recommended)
**Effect:** Layout saved as a sibling JSON file (`x.owl.ttl` → `x.owl.layout.json`) keyed by element IRI; the .ttl is never modified.

### 2026-11-29 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] When the .ttl changes after a layout was saved (elements added, renamed or removed), what should happen on open or reload?
**Options offered:** Keep known, place new (Recommended) · Re-run full auto-layout · Ask the user each time
**A:** Keep known, place new (Recommended)
**Effect:** Added a requirement: saved positions are kept, new elements are placed without moving the rest, removed ones are dropped on next save, and the user sees a count of new/removed.

### 2026-11-29 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the user reshape an edge when dragging it?
**Options offered:** Free bend points (Recommended) · Orthogonal (right-angle) routing · Curves with one handle
**A:** Orthogonal (right-angle) routing
**Effect:** Edges are orthogonal; auto-layout produces orthogonal routes and dragging an edge moves one of its segments.

### 2026-11-29 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] How big are the ontologies you expect to open in the MVP? (Your samples have 10–50 elements.)
**Options offered:** Up to ~200 elements (Recommended) · Up to ~1,000 elements · Large (thousands)
**A:** Up to ~200 elements (Recommended)
**Effect:** NFR: up to ~200 drawn elements, auto-layout within a few seconds, smooth dragging. Filtering/collapsing is a non-goal.

### 2026-11-29 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] A browser page can't learn a file's real path, and the layout must be saved next to the .ttl. How should the user open a file?
**Options offered:** CLI arg + in-app file browser (Recommended) · Only a path on the command line · Browser upload + download layout
**A:** CLI arg + in-app file browser (Recommended)
**Effect:** Files open from a path given at start-up or from an in-app file browser served by the local server, limited to a start folder.

### 2026-11-29 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] The user has hand-placed some nodes and edges, then presses auto-layout. What happens?
**Options offered:** Re-layout all, undo available (Recommended) · Pinned nodes stay · Confirm first
**A:** Re-layout all, undo available (Recommended)
**Effect:** Auto-layout replaces all positions and routes; undo restores the previous layout. Pinning is a non-goal.

### 2026-11-29 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] What text should a node or edge show?
**Options offered:** rdfs:label, fallback prefixed name (Recommended) · Prefixed name always · User can toggle
**A:** rdfs:label, fallback prefixed name (Recommended)
**Effect:** Labels use rdfs:label, falling back to the prefixed name; full IRI in a tooltip.

### 2026-11-29 · spec · Q12
**Asked by:** Claude
**Q:** [spec · clarifying question] Datatype properties and annotations (e.g. :level, :status, skos:definition) — how should they show up?
**Options offered:** Not drawn; in a details panel (Recommended) · Listed inside the class box · Not shown at all
**A:** Not drawn; in a details panel (Recommended)
**Effect:** Annotations and datatype properties are not drawn; they appear in a details panel for the selected element.

### 2026-11-29 · spec · Q13
**Asked by:** Claude
**Q:** [spec · clarifying question] When is the layout written to disk?
**Options offered:** Explicit Save + unsaved warning (Recommended) · Autosave on every change
**A:** Explicit Save + unsaved warning (Recommended)
**Effect:** Explicit Save (button and Ctrl/Cmd-S), unsaved-changes marker, warning before leaving or opening another file.

### 2026-11-29 · spec · Q14
**Asked by:** Claude
**Q:** [spec · clarifying question] What if the file is not valid Turtle, or the reloaded file breaks while open?
**Options offered:** Show error, keep last good diagram (Recommended) · Show error, clear diagram
**A:** Show error, keep last good diagram (Recommended)
**Effect:** Parse errors shown with line number; on reload the last good diagram stays with an error banner until the file parses again.

### 2026-11-29 · spec · Q15
**Asked by:** Claude
**Q:** [spec · clarifying question] Should the MVP export the diagram as an image?
**Options offered:** SVG export (Recommended) · SVG and PNG · No export in MVP
**A:** SVG export (Recommended)
**Effect:** Added a should-have requirement for SVG export; PNG is a non-goal.

### 2026-11-29 · spec · Q16
**Asked by:** Claude
**Q:** [spec · clarifying question] Should undo/redo cover every layout edit (node drag, edge segment drag, label drag, auto-layout)?
**Options offered:** Yes, multi-step undo/redo (Recommended) · Only undo of auto-layout
**A:** Yes, multi-step undo/redo (Recommended)
**Effect:** Multi-step undo/redo over all layout edits within a session.

### 2026-11-29 · spec · Q17
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0001 (new app `ontology-diagram-editor`, FR-1–FR-24, the defaults listed above) as written in docs/specs/0001-ontology-drawing-app/spec.md?
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Spec set to `approved`; idea set to `specified`; ideas and specs indexes updated. Defaults approved without separate questions: `owl:imports` not followed; undeclared IRIs as dashed external nodes; `@en` labels preferred; individuals typed with a restriction get a restriction edge; renames treated as remove + add.

### 2026-11-29 · plan · Q18
**Asked by:** Claude
**Q:** [plan · tech stack] The repo has no language yet, so the first task will be /add-language. Which stack should ontology-diagram-editor use?
**Options offered:** TypeScript end-to-end (Recommended) · Python server + TS browser UI · Python + desktop-ish UI
**A:** TypeScript end-to-end (Recommended)
**Effect:** Node.js server + browser UI, both TypeScript; N3.js for Turtle, ELK.js for layout. T1 of the plan is `/add-language js-ts`. Recorded in ontology-diagram-editor/ADR-0001.

### 2026-11-29 · plan · Q19
**Asked by:** Claude
**Q:** [plan · diagram rendering] How should the diagram be drawn and edited in the browser?
**Options offered:** Own SVG renderer + ELK (Recommended) · JointJS core + ELK · maxGraph + ELK
**A:** Own SVG renderer + ELK (Recommended)
**Effect:** The app owns its layout model and renders it to SVG with Preact; drag, segment drag, label drag, undo, zoom/pan are written in the app. Recorded in ontology-diagram-editor/ADR-0001 and ADR-0002.

### 2026-11-29 · plan · Q20
**Asked by:** Claude
**Q:** [plan · scaffold] The new app needs scaffolding (apps/ontology-diagram-editor, registered in components.json), and the spec then moves into the app folder. When?
**Options offered:** Now, during /plan (Recommended) · As task T1 of /implement
**A:** Now, during /plan (Recommended)
**Effect:** App scaffolded with `tools/monorepo/new.sh app ontology-diagram-editor`; spec folder moved to `apps/ontology-diagram-editor/docs/specs/0001-ontology-drawing-app/`; root ADR-0018 records the new app.

### 2026-11-29 · plan · Q21
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0001 as written in apps/ontology-diagram-editor/docs/specs/0001-ontology-drawing-app/plan.md and tasks.md? It uses TypeScript end-to-end with a thin 127.0.0.1 Node server; Preact, N3.js and ELK.js in the browser; 11 app components (max Ce 4, no cycles); a sorted-key layout file v1; and 28 tasks starting with /add-language js-ts. Approving also accepts root ADR-0018 and app ADRs 0001–0003.
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Plan set to `approved`; root ADR-0018 and ontology-diagram-editor/ADR-0001–0003 set to `accepted`; idea set to `planned`; ideas and specs indexes updated.

### 2026-11-30 · implement · Q22
**Asked by:** Claude
**Q:** [implement · deviation] T28 asks for green e2e runs in all three browsers. Chromium and WebKit pass all 24 end-to-end tests, but Playwright's Firefox build (Firefox 159, firefox-1572) won't start on this Mac (macOS 27.2.1, "Could not find profile folder"). A bare firefox.launch() fails too, inside and outside the sandbox, so it isn't the app. What should T28 require?
**Options offered:** Accept Chromium+WebKit (Recommended) · Leave T28 open · Drop Firefox from the spec
**A:** Drop Firefox from the spec
**Effect:** Spec NFR "Platform" now names current Chrome and Safari on macOS; the plan's verification text and T28 say Chromium and WebKit; the Playwright `all` project runs Chromium and WebKit only.

### 2026-11-30 · implement · Q23
**Asked by:** Claude
**Q:** [implement · deviation] T28 also asks for the /arch-metrics result to be 'pass'. System level passes. App level is 'warn': no violations, no cycles, CC max 10, Ce max 4. The warnings come from cohesion H = 1 in one-file components (H = (R+1)/N can't reach 1.5 when N = 1) and distance D > 0.5 for app-shell and server (Props interfaces count as abstract). How should T28 treat this?
**Options offered:** Accept 'warn' (Recommended) · Refactor until 'pass' · Fix the metric via ADR
**A:** Accept 'warn' (Recommended)
**Effect:** T28 ticked with the app-level result `warn` (no fail threshold, boundary or cycle violated); no threshold changed. The reason is noted in tasks.md.
