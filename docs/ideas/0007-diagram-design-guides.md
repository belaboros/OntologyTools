# 0007 · Reusable design guides for diagrams

- **Status:** done
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-11-30
- **Spec:** [spec 0007](../../apps/ontology-diagram-editor/docs/specs/0007-diagram-design-guides/spec.md)

## Original idea

2026-11-30:

> IDEA: I like how you drew the diagrams.
> * The arrangement of shapes and edges looks beautiful
> * the shapes has a name and type with style
> * Let's save it as a reusable design guide for the application
> * there will be multiple design guides to choose from

Context: "the diagrams" are the two pages Claude drew while discussing ideas [0005](0005-environment-promotion-steps.md) and [0006](0006-draw-containers-from-annotation.md). Their visual rules are written down in [docs/research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md](../research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md). The page sources were not saved in the repo.

Screenshots of the two diagrams the idea refers to (light theme):

Option 2 of idea 0005, promotion steps:

![Option 2: three PromotionStep individuals between the LAB, DEV, ACC and PRD environments, each requiring its own ReviewAndApproval](../research/notes/ontology-diagram-style/option-2-promotion-steps.png)

Variant B of idea 0006, the productionization process drawn as a frame:

![Variant B: the three promotion steps and their approvals inside a frame named :Productionization, a :Process, linked by nextStep](../research/notes/ontology-diagram-style/variant-b-process-frame.png)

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

### 2026-12-01 · spec · Input from the user
**Asked by:** user
**Q:** (direction for the spec, not a question) "Let's work on idea 0007. Pain point: the current diagram looks messi. Let's fix the shapes first. Shapes should look like in "VARIANT B" in docs/research/02_ProductionizationProcessAlternatives/Productionization Process Options.html. Capture the propertis of components of the diagram and save it into a config file: - shape properties: text arrangement: in 2 lines for owl:Things; text font sizes; text font color; line width; line color; margins; shabe fill color; shape line color - line properties: line color; line width; arrow shape; arrow size; line shape: straight, orthogonal. Rules for layouting shapoes. Rules for layouting lines"
**Options offered:** —
**A:** —
**Effect:** Pain point and first slice set: shapes first, styled like Variant B, with every visual property in a config file (a design guide). The page's CSS values (fonts, colours, stroke widths, radii, 150×50 boxes) are the starting values.

### 2026-12-01 · spec · Q1
**Asked by:** Claude
**Q:** [spec · scope] Where should the design guide (config file) live and who uses it? I propose: scope = app ontology-diagram-editor only; guides are JSON files shipped with the app (e.g. apps/ontology-diagram-editor/design-guides/variant-b.json); the editor AND its draw.io export both read the same file.
**Options offered:** App-only, shipped JSON (Recommended) · App-only, next to the .ttl · System: library in libs/
**A:** "App-only. I prefer YAML format for the file format."
**Effect:** Scope = app `ontology-diagram-editor`. Design guides are YAML files shipped with the app; the canvas and the draw.io export read the same guide.

### 2026-12-01 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] In Variant B, colour means 'existing' (grey) vs 'added by this option' (teal). The editor has no such notion. How should colours map in the editor?
**Options offered:** By element kind (Recommended) · One colour for everything · Kind + user highlight
**A:** "One-one line color for shapes of owl:Things, owl:Classes and Frames and the same color for the lines they own. Simlarly one-one fill color for the shapes for owl:Things, owl:Classes and Frames."
**Effect:** The guide has one line colour and one fill colour each for individuals (owl:Thing), classes and frames; an edge takes the line colour of the shape that owns it.

### 2026-12-01 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] What should the second text line show? Variant B shows ':LAB_to_DEV' / 'a :PromotionStep' for individuals and ':ProductionizationStep' / '⊑ :PromotionStep' for classes.
**Options offered:** Individuals + classes (Recommended) · Individuals only · Configurable per kind
**A:** Individuals + classes (Recommended)
**Effect:** Individuals show 'a :Type' (comma-joined) on line 2; classes show '⊑ :Superclass' or 'class'; external terms keep one line.

### 2026-12-01 · spec · Q4
**Asked by:** Claude
**Q:** [spec · scope] 'Fix the shapes first': should this spec also cover the line style (straight vs orthogonal, arrows) and the layout rules, or only shapes now and lines/layout in a later spec?
**Options offered:** Shapes + line style now (Recommended) · Shapes only · Everything in one spec
**A:** Shapes + line style now (Recommended)
**Effect:** This spec covers node, frame and edge looks plus line shape (straight | orthogonal), arrows and spacing values in the guide. Layout rules (layered rows, symmetric placement, label placement rules) go to a follow-up spec.

