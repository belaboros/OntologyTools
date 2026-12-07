# 0019 · Frames chosen by the user in the diagram and stored in the layout files, not in the ontology

- **Status:** done
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-12-07
- **Spec:** [0019-frames-in-the-layout-files](../../apps/ontology-diagram-editor/docs/specs/0019-frames-in-the-layout-files/spec.md)

## Original idea

> let's reopen and improve the "frame holding child shapes" feature:
> - move this capability from the ontology.owl.ttl file to the visual diagram layout ontology.owl.ttl.L*.json files
>
> Intended way of working
> - a user select a rectangle and converts it to a frame
> - then the user selects which child shapes should be inside the frame
> - then the user can move the frame and resioze it to a preferred position
>
> Business value:
> - frames are more intuitive for human to explain the whole-part & generic-special kinds of relations
> - reduce the number of arrows in the diagram (especially on level-3 and level4
>
> Ontology:
> Keep the existing frames: Environment, Productionization
>
> Planned new frames:
> - PlatformResource: DataProduct, Dashboard, AnalyticalApplication, ML model, AI model, AI application, TeamPlatformResource, FundedPlatformResource, PersonalPlatformResource
> - Budget: WorkloadBudget, CollectiveLabBudget, PersonalEngineerBudget
> - Department: ProductDepartment, PlatformDepartment
> - Team: ProductTeam, PlatformTeam

Context (not part of the idea; written by Claude):

- **The feature to reopen:** idea [0006](0006-draw-containers-from-annotation.md), [spec 0006](../../apps/ontology-diagram-editor/docs/specs/0006-draw-containers-from-annotation/spec.md) (implemented). Today the annotation `:drawAs` in the ontology decides what is a frame and what is inside it. The layout files hold only each frame's position and size. Moving and resizing frames already works (FR-9, FR-10).
- **What the idea reverses in spec 0006:** two non-goals, "Changing membership on the diagram" and frames from `rdfs:subClassOf`. All planned new frames are class → subclass relations in the ACME ontology v4.0.
- **Related decisions:** app ADRs [1004](../../apps/ontology-diagram-editor/docs/architecture/adr/1004-layout-file-per-visibility-level.md) (one layout file per level), [1007](../../apps/ontology-diagram-editor/docs/architecture/adr/1007-layout-file-format-v2-with-frames.md) (layout file format with frames) and [1008](../../apps/ontology-diagram-editor/docs/architecture/adr/1008-frames-in-the-visible-graph-and-the-layout.md) (frames in the visible graph and the layout).

Open points for `/spec` (all answered in Q2 – Q11):

- Frames are defined per level and also apply at the more detailed levels, which can add shapes to them (Q1). Still open: can a more detailed level also remove an inherited frame or take a shape out of it, and do a frame's position and size stay separate per level, as today?
- What happens to `:drawAs` in the ontology and in the editor: removed, or still read? How are the existing frames (Environment, Productionization) carried over?
- Which shapes can be put in a frame: any shape, or only those related to the frame's owner? Which arrows does membership hide?
- `FundedPlatformResource` is a subclass of `TeamPlatformResource`, which is itself in the planned PlatformResource frame: is it nested in a TeamPlatformResource frame, or placed next to it with its arrow kept?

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

### 2026-12-07 · idea · Q1
**Asked by:** Claude
**Q:** (open point for `/spec`, listed in this file and in chat) There is one layout file per level: is a frame defined separately on each level, or once for all levels?
**Options offered:** free text
**A:** "Frames should be defined per level and apply for the more detailed levels. NOTE: There could be extra shapes to be added to the frame at the more detailed levels."
**Effect:** Answers the open point: a frame defined at level N also applies at the levels above N (more detailed), where more shapes can be added to it. The open point now lists only what is left to decide.

### 2026-12-07 · spec · Q2
**Asked by:** Claude
**Q:** [spec · scope] Which scope does idea 0019 (frames stored in the layout files) have? The code changes are all in the diagram editor. The only other files touched would be the ACME v4.0 ontology and its four layout files, which the other app (domain-ai-expert) reads as an ontology but never draws.
**Options offered:** App: diagram editor (Recommended): spec lives in apps/ontology-diagram-editor, like spec 0006, which also changed the ACME ontology alongside the editor; no contract, library or registered dataset changes · System: spec lives in docs/specs, like the ACME ontology specs 0010, 0011, 0013 and 0017
**A:** "App: diagram editor (Recommended)"
**Effect:** Scope is `ontology-diagram-editor`; the spec lives in the app.

### 2026-12-07 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] What happens to the annotation `:drawAs`, which today decides the frames from inside ontology.owl.ttl?
**Options offered:** Remove it everywhere (Recommended): the editor ignores :drawAs, and it is deleted from the ACME ontology; frames have one source, the layout files; any other ontology that uses :drawAs loses its frames until the user makes them in the diagram · Import once, then ignore: when a level has no frame definitions in its layout files yet, the editor takes the frames from :drawAs as a start; after the first save only the layout files count; more code to keep · Keep both: frames from :drawAs and frames made by the user exist side by side; needs rules for conflicts, such as removing a frame that the ontology asks for
**A:** "Remove it everywhere (Recommended)"
**Effect:** The layout files are the only source of frames; `:drawAs` goes from the editor and the ACME ontology.

### 2026-12-07 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] Which shapes may the user put inside a frame? Example: the frame Budget, and the shapes WorkloadBudget (a subclass of Budget) and Engineer (no direct arrow to Budget).
**Options offered:** Only directly linked shapes (Recommended): a shape can go in only if the ontology has a direct link between it and the frame's owner (subclass, instance, part, ...), so being inside always stands for a real relation: WorkloadBudget yes, Engineer no · Any shape: full freedom, like draw.io containers; a frame can then suggest a whole-part or generic-special relation that the ontology does not contain · Any shape, with a warning: any shape can go in, but the editor says so when the ontology has no direct link between it and the owner
**A:** "Only directly linked shapes (Recommended)"
**Effect:** Membership requires a direct link between owner and member in the ontology.

### 2026-12-07 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] Which arrows disappear when a shape is put inside a frame? Arrows to other shapes, and arrows between two shapes in the same frame, always stay.
**Options offered:** All between owner and member (Recommended): every arrow directly between the frame's owner and that member is hidden, in both directions; fewest arrows and one simple rule; the details panel still lists the relations · Only subclass, instance, part-of: arrows that mean generic-special or whole-part are hidden; any other arrow, such as 'uses' or 'pays for', stays; the editor must then know which properties mean 'part of' (hasPart and its sub-properties) · User chooses per member: when adding a shape, the user picks which of its arrows to the owner the frame replaces; most control, most clicks, and more to store
**A:** "All between owner and member (Recommended)"
**Effect:** Every arrow directly between owner and member is hidden, in both directions.

> **Correction to Q5 (Claude, 2026-12-07):** the option said "the details panel still lists the relations". That is not how the editor works today: the panel leaves out relations that are drawn as arrows. The spec therefore requires the panel to list the relations that a frame hides. The user was told before Q10.

### 2026-12-07 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] After converting a shape to a frame (for example Budget), how should the user choose which shapes go inside?
**Options offered:** Checklist in details panel (Recommended): select the frame; the panel on the right lists every shape linked to it, each with a checkbox and its relation (WorkloadBudget: subclass); tick to put in, untick to take out; shows exactly what is allowed, and dragging a shape never changes membership by accident · Drag in and out: drop a shape on the frame to put it in, drag it out to remove it, as in draw.io; today dragging a member past the border makes the frame grow, so that behaviour would have to change; shapes without a link to the owner are refused · Both: checklist and dragging; most convenient, most work, and the frame no longer grows when a member is dragged past its border
**A:** "Checklist in details panel (Recommended)"
**Effect:** Membership changes only through a checklist in the details panel; dragging keeps its spec 0006 behaviour.

### 2026-12-07 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] A frame made at level 2 also applies at levels 3 and 4, where shapes can be added (your answer Q1). Can level 3 also undo something it got from level 2: drop the frame, or take a shape out of it?
**Options offered:** No, only add (Recommended): a frame or member is removed at the level where it was added, and then disappears from all more detailed levels too; simple and predictable: more detail never contradicts the simpler picture; the panel shows which level an inherited member comes from · Yes, each level can override: level 3 can drop the frame or take out a member, while level 2 keeps it; more freedom, but the files must also store removals, and the levels can contradict each other
**A:** "No, only add (Recommended)"
**Effect:** Levels only add to inherited frames; inherited frames and members are read-only and show their level.

### 2026-12-07 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] FundedPlatformResource is a subclass of both PlatformResource and TeamPlatformResource, and a shape can be inside only one frame. How should the ACME diagram show it at levels 3 and 4?
**Options offered:** Flat, next to the others (Recommended): as your idea lists it: directly inside the PlatformResource frame, beside TeamPlatformResource, with its subclass arrow to TeamPlatformResource kept · Nested frame: TeamPlatformResource becomes a frame inside the PlatformResource frame and holds FundedPlatformResource; one arrow fewer, one more frame border (each option had an ASCII sketch)
**A:** "Flat, next to the others (Recommended)"
**Effect:** FundedPlatformResource is a direct member of the PlatformResource frame; its arrow to TeamPlatformResource stays.

### 2026-12-07 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] Who puts the frames into the ACME v4.0 layout files: the two existing ones (Environment, Productionization) and the four new ones (PlatformResource, Budget, Department, Team)?
**Options offered:** Claude adds, you arrange (Recommended): the implementation delivers all six frames with their members in the layout files, keeping existing positions where possible; you then move and resize them to taste; a test can check that the frames are there · Only the two existing ones: Environment and Productionization are carried over unchanged; you make the four new frames yourself in the editor, as a first real use of the feature
**A:** "Claude adds, you arrange (Recommended)"
**Effect:** The spec requires all six frames in the ACME layout files.

### 2026-12-07 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] You tick WorkloadBudget in the checklist of the Budget frame, but WorkloadBudget currently sits far away on the diagram. What should happen?
**Options offered:** Shape moves into frame (Recommended): the shape jumps to a free spot inside the frame, and the frame grows if it needs room; other shapes stay put; when unticked, the shape moves to a free spot just outside the frame · Frame grows around shape: the shape stays where it is and the frame stretches to include it; your arrangement is kept, but the frame can become huge and cover shapes that are not members
**A:** "Shape moves into frame (Recommended)"
**Effect:** Ticking places the shape inside the frame, unticking just outside it; other shapes stay put.

### 2026-12-07 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] Level 3 has shape X inside frame A. Later, at level 2, you put X inside another frame B. Level 3 inherits that, but X can be in only one frame. What should happen?
**Options offered:** Level 2 wins, with a message (Recommended): X moves to frame B at levels 2, 3 and 4, and a message says it was taken out of frame A at level 3; one undo at level 2 brings the old situation back · Refuse at level 2: the checkbox is disabled at level 2 with the reason 'in frame A at level 3'; you first go to level 3 and take X out of A; nothing changes at a level you are not looking at
**A:** "Level 2 wins, with a message (Recommended)"
**Effect:** The less detailed level wins a membership conflict, with a message; undo restores both levels.

### 2026-12-07 · spec · Q12
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0019 (apps/ontology-diagram-editor/docs/specs/0019-frames-in-the-layout-files/spec.md)? Scope: the diagram editor, plus the ACME v4.0 ontology and layout files. Must-haves: convert a shape to a frame and back with a button in the details panel; tick linked shapes to put them inside; arrows between owner and member are hidden and listed in the panel; frames pass on to more detailed levels, which can only add; frames are stored only in the layout files; :drawAs is removed; six ACME frames are delivered (level 3 goes from 62 to 46 arrows). Defaults I chose without asking: the PlatformResource frame starts at level 1; the ontology stays v4.0; a new subclass stays outside until you tick it; converting a frame back at its own level also releases members added at more detailed levels; old layout files keep their shapes but lose their frames. Open questions: none.
**Options offered:** Approve: the spec becomes 'approved' and the next step is /plan 0019 in a fresh session · Change something first: tell me what to change; the spec stays a draft until you approve it
**A:** "Approve"
**Effect:** Spec 0019 is `approved`, idea 0019 is `specified`.

### 2026-12-07 · implement · Q13
**Asked by:** Claude
**Q:** [implement · missing plan] (`/implement 0019` stopped, because there was no plan) Shall I start `/plan 0019` now in this session?
**Options offered:** free text
**A:** The user ran `/plan 0019`.
**Effect:** Plan 0019 was written before any code.

### 2026-12-07 · plan · Q14
**Asked by:** Claude
**Q:** [plan · approval] Do you approve plan 0019 (plan.md and tasks.md in apps/ontology-diagram-editor/docs/specs/0019-frames-in-the-layout-files/) and its two app ADRs? In short: (1) ADR-1012: layout file version 3 stores, for each frame, its box, whether it was made at this level, and the members this level adds; versions 1 and 2 still open. (2) ADR-1013: one function settles the choices of all four levels (the less detailed level wins), and each convert, tick or untick updates the more detailed levels at once, with one undo. (3) 11 tasks; no new component, dependency or library. Worth knowing: 'Convert to shape' can leave the shape overlapping a member, because the spec keeps both in place; the old drawAs rule tests are deleted; the ACME frames are made with the finished editor, dragged to free space, and shown to you as screenshots.
**Options offered:** Approve: the plan becomes 'approved', both ADRs 'accepted' (ADR-1007 is superseded), the idea 'planned'; next step /implement 0019 in a fresh session · Change something first: tell me what to change; the plan stays a draft and the ADRs stay proposed
**A:** "Approve"
**Effect:** Plan 0019 is `approved`, ADR-1012 and ADR-1013 are `accepted`, ADR-1007 is superseded by ADR-1012, idea 0019 is `planned`.
