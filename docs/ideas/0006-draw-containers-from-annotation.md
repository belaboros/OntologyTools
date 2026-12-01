# 0006 · Draw annotated part-whole links as containers

- **Status:** done
- **Scope:** app `ontology-diagram-editor`
- **Captured:** 2026-11-30
- **Spec:** [0006-draw-containers-from-annotation](../../apps/ontology-diagram-editor/docs/specs/0006-draw-containers-from-annotation/spec.md) (approved)
- **Plan:** [plan](../../apps/ontology-diagram-editor/docs/specs/0006-draw-containers-from-annotation/plan.md) (approved)

## Original idea

2026-11-30, the question that led to it:

> What are the options to introduce a named "productionization" process and show it visually on the diagram of option 2?

2026-11-30, the choice:

> I. like Option 2 with variant B.
>
> What is needed to be able to visualize it in the ontology?

2026-11-30, the idea:

> IDEA: Variant B
> * explicit display annotation: hasStep :drawsAs "container"
> * the user can annotate some of the content in the ontology to be displayed as a rectangle to hold its components

Context:
- "Option 2" is the promotion-step model of idea [0005](0005-environment-promotion-steps.md). "Variant B" has the same ontology as Variant A: a `:Productionization` individual of a new `:Process` class, `:hasStep` (a sub-property of the existing `:hasPart`) to the three steps, and `:nextStep` between them. B draws the `:hasStep` links as a frame named after the process around the steps, instead of as arrows.
- In chat Claude wrote the annotation as `:drawAs "container"`; the idea above says `:drawsAs`. The spec settles the name.
- Today the editor has no frames or groups: the graph is flat ([graph.ts](../../apps/ontology-diagram-editor/src/model/graph.ts)) and ELK lays it out flat. The precedent for an annotation the editor reads is `level`, matched by local name in any namespace ([levels.ts](../../apps/ontology-diagram-editor/src/reader/levels.ts)).
- An annotation is better than the convention "every sub-property of `:hasPart` is a frame", because `:AcmeAnalyticalPlatform :hasPart :LAB , :DEV , :ACC , :PRD` would then also become a frame.
- Components Claude listed as affected: diagram-model, ontology-reader, `visibleGraph`, layout model and document-codec (format version bump and app ADR, ADR-0003/0004), layout-editing, auto-layout (ELK compound nodes), diagram-view, drawio-export (draw.io containers).
- Open point raised: what belongs inside the frame. Only the `hasStep` targets are members; in the picture the approvals sit inside too.

Diagrams of variants A–D: [docs/research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md](../research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md).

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

### 2026-11-30 · idea · Q1
**Asked by:** user
**Q:** What are the options to introduce a named "productionization" process and show it visually on the diagram of option 2?
**Options offered:** free text
**A:** Claude published a page with four variants: (A) a `:Productionization` process individual with `:hasStep ⊑ :hasPart` and `:nextStep` (recommended; `:nextStep` can be inferred with a property chain `toEnvironment ∘ inverse(fromEnvironment)`); (B) the same model drawn as a frame (needs an editor feature); (C) the P-Plan vocabulary (`p-plan:Plan`, `isStepOfPlan`, `isPrecededBy`); (D) a `:ProductionizationStep` class only.
**Effect:** none yet.

### 2026-11-30 · idea · Q2
**Asked by:** Claude
**Q:** [Claude] Should I add Option 2 with Variant A (optionally with the P-Plan link) to `acme-analytical-platform-v3.owl.ttl`, or would you rather go a different way?
**Options offered:** free text
**A:** I. like Option 2 with variant B.
**Effect:** Variant B chosen.

### 2026-11-30 · idea · Q3
**Asked by:** user
**Q:** What is needed to be able to visualize it in the ontology?
**Options offered:** free text
**A:** Claude answered: (1) the Variant A Turtle in the ontology; (2) a display hint naming the property to draw as a frame, either the convention "sub-properties of `:hasPart`" or an explicit annotation (recommended); (3) a new editor feature touching the components listed above. Suggested order: add the Turtle now, then `/idea` and `/spec` for the frames.
**Effect:** none yet.