### 2026-12-01 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] Which shape 'owns' an edge, for its colour? E.g. a property edge from class :A to class :B, a type edge from individual :x to class :C, an assertion from :x to :y.
**Options offered:** The source shape (Recommended) · The target shape · Own colour per edge kind
**A:** The source shape (Recommended)
**Effect:** An edge (line, arrowhead and label) takes the line colour of its source shape.

### 2026-12-01 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] Shapes and arrowheads: Variant B draws classes as rectangles (radius 2), individuals as pills, and every edge with a solid filled triangle. Today subclass edges have a hollow triangle (UML style) and type edges are dashed. Keep those distinctions?
**Options offered:** Keep distinctions (Recommended) · Pure Variant B
**A:** Keep distinctions (Recommended)
**Effect:** Arrowhead shape and dash pattern are set per edge kind in the guide: solid triangle by default, hollow triangle for subclass, dashed rdf:type.

### 2026-12-01 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] Straight vs orthogonal lines: Variant B uses straight lines clipped to the box borders. How should the line shape be set?
**Options offered:** One setting, default straight (Recommended) · Per edge kind · One setting, default orthogonal
**A:** One setting, default straight (Recommended)
**Effect:** One `lineShape: straight | orthogonal` for all edges; the Variant B guide uses straight; bend points a user dragged are kept.

### 2026-12-01 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] Choosing a guide: the original idea says there will be several design guides to choose from. How much of that now?
**Options offered:** One guide now, picker later (Recommended) · Two guides + picker now · One guide + CLI flag
**A:** One guide now, picker later (Recommended)
**Effect:** Ship one guide (variant-b) as the default; format and loader allow several files; a picker is a non-goal here.

### 2026-12-01 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] Saved layouts: boxes grow from 32 px to 50 px high (min. 150 px wide), so diagrams laid out before may overlap. What should happen when an existing layout file is opened?
**Options offered:** Keep positions, user re-runs layout (Recommended) · Auto-spread on open
**A:** Keep positions, user re-runs layout (Recommended)
**Effect:** Stored positions are kept and box sizes come from the guide; overlaps may appear until the user runs auto-layout; layout file format unchanged.

### 2026-12-01 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] Variant B has light and dark colours. The editor canvas is light only today. Should the guide carry dark-theme colours too?
**Options offered:** Light only now (Recommended) · Light + dark
**A:** Light only now (Recommended)
**Effect:** One (light) colour set per guide; dark theme is a non-goal.

### 2026-12-01 · spec · Q11
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0007 (apps/ontology-diagram-editor/docs/specs/0007-diagram-design-guides/spec.md)? Scope: the ontology-diagram-editor app only. Must-haves: a YAML guide 'variant-b' that the canvas, auto-layout and draw.io export all read (FR-1). Shape properties: outline, fill, line colour/width, sizes, margins, per-line fonts (FR-2). One fill and one line colour each for individuals, classes and frames, with every edge in its source shape's colour (FR-3). Two text lines: 'a :Type' for individuals, '⊑ :Super' or 'class' for classes (FR-4). Edge kinds set their own arrowhead and dash; subclass is a hollow triangle and rdf:type is dashed (FR-5). lineShape is straight or orthogonal, default straight (FR-6). A broken guide stops the start with the file, key and reason (FR-8). Saved positions are kept and box sizes are recalculated (FR-10). Should-have: layout spacing in the guide (FR-7). Not included: a guide picker, layout rules, a dark theme. Open questions: none.
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Spec 0007 approved; idea set to specified. Next: /plan 0007.

### 2026-12-01 · plan · Q12
**Asked by:** Claude
**Q:** [plan · design choice] With lineShape: straight, what should dragging a line do? Today a drag moves one orthogonal segment. Spec 0007 keeps saved bend points but doesn't say how a user adds new ones in straight mode.
**Options offered:** Select only (Recommended) · Drag adds a waypoint
**A:** Select only (Recommended)
**Effect:** In straight mode a press on a line selects it and a drag does not change its route; `moveSegment` is used only with `orthogonal`. draw.io-style waypoint editing is left for a later spec.

