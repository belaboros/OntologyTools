# Spec 0006 · Draw annotated part-whole links as containers

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0006-draw-containers-from-annotation](../../../../../docs/ideas/0006-draw-containers-from-annotation.md)
- **Last updated:** 2026-12-01
- **Builds on:** [spec 0001](../0001-ontology-drawing-app/spec.md), [spec 0002](../0002-diagram-editor-visibility-levels-and-layout/spec.md), [spec 0003](../0003-copy-paste-diagram-into-drawio/spec.md) and [spec 0004](../0004-draw-hasvalue-restrictions/spec.md). Where this spec changes one of their requirements, it says so.

> **Retired check (2026-12-05):** the test of AC-14 on the ACME v5 file (`tools/ontology/acme-v5.test.mjs`) was removed by [spec 0015](../../../../../docs/specs/0015-ontology-as-directory/spec.md) (FR-13). It read a git-ignored file of the old flat ACME layout, which no longer exists. The ACME ontology now lives in `data/ontology-acme-analytical-platform-v4.0/`.

> **Replaced in part (2026-12-07):** [spec 0019](../0019-frames-in-the-layout-files/spec.md) replaces FR-1 to FR-5, FR-7, FR-12 and FR-14. The user now chooses the frames in the diagram, they are stored in the layout files, and `drawAs` has no effect. FR-6, FR-8 to FR-11 and FR-13 still hold.

## Problem
The ACME ontology v4 (spec [0005](../../../../../docs/specs/0005-environment-promotion-steps/spec.md)) models productionization as a `:Process` individual with three `:hasStep` links to its promotion steps. The editor draws every link as an arrow, so the process is a node with three arrows to its steps. A reader sees "these steps are one process" much faster when the process is a frame around its steps (Variant B in the [research note](../../../../../docs/research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md)). The same holds for a class whose few instances belong together, like `:Environment` with LAB, DEV, ACC and PRD.

The editor has no frames today: the graph is flat and laid out flat. The ontology author needs a way to say, in the ontology, which links are drawn as frames, because a fixed rule (for example "every sub-property of `:hasPart`") would also frame links that should stay arrows.