### 2026-11-30 · idea · Q4
**Asked by:** Claude
**Q:** [Claude] Should I do step 1 now and add the Turtle to `acme-analytical-platform-v3.owl.ttl`, with the `:drawAs "container"` hint on `:hasStep`?
**Options offered:** free text
**A:** Let's create both ideas. (followed by the three IDEA blocks, captured as 0005, this idea and 0007)
**Effect:** The ontology was not changed; captured as ideas 0005, 0006 and 0007.

### 2026-11-30 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] Scope: this changes only the ontology-diagram-editor app (reader, model, layout file, auto-layout, view, draw.io export), plus adding the annotation to v4 of the ACME ontology so there is something to draw. Is 'app ontology-diagram-editor' the right scope?
**Options offered:** Editor app only (Recommended) · Editor only, no data edit · System
**A:** Editor app only (Recommended)
**Effect:** Scope is app `ontology-diagram-editor`; the spec lives in `apps/ontology-diagram-editor/docs/specs/0006-…`. Annotating the ACME ontology is a small data edit in the same change.

### 2026-11-30 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] What should the annotation be called and where does it go? Like `level`, it would be matched by local name in any namespace.
**Options offered:** :drawAs "container" (Recommended) · :drawsAs "container" · :displayAs "container"
**A:** :drawAs "container" (Recommended)
**Effect:** The annotation is `drawAs` with value `"container"`, on an object property, matched by local name in any namespace.

### 2026-11-30 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] Which nodes go inside the frame? In Variant B the approvals sit inside, but only the three steps are hasStep targets.
**Options offered:** Only direct targets (Recommended) · Targets + their exclusive neighbours · Targets, transitively
**A:** Only direct targets (Recommended)
**Effect:** Members of a frame are exactly the objects of the annotated property's links from the owner. Other nodes may lie inside the frame but are not members.

### 2026-11-30 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] What happens to the process node itself (:Productionization) and its hasStep arrows?
**Options offered:** Frame replaces node (Recommended) · Node stays + frame
**A:** Frame replaces node (Recommended)
**Effect:** The owner is drawn as the frame, with its name and type at the bottom-left; the annotated links are not drawn as arrows; the owner's other edges attach to the frame border.

### 2026-11-30 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] Where should the `:hasStep :drawAs "container"` annotation go? Note: the spec 0005 check (`npm run check:promotion-steps`) requires every subject new in v4 to have `:level 2` and `:status :CONFIRMED`, so declaring `:drawAs a owl:AnnotationProperty` in v4 (at level 4, like other technical terms) would fail it.
**Options offered:** New v5 file (Recommended) · Edit v4, adjust the 0005 check · Edit v4, no declaration
**A:** New v5 file (Recommended)
**Effect:** A new `acme-analytical-platform-v5.owl.ttl` = v4 + the `:drawAs` declaration (level 4) + `:hasStep :drawAs "container"`. v4 and the 0005 check stay unchanged.

### 2026-11-30 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] How is the frame's size decided?
**Options offered:** Stored, resizable (Recommended) · Always fitted to members
**A:** Stored, resizable (Recommended)
**Effect:** Auto-layout fits the frame to its members; the user can resize it, never smaller than its members plus padding; the size is saved in the layout file.

### 2026-11-30 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] What if a member is itself a container owner (nesting), or a node is the target of two different containers?
**Options offered:** Nest; shared → arrow (Recommended) · No nesting at all
**A:** Nest; shared → arrow (Recommended)
**Effect:** Frames may nest. A node claimed by two frames joins one (first by owner IRI); the other link is drawn as an arrow. A link that would close a cycle is drawn as an arrow.

### 2026-11-30 · spec · Q12
**Asked by:** Claude
**Q:** [spec · clarifying question] When is the frame shown at a visibility level?
**Options offered:** When owner + link visible (Recommended) · Owner + ≥1 member visible
**A:** When owner + link visible (Recommended)
**Effect:** The owner is drawn as a frame when it is visible and the annotated property's links are visible at that level; members are the visible targets; with none, the frame is empty.