### 2026-12-01 · plan · Q13
**Asked by:** Claude
**Q:** [plan · design choice] AC-9 needs a way to start the app with a broken guide, and the orthogonal-mode e2e tests need an orthogonal test guide. How should the app find a guide file other than the shipped variant-b.yaml?
**Options offered:** Env var override (Recommended) · Tests only
**A:** Env var override (Recommended)
**Effect:** New optional app variable `DIAGRAM_EDITOR_GUIDE_FILE` (default: the shipped `design-guides/variant-b.yaml`), for developers and tests; not a guide picker.

### 2026-12-01 · plan · Q14
**Asked by:** Claude
**Q:** [plan · design choice] Variant B's colours: teal #0e7490 on #ddf1f6, grey #8a94a3 on #eef0f3, frame fill #f2fafc. Which kind gets which colour? External terms stay grey and dashed, and you approve the final look on the AC-12 screenshot.
**Options offered:** Individuals teal, classes grey · Classes teal, individuals grey · Three distinct hues
**A:** Individuals teal, classes grey
**Effect:** variant-b: individuals teal (#0e7490 on #ddf1f6), classes grey (#8a94a3 on #eef0f3), frames teal border on #f2fafc, external terms grey dashed.

### 2026-12-01 · plan · Q15
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0007 (apps/ontology-diagram-editor/docs/specs/0007-diagram-design-guides/plan.md, 23 tasks)? In short: a new design-guide component that the server loads and checks at start-up with the yaml and zod packages; it exits with code 78 and prints file: key: reason on errors (ADR-1010). The guide reaches the browser through /api/session and is passed explicitly to drawing, layout and draw.io export. The route invariant follows lineShape, and edits refit route ends so saved bend points stay (ADR-1011). Includes one spec change: a fourth guide group, `canvas`, for grid, selection, rubberband and alignment-guide colours, because AC-2 bans hex colours in src/ui/diagram. The spec's Readability line gets updated to match.
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Plan 0007 approved; app ADR-1010 and ADR-1011 accepted; spec NFR "Readability" now names four groups (`canvas` added, FR-11 lives there); idea set to planned. Next: /implement 0007.

### 2026-12-01 · implement · Q16
**Asked by:** Claude
**Q:** [implement · deviation] Spec 0007 AC-5 expects individual :LAB_to_DEV to show the lines `:LAB_to_DEV` and `a :PromotionStep`. But in the test ontology (acme-v5.owl.ttl) it has rdfs:label "promotion LAB → DEV", and :PromotionStep has label "PromotionStep". FR-4 says names, types and superclasses are shown as labels, the way the editor shows names today. So the editor will draw `promotion LAB → DEV` / `a PromotionStep`. Which one is right?
**Options offered:** Labels, fix AC-5 (Recommended) · Prefixed names
**A:** Labels, fix AC-5 (Recommended)
**Effect:** FR-4 stands. Spec 0007 AC-5 now names the labels the editor draws: `promotion LAB → DEV` and `a PromotionStep`.

### 2026-12-01 · implement · Q17
**Asked by:** Claude
**Q:** [implement · user check] Spec 0007 AC-12 / task T22: do you approve the two new screenshot baselines, compared with Variant B on the research page? (1) AC-12, ACME promotion steps at level 2 in variant-b (`test/e2e/design-guide.spec.ts-snapshots/acme-promotion-variant-b-chromium-darwin.png`). (2) The refreshed spec 0006 frames screenshot, replacing `frames.spec.ts-snapshots/frames-level2-chromium-darwin.png`. Shapes, text lines, colours and straight lines follow the guide; node placement and label overlaps are still today's auto-layout, which the follow-up layout spec addresses.
**Options offered:** Approve both · Changes needed
**A:** Approve both
**Effect:** Both baselines kept (AC-12 met); the spec 0006 frames baseline is replaced by the variant-b picture.

### 2026-12-02 · change request · Q18
**Asked by:** user
**Q:** Fix the colours of the current diagram and change `design-guides/variant-b.yaml`: keep the current grey for classes and the current blue/green (teal) for instances. A class drawn as a frame should also be grey, and an instance drawn as a frame also teal.
**Options offered:** none (direct request)
**A:** As requested.
**Effect:** Spec 0007 FR-3 changed: a frame takes the colours of its owner's kind. The guide's `shapes.frame` keeps outline, padding, label, emptySize and the label fonts (without colour), and gets `class`, `individual` and `external` blocks with `fill`, `stroke` and `textColors`. variant-b: class frames `#8a94a3` on `#f6f7f9`, individual frames `#0e7490` on `#f2fafc` (as before), external frames grey dashed on white. AC-3 and AC-10 tests check each kind. The spec 0006 and 0007 screenshot baselines still pass (the change is within their tolerance), so they were not refreshed.