## Goals
- An ontology author marks, with one annotation `drawAs`, which links are drawn as frames: the facts of an object property, the domain/range edge of a property, a single `some`/`only` restriction, or a class's instances.
- The editor draws the owner of those links as a frame around its members, lays frames out, lets the user move and resize them, saves them per level, and copies them to draw.io as containers.
- Opening the new ACME v5 file at level 2 shows `:Productionization` as a frame around its steps and `:Environment` as a frame around its four environments (the "Sample" picture in the [interview page](https://claude.ai/artifact/P4YCQkvrdCoexB4n2zxX7j)).

## Non-goals
- Visual design guides and a choice between styles (idea [0007](../../../../../docs/ideas/0007-diagram-design-guides.md)). Frames get one fixed style here.
- Frames from `owl:hasValue` restrictions (idea Q24), from `rdfs:subClassOf`, or from inferred facts (the editor does not reason).
- Changing membership on the diagram: membership comes only from the ontology. Dragging a node into or out of a frame does not change it.
- Collapsing or expanding frames.
- Inheriting `drawAs` along `rdfs:subPropertyOf` or `rdfs:subClassOf`: it applies only to the element it is stated on.
- Changes to v1–v4 of the ACME ontology or to the spec 0005 check.

## Users and scenarios
1. As an ontology author, I annotate `:hasStep :drawAs "container"`, so that each process is drawn as a frame around its steps instead of a node with arrows.
2. As an ontology author, I annotate `:Environment :drawAs "container"`, so that the environments appear together inside one frame named after their class.
3. As an ontology author, I put `:drawAs "container"` on one `some` restriction, or `"container-and-domain"` on a property, so that a class-level link is drawn as a frame where that reads better, while other class-level links stay arrows.
4. As a diagram editor user, I resize a frame to make room for related nodes (the approvals) and move the frame with its members, and the layout is saved like any other.
5. As a diagram editor user, I copy a diagram with frames into draw.io and the frames are containers there, so moving one moves its members.

## Terms
- **Annotation `drawAs`**: any property whose IRI local name is `drawAs`, in any namespace (as `level` in spec 0002 FR-1), with a plain string literal value. Only the values below have a meaning; any other value, or the annotation on any other kind of element, is ignored.
- **Frame link**: a link drawn as membership instead of as an edge. **Owner**: the element at the link's source, drawn as the frame. **Member**: the element at the link's target, drawn inside the frame.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | **Property facts.** When an object property `P` has `drawAs "container"` or `drawAs "container-and-domain"`, every stated fact `a P b` between two named individuals (an assertion edge, spec 0001) is a frame link with owner `a` and member `b`. | must |
| FR-2 | **Property domain/range.** When `P` has `drawAs "container-and-domain"`, its domain → range edge between named classes (the property edge, spec 0001) is also a frame link with owner the domain class and member the range class. With `"container"` that edge stays an arrow. | must |
| FR-3 | **Restrictions.** When a `some` or `only` restriction blank node (`owl:someValuesFrom` / `owl:allValuesFrom` on a named property and a named class) has `drawAs "container"`, the edge it defines is a frame link with owner the restricted class and member the filler class. The property's own `drawAs` does not affect restriction edges. `drawAs` on a `hasValue` restriction (spec 0004) or any other restriction is ignored; those edges stay as they are. | must |
| FR-4 | **Class instances.** When a named class `C` has `drawAs "container"`, every `x rdf:type C` of a named individual `x` (a type edge) is a frame link with owner `C` and member `x`. | must |
| FR-5 | **One parent, no cycles.** A node is a member of at most one frame. Frame links are taken in order of the owner's IRI, then the member's IRI; a link is dropped, and drawn as its usual edge, when its member already has a frame or when it would make a node its own ancestor. Frames may nest: an owner may itself be a member of another frame. | must |
| FR-6 | **Drawing.** An owner that has at least one frame link at the shown level is drawn as a frame instead of its usual shape: a rectangle with rounded corners, a light tinted fill and an accent border, drawn behind its members, with the owner's name and, on a second line, its type (for an individual) or `class` (for a class) at the bottom-left inside it. Nested frames are drawn inside their parent. Frame links are not drawn as edges. All other edges of the owner attach to the frame's border; edges of members to nodes outside the frame cross its border. Frames are readable in the editor's one (light) theme; the editor has no dark theme. | must |
| FR-7 | **Levels** (changes spec 0002 FR-4 only by adding frames). A frame link is visible at a level when its edge would be visible there (both ends visible and the edge's own level, if any, at or below the level). An owner is a frame at a level when it is visible there and at least one of its frame links' properties (or, for FR-4, the class) would show edges there; its members at that level are the visible ones, and with none the frame is drawn empty at its default size. Otherwise the owner is drawn as its usual shape. Frames are computed inside `visibleGraph`, so drawing, layout, selection, saving and copying see the same frames. | must |
| FR-8 | **Auto-layout.** Auto-layout (spec 0002) places members inside their frame and fits each frame to its members plus padding, with room for the name; frames nest. Placing new elements around a kept layout puts a new member inside its frame and grows the frame if needed. | must |
| FR-9 | **Moving.** Moving a frame moves its members and nested frames with it; nodes that only lie inside the frame without being members do not move. Moving a member grows its frame, and every ancestor frame, so that the member stays inside with padding; frames never shrink by themselves. Arrow keys, grid snapping, alignment guides and undo/redo work on frames as on nodes (spec 0002). | must |
| FR-10 | **Resizing.** A selected frame shows resize handles. Resizing never makes it smaller than the box around its members plus padding and its name. Resizing is undoable. | must |
| FR-11 | **Selection** (changed 2026-12-01, idea Q31: as in draw.io). Clicking anywhere on a frame (its border band, its name or its empty interior) selects the owner (details panel and source highlight as for any node, spec 0001); dragging there moves the frame. A press on a member or a nested frame inside it acts on that shape. Alt+drag from inside a frame starts a rubberband, as from a node (spec 0002). A rubberband selects a frame when it fully encloses it. | must |
| FR-12 | **Saving.** Each frame's position and size are saved in the level's layout file (ADR-1004). The layout file format gets a new version; layout files of the current version still open, and frames missing from a file are placed as new elements (FR-8). A change of `drawAs` in the source is merged like any other change of the graph (spec 0002 merge report). | must |
| FR-13 | **Copy for draw.io** (extends spec 0003). A copied frame becomes a draw.io container cell, in the frame's style and with its name and type as the label at the bottom-left; its copied members, and copied nested frames, are its children, with positions relative to it. A member copied without its frame is a plain shape at its absolute position. | must |
| FR-14 | **ACME v5.** A new file `data/ontology-acme-analytical-platform/acme-analytical-platform-v5.owl.ttl` starts as v4 plus: `:drawAs a owl:AnnotationProperty` with an English `rdfs:label`, an English `skos:definition`, `rdfs:range xsd:string`, `:level 4` and `:status :CONFIRMED`; `:hasStep :drawAs "container"`; and `:Environment :drawAs "container"`. The ontology files are edited by hand afterwards (by the user and by Claude), so only these statements are required to stay (idea Q30). | must |

## Apps and shared data affected
This app only. Components touched: ontology-reader (reads `drawAs`), diagram-model (frame links in the graph and in `visibleGraph`), document-codec (layout file version, frame sizes; app ADR superseding parts of ADR-1003/1004), layout-editing (frame moves, member moves that grow frames, resize), auto-layout (ELK compound nodes), session, diagram-view (drawing, hit-testing, resize handles) and drawio-export (containers).

Data: a new file in `data/ontology-acme-analytical-platform/`, which is not a registered dataset, has no contract and is not committed (spec 0005 non-goals). No library, contract or base environment variable is touched.

## Non-functional requirements
- Reading, laying out and drawing v5 stays as fast as v4 (no noticeable delay at level 2 on the ACME file).
- `drawAs` is a display hint only: it never changes what the reader reports about the ontology itself (details panel, undrawn statements), except that frame links are not drawn as edges.

## Acceptance criteria
Unit tests use small Turtle fixtures unless noted; e2e tests run in Chromium.
- [x] AC-1 (FR-1): Given `:p :drawAs "container"` and `:a :p :b , :c`, the visible graph has a frame `:a` with members `:b`, `:c` and no assertion edges `:a :p …`. The same with `"container-and-domain"`. With `:drawAs "Container"`, `"frame"` or `"container"@en` on `:p`, the edges stay and there is no frame.
- [x] AC-2 (FR-2): Given `:p rdfs:domain :A ; rdfs:range :B`, with `"container-and-domain"` there is a frame `:A` with member `:B` and no property edge; with `"container"` the property edge stays.
- [x] AC-3 (FR-3): Given `:A rdfs:subClassOf [ owl:onProperty :p ; owl:someValuesFrom :B ; :drawAs "container" ]` there is a frame `:A` with member `:B` and no some edge; the same for `owl:allValuesFrom`. A second some restriction on `:A` without `drawAs` stays an edge. A `hasValue` restriction with `drawAs "container"` stays a value edge. `:p :drawAs "container"` alone does not frame a restriction edge.
- [x] AC-4 (FR-4): Given `:C :drawAs "container"` and `:x a :C`, there is a frame `:C` with member `:x` and no type edge. `drawAs` on a named individual or on a datatype property makes no frame.
- [x] AC-5 (FR-5): Given `:a :p :m` and `:b :p :m` with `:p` annotated, `:m` is a member of `:a` only and `:b :p :m` is an edge. Given `:a :p :b` and `:b :p :a`, `:b` is a member of `:a` and `:b :p :a` is an edge. Given `:a :p :b` and `:b :p :c`, `:c` is in `:b` and `:b` is in `:a`.
- [x] AC-6 (FR-6): e2e on v5 at level 2: `:Productionization` and `:Environment` are drawn as frame shapes with their name and type text inside at the bottom-left; the three step nodes are inside the first, the four environment nodes inside the second; there are no `hasStep` assertion edges (the class-level `:Process → :PromotionStep` property edge stays, FR-2; idea Q28) and no type edges to `:Environment`; the `fromEnvironment`/`toEnvironment` edges end on the environment nodes inside the frame. A Playwright screenshot test (`toHaveScreenshot`) of the two frames at level 2 passes against a committed Chromium baseline.
- [x] AC-7 (FR-7): Given an annotated property at level 3 and its owner and members at level 2, at level 2 the owner is its usual shape and at level 3 a frame. Given a frame whose members are all at level 3, at level 2 the frame is drawn empty. `visibleGraph` is the only function that decides this (a unit test calls it; the view, codec and copy tests use its output).
- [x] AC-8 (FR-8): After auto-layout of v5 at level 2, every member's box lies inside its frame's box with at least the padding, nested frames lie inside their parent, and no two frames at the same nesting depth overlap. After adding a new `:hasStep` fact to the source, the new member lies inside the frame and the other nodes keep their positions.
- [x] AC-9 (FR-9): Moving a frame by (dx, dy) moves every member and nested frame by (dx, dy) and leaves a non-member node inside it in place. Moving a member past the frame's right border grows the frame and its parent so that both still enclose it; the frame's left and top edges do not move. Undo restores the previous layout.
- [x] AC-10 (FR-10): e2e: dragging a resize handle of a selected frame outwards makes it bigger; dragging it inwards past its members stops at members plus padding. Undo restores the size.
- [x] AC-11 (FR-11): e2e: a click on the frame's border band, name or empty interior selects the owner and highlights its source lines; a drag started in the empty interior moves the frame and its members; a click on a member inside selects the member; an Alt+drag started in the interior selects the nodes it touches; a rubberband that fully encloses the frame selects it.
- [x] AC-12 (FR-12): A layout with frames written and read back gives the same layout. A layout file of the current (pre-0006) version opens without error and its frames are placed as new elements. A layout file of an unknown version reports the error as today.
- [x] AC-13 (FR-13): Copying v5 at level 2 gives draw.io XML in which `:Productionization` is a container cell, the three steps are cells whose `parent` is that container with relative geometry, and likewise for `:Environment`. Copying only `:LAB_to_DEV` gives a plain shape with parent the default layer. The draw.io CLI test (spec 0003 AC-8) renders the copied XML without error where draw.io is installed.
- [x] AC-14 (FR-14): A test parses v5 with N3.js: v5 parses; `:drawAs` is an `owl:AnnotationProperty` with an English `rdfs:label`, an English `skos:definition` and `rdfs:range xsd:string`; `:hasStep` and `:Environment` each have `:drawAs "container"`. Nothing pins the bytes of v4 or v5, their other triples, or v5 against the editor's test fixture (loosened 2026-12-01, idea Q30).

## Edge cases and failure modes
- An annotated property with no stated facts and no matching restrictions: nothing changes on the diagram.
- `drawAs` with both `"container"` and `"container-and-domain"` on one property: `"container-and-domain"` wins.
- An owner whose frame links are all dropped by FR-5 is drawn as its usual shape.
- A class that is both a type-frame owner (FR-4) and a domain or restriction owner (FR-2, FR-3) is one frame holding both its instances and the member classes.
- A member that is hidden at a level leaves its frame; if the frame then has no visible member it is drawn empty (FR-7).
- `:Productionization` is also `a :Process`. With `:Process` not annotated, that type edge stays and attaches to the frame's border.
- `:LAB` is also a target of `:AcmeAnalyticalPlatform :hasPart`. `:hasPart` is not annotated, so those edges stay arrows into the `:Environment` frame. `drawAs` on `:hasStep` is not inherited by `:hasPart`, nor the other way round.
- A non-member node that the user placed inside a frame stays where it is when the frame moves, and may then lie outside it.
- The source changes while a frame is selected and the owner loses its frame: the owner stays selected as a node.

## Open questions
- None. The plan decides the frame padding, the width of the border band for hit-testing, the look of the resize handles and the new layout-file version number, and records the format change in an app ADR.