### 2026-11-30 · spec · Q13
**Asked by:** Claude
**Q:** [spec · clarifying question] `:hasStep` also appears between classes (the domain/range edge `:Process → :PromotionStep`, and any some/only restrictions). Which links become frames?
**Options offered:** Individual assertions only (Recommended) · Assertions and restrictions
**A:** Draw me one-one diagram for each to be able to see them visually and decide.
**Effect:** Claude drew both options and asked again (Q17).

### 2026-11-30 · spec · Q14
**Asked by:** Claude
**Q:** [spec · clarifying question] What happens when the user drags a member towards or past the frame's border?
**Options offered:** Frame grows (Recommended) · Move is clamped
**A:** Frame grows (Recommended)
**Effect:** Members always stay inside; the frame and its parent frames grow to enclose a moved member. Membership cannot be changed by dragging.

### 2026-11-30 · spec · Q15
**Asked by:** Claude
**Q:** [spec · clarifying question] How should clicks and drags on the frame behave?
**Options offered:** Border + label select (Recommended) · Whole interior selects
**A:** Border + label select (Recommended)
**Effect:** The frame's border band and name select the owner and drag the frame with its members; the empty interior behaves like the canvas (deselect, rubberband).

### 2026-11-30 · spec · Q16
**Asked by:** Claude
**Q:** [spec · clarifying question] How should Copy for draw.io (spec 0003) carry a frame?
**Options offered:** draw.io container (Recommended) · Plain rectangle · Not in this spec
**A:** draw.io container (Recommended)
**Effect:** A copied frame becomes a draw.io container cell with its copied members as children; members copied without their frame are plain shapes.

### 2026-11-30 · spec · Q17
**Asked by:** Claude
**Q:** [spec · clarifying question] Here is v5 at level 2 drawn both ways (focus on the hasStep links; environments and approvals left out for room). Which links of a `:drawAs "container"` property become frames?
**Options offered:** Individual assertions only (Recommended) · Assertions and class edges (each with an ASCII sketch)
**A:** Draw it in a beautiful diagram like Option2 and Variant B.
**Effect:** Claude drew both options as a page in the style of the research note and asked again (Q18).

### 2026-11-30 · spec · Q18
**Asked by:** Claude
**Q:** [spec · clarifying question] Having seen the two drawings (https://claude.ai/artifact/P4YCQkvrdCoexB4n2zxX7j), which links of a `:drawAs "container"` property become frames?
**Options offered:** Option A: individuals only (Recommended) · Option B: class edges too
**A:** Some of the class-level edges can also becom frames (if I add the :drawAs "container" property)
**Effect:** Class-level edges become frames only when the author opts in per edge; Claude asked where that opt-in annotation goes (Q19).

### 2026-11-30 · spec · Q19
**Asked by:** Claude
**Q:** [spec · clarifying question] So class-level frames are opt-in per edge. Where does that opt-in `:drawAs "container"` go? (Spec 0004 already reads `:level` from a restriction's own blank node, so a restriction can carry annotations.)
**Options offered:** On the restriction (Recommended) · Restriction + domain/range value · On the subject class
**A:** Restriction + domain/range value
**Effect:** `:drawAs "container"` on a property turns its individual facts into frames; on a some/only restriction blank node it turns that class edge into a frame; a second property value also turns the property's domain/range edge into a frame. Its name was asked next (Q20).

### 2026-11-30 · spec · Q20
**Asked by:** Claude
**Q:** [spec · clarifying question] What should the second property value be called, the one that also turns the property's domain/range edge into a frame?
**Options offered:** "container-with-schema" · "container-and-domain" · "container-everywhere"
**A:** "container-and-domain"
**Effect:** The second value is `"container-and-domain"`.

### 2026-11-30 · spec · Q21
**Asked by:** Claude
**Q:** [spec · clarifying question] Should the v5 ACME file also show a class-level frame, or only the Productionization fact frame?
**Options offered:** Fact frame only (Recommended) · Also a class frame
**A:** Can you draw a sample diagram, where the environment class contains all the LAB, DEV, ACC, PRD instances in a frame next to the Productionization frame.
**Effect:** Claude drew it (a class drawn as a frame around its instances, i.e. rdf:type links as membership) and asked again (Q23).

### 2026-11-30 · spec · Q22
**Asked by:** Claude
**Q:** [spec · clarifying question] Can a hasValue restriction (spec 0004, a class → individual edge) also opt in with `:drawAs "container"`?
**Options offered:** No, some/only only (Recommended) · Yes, hasValue too
**A:** I may not understand the implications of this question properly. Give me examples.
**Effect:** Claude drew examples from the ACME ontology and asked again (Q24).

### 2026-11-30 · spec · Q23
**Asked by:** Claude
**Q:** [spec · clarifying question] The Environment sample (page section "Sample") is a class drawn as a frame around its instances, so `rdf:type` becomes membership. It would be annotated on the class: `:Environment :drawAs "container"`. Should this spec include it, and should v5 use it?
**Options offered:** Include, use in v5 (Recommended) · Include, not in v5 · Later idea
**A:** Include, use in v5 (Recommended)
**Effect:** `:drawAs "container"` on a class draws it as a frame around its instances (rdf:type as membership). v5 also adds `:Environment :drawAs "container"`. Answers Q21.

### 2026-11-30 · spec · Q24
**Asked by:** Claude
**Q:** [spec · clarifying question] After the hasValue example (page section "Example"): can a hasValue restriction opt in with `:drawAs "container"`?
**Options offered:** No, stays an arrow (Recommended) · Yes, opt-in
**A:** No, stays an arrow (Recommended)
**Effect:** hasValue edges are never frames; `:drawAs` on a hasValue restriction is ignored.

### 2026-11-30 · spec · Q25
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0006? Summary: scope app ontology-diagram-editor (plus a new ACME v5 file, v4 unchanged); `drawAs` turns chosen links into frames, the owner drawn as a frame around its members; FR-1 property facts, FR-2 `"container-and-domain"` domain/range, FR-3 some/only restrictions (hasValue stays an arrow), FR-4 class instances; FR-5 one parent, no cycles, nesting; FR-7 levels; FR-8–10 auto-layout, moving, growing, resizing; FR-11 selection; FR-12 new layout-file version, old files open; FR-13 draw.io containers; FR-14 v5. Open questions: none (padding, hit band, handles, version number left to /plan).
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Spec set to approved; idea set to specified; indexes updated.

### 2026-11-30 · plan · Q26
**Asked by:** Claude
**Q:** [plan · spec correction] Spec 0006 FR-6 says "Both themes stay readable", and AC-6 asks for "a screenshot test in the light and the dark theme". The editor has no dark theme: the diagram's colours are fixed in style.ts, nothing reacts to prefers-color-scheme, and the repo has no screenshot tests yet. How should I fix the spec?
**Options offered:** One theme + screenshot (Recommended) · One theme, contrast check · Add a dark theme too
**A:** One theme + screenshot (Recommended)
**Effect:** Spec FR-6 now says frames are readable in the editor's one (light) theme; AC-6's screenshot test runs against a committed Chromium baseline, in that theme only.

### 2026-11-30 · plan · Q27
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0006? Summary: no new components and no new dependencies. The reader marks drawAs candidate edges; visibleGraph resolves them into a frame tree (FR-5, FR-7). The owner's box in Layout.nodes is the frame, and Layout.frames marks it. Layout file v2 gets a separate `frames` object and v1 still opens (ADR-0007). layout-editing gets frames.ts (move with descendants, grow ancestors, resize clamp). ELK lays frames out as compound nodes (ADR-0008). The view draws frames behind edges and nodes, with a 10 px border hit band and 8 resize handles. draw.io copies frames as containers. Padding is 16 px with a 40 px label band; an empty frame is 160×96. 14 tasks, starting with the v5 file and the AC-14 test. Accepting this also accepts ADR-0007 and ADR-0008.
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Plan 0006 approved; app ADR-0007 and ADR-0008 accepted; ADR-0004 superseded by ADR-0007; idea set to planned; indexes updated.

### 2026-12-01 · review · Q28
**Asked by:** Claude
**Q:** [review-spec · spec conflict] Spec 0006 AC-6 says that at level 2 in v5 there are "no `hasStep` edges". But FR-2 (and Q18/Q19) keep the class-level `:Process → :PromotionStep` hasStep property edge as an arrow, because v5 marks `:hasStep` only with `"container"`. The implementation follows FR-2: no hasStep assertion edges, the one property edge stays. How should the spec read?
**Options offered:** Reword AC-6 (Recommended) · Change v5 instead (`"container-and-domain"`) · Keep AC-6 literal, hide the edge another way
**A:** Reword AC-6 (Recommended)
**Effect:** AC-6 now asks for no `hasStep` assertion edges and says the class-level property edge stays (FR-2). Code and v5 unchanged; spec 0006 set to implemented, idea to done.


### 2026-12-01 · follow-up · Q29
**Asked by:** Claude
**Q:** [Claude] The three "review and approval" individuals (:Approval1–3) should be inside the Productionization frame in data/ontology-acme-analytical-platform/acme-analytical-platform-v5.owl.ttl. Which way to add them: A (new `:hasApproval` ⊑ `:hasPart` with drawAs "container"), B (reuse `:hasStep` with a wider range), or D (drawAs "container" on `:requiresApproval`, nesting each approval in its step)? (C, drawAs on the generic `:hasPart`, was advised against.)
**Options offered:** A (Recommended) · B · D
**A:** B, and ReviewAndApproval should also be a ProcessStep.
**Effect:** v5 data file only: new class `:ProcessStep` (level 4); `:PromotionStep` and `:ReviewAndApproval` are subclasses of it; `:hasStep` range widened to `:ProcessStep`; `:Productionization :hasStep :Approval1, :Approval2, :Approval3` added. No code, spec or test-fixture change.

### 2026-12-01 · follow-up · Q30
**Asked by:** Claude
**Q:** [Claude] You said you should be able to edit the ontology files (idea 0005 Q18). Spec 0006 AC-14 also pins them: its test requires v4's SHA-256 unchanged, v5 to be exactly v4 plus the drawAs triples, and the editor fixture `test/fixtures/acme-v5.owl.ttl` to be a byte-identical copy of v5. What should AC-14 become?
**Options offered:** Loosen it (Recommended) · Remove AC-14 · Loosen + refresh fixture
**A:** Loosen. The *.owl.ttl files will be edited both by me and you. Your modifications should not prevent me working with them.
**Effect:** FR-14 and AC-14 loosened: v5 parses and holds the `:drawAs` declaration and the two `drawAs "container"` annotations. No v4 hash, no exact v4→v5 diff, no fixture-equality check; the fixture stays a frozen copy for the editor's tests.

### 2026-12-01 · follow-up · Q31
**Asked by:** Claude
**Q:** [Claude] Spec 0006 FR-11 makes a frame's empty interior act like empty canvas, which causes both bugs the user reported (Bug-1: a tap inside a frame does not select it, unlike draw.io; Bug-2: a selected frame cannot be dragged from inside, while a selected node can). How should the interior behave?
**Options offered:** Like draw.io (Recommended): a click inside selects the frame, a drag from inside moves it with its members, Alt+drag starts a rubberband · Select only, no drag · Keep as specified
**A:** Like draw.io.
**Effect:** FR-11 and AC-11 changed: the whole frame (border, interior, name) takes presses like a node; a press on a member or a nested frame goes to that shape; Alt+drag from inside starts a rubberband, as on a node. App ADR superseding ADR-0008's hit-testing point.
