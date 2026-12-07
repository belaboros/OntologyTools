# Spec 0019 · Frames chosen by the user in the diagram and stored in the layout files

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0019-frames-in-the-layout-files](../../../../../docs/ideas/0019-frames-in-the-layout-files.md)
- **Last updated:** 2026-12-07
- **Changes:** [spec 0006](../0006-draw-containers-from-annotation/spec.md). FR-1 to FR-5, FR-7, FR-12 and FR-14 there (which links make a frame, levels, saving, the ACME annotation) are replaced by this spec, and so is FR-8 of [spec 0016](../0016-draw-union-domains-and-ranges/spec.md) (`drawAs` with unions). The drawing, auto-layout, moving, resizing, selecting and draw.io copying of frames (spec 0006 FR-6, FR-8 to FR-11, FR-13) stay as they are.

## Problem
A frame around its parts or kinds explains "is part of" and "is a kind of" faster than a bundle of arrows. Today a frame exists only if the ontology author writes the annotation `:drawAs` in `ontology.owl.ttl`. That has three drawbacks:

- A choice about the picture is stored in the knowledge model, beside statements about the domain.
- The user must edit Turtle to change a picture, instead of doing it in the diagram.
- Subclasses cannot be framed at all, and they cause many of the arrows. In the ACME ontology, 16 of the 62 arrows drawn at level 3 only say that a class is a subclass of PlatformResource, Budget, Department or Team.

## Goals
- The user makes a frame in the diagram: convert a shape to a frame, choose which shapes go inside, then move and resize it.
- Frames are stored only in the layout files (`ontology.owl.ttl.L1.json` to `L4.json`). The ontology no longer contains anything about frames.
- A frame made at one level also applies at the more detailed levels, which can add shapes to it.
- The ACME diagrams show six frames: Environment, Productionization, PlatformResource, Budget, Department and Team.

## Non-goals
- Reading or importing `:drawAs`. Other ontologies that use it lose those frames until the user makes them in the diagram (idea Q3).
- Changing membership by dragging. Dragging a member still makes its frame grow (idea Q6).
- Frames around shapes that have no link to the frame's owner, or free frames without an owner in the ontology (idea Q4).
- Removing an inherited frame or member at a more detailed level (idea Q7).
- Adding shapes to a frame automatically, for example when a new subclass appears in the ontology.
- Collapsing or expanding frames.

## Users and scenarios
1. As a diagram user, I convert Budget to a frame and tick its three kinds of budget, so that a reader sees them as kinds of Budget without following arrows.
2. As a diagram user, I move and resize the frame and save, and find the same picture when I reopen the file.
3. As a diagram user, I make the PlatformResource frame at level 1 and add TeamPlatformResource at level 3, so that the detailed picture extends the simple one.
4. As an ontology author, I change how the diagram looks without touching the ontology.

## Terms
- **Frame**, **owner**, **member**: as in spec 0006. The owner is the element drawn as the frame, and the members are the shapes inside it.
- **Link** between two shapes at a level: a relation that the editor would draw as an arrow directly between them at that level if there were no frames. It can be of any kind and in either direction.
- **More detailed** level: a higher number. Level 4 is the most detailed.
- A frame or member is **defined** at the level where the user added it, and **inherited** at every more detailed level.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | **Convert to a frame.** With one shape selected, the details panel offers "Convert to frame". It is disabled, with the reason, when no other shape has a link to it at the shown level. Converting draws the shape as an empty frame with its top-left corner in the same place. | must |
| FR-2 | **Convert back.** With a frame selected that is defined at the shown level, the panel offers "Convert to shape". The owner becomes its usual shape at the frame's top-left corner, its members stay where they are, and the hidden arrows return. If the frame was itself inside another frame, the owner stays a member there. | must |
| FR-3 | **Choose the members.** With a frame selected, the panel lists every shape that has a link to its owner at the shown level, each with a checkbox and its relations to the owner in words (for example "WorkloadBudget: subclass"). Ticking puts the shape inside; unticking takes it out. This is the only way to change membership. | must |
| FR-4 | **One parent, no cycles.** A shape is a member of at most one frame at a level. Frames may nest. A shape that is already in another frame, or that contains this frame, is listed with a disabled checkbox and the reason, including the name of the other frame. | must |
| FR-5 | **Hidden arrows.** Every link between an owner and its member is hidden, in both directions. All other arrows stay: between two members, between a member and a shape outside, between the owner and a shape outside, and between an owner and the member of a nested frame. The list of FR-3 shows the relations that are hidden. | must |
| FR-6 | **Placement.** Ticking moves the shape to a free spot inside the frame. If it is a frame itself, its members move with it. The frame and the frames around it grow if they need room. Unticking moves the shape, with its own members, to a free spot just outside the frame. No other shape moves. | must |
| FR-7 | **Levels.** A frame and its members defined at a level also apply at every more detailed level, and never at a less detailed one. A more detailed level can add members to an inherited frame. Inherited frames cannot be converted back and inherited members cannot be unticked there; the panel names the level where each is defined. Position and size of a frame stay separate per level, as for every shape. | must |
| FR-8 | **Removing at the defining level.** Converting a frame back, or unticking a member, also takes effect at every more detailed level. Members that a more detailed level had added to a frame that is converted back are released too. | must |
| FR-9 | **Conflicts between levels.** When a change at one level contradicts a membership defined at a more detailed level (a second parent or a cycle), the less detailed level wins. The contradicted membership is removed from the more detailed level, and a message names the shape, the frame it left and the level. The same rule decides when the files on disk contradict each other. | must |
| FR-10 | **Undo and unsaved changes.** Converting, ticking and unticking are each one undo step of the shown level. Undo also restores the frames and members that the step changed at more detailed levels, with their positions there if that level was not edited in between. Every level whose stored content changed is marked unsaved. | must |
| FR-11 | **Saving.** A level's layout file stores the frames and members defined at that level, and the position and size of every frame shown at that level. The layout file format gets a new version. Files of the earlier versions still open with their plain shapes kept. Frame boxes in them have no members, so the element is placed as a plain shape unless a layout file of the new version makes it a frame. The editor never writes the `.ttl`. | must |
| FR-12 | **Changed ontology.** When an owner, a member, or the last link between them disappears from a level, that membership no longer applies there. A membership that no longer applies at its defining level is dropped and counted in the existing "n new, m removed" report. A frame without members stays as an empty frame. New shapes are never put in a frame automatically. | must |
| FR-13 | **Levels without a file.** A level without a layout file gets its positions from a neighbouring level as today (spec 0002 FR-9). It inherits frames only from less detailed levels, even when its positions come from a more detailed one. | must |
| FR-14 | **`drawAs` removed from the editor.** `drawAs` no longer has any effect on the diagram. If an ontology contains it, the details panel lists it like any other annotation. | must |
| FR-15 | **`drawAs` removed from the ACME ontology.** `data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl` contains no `:drawAs` statement and no definition of it. No other statement changes. The directory stays v4.0, because the committed UATs keep passing. | must |
| FR-16 | **ACME frames.** The ACME layout files define the frames of the table below. Existing frames keep their position and size, and shapes that do not enter a new frame keep their positions. | must |

**The ACME frames (FR-16).** Each frame and member is defined at the first level where it can be shown.

| Frame | Defined at | Members | Added at level 3 |
|-------|-----------|---------|------------------|
| PlatformResource | level 1 | DataProduct, Dashboard, AnalyticalApplication, MLModel, AIModel, AIApplication | TeamPlatformResource, FundedPlatformResource, PersonalPlatformResource |
| Environment | level 2 | LAB, DEV, ACC, PRD | – |
| Productionization | level 2 | LAB_to_DEV, DEV_to_ACC, ACC_to_PRD, Approval1, Approval2, Approval3 | – |
| Budget | level 3 | WorkloadBudget, CollectiveLabBudget, PersonalEngineerBudget | – |
| Department | level 3 | ProductDepartment, PlatformDepartment | – |
| Team | level 3 | ProductTeam, PlatformTeam | – |

FundedPlatformResource lies directly in the PlatformResource frame and keeps its subclass arrow to TeamPlatformResource (idea Q8).

## Apps and shared data affected
This app only. Its layout file format changes, which needs an app ADR that supersedes [ADR-1007](../../architecture/adr/1007-layout-file-format-v2-with-frames.md). The source of frames changes too, which affects [ADR-1008](../../architecture/adr/1008-frames-in-the-visible-graph-and-the-layout.md).

Data: the ACME v4.0 ontology and its four layout files change. They are not a registered dataset and have no contract. The domain-ai-expert reads the ontology but does not use `:drawAs`. The three ACME checks in `tools/ontology/` (specs 0010, 0011 and 0013) compare against lists of subjects that must be kept, and those lists contain `:drawAs`. It is taken off them in the same change.

No library or base environment variable is touched.

## Non-functional requirements
- Converting, ticking and unticking on the ACME ontology at level 4 show their result without a noticeable delay.
- The button and the checklist can be used with the keyboard alone.
- The frames of a level can be read and compared in a git diff: the stored order is fixed, so saving an unchanged level gives an identical file.

## Acceptance criteria
Unit tests use small Turtle fixtures unless noted; e2e tests run in Chromium.
- [x] AC-1 (FR-1): Given a class `:A` with a subclass `:B`, when `:A` is selected and "Convert to frame" is pressed, then `:A` is an empty frame with the same top-left corner and the arrow from `:B` is still drawn. Given a shape without links, the button is disabled and the reason is shown.
- [x] AC-2 (FR-2): Given a frame `:A` with member `:B`, when "Convert to shape" is pressed, then `:A` is a plain shape at the frame's top-left corner, `:B` has not moved and the arrow is back. Given `:A` was inside a frame `:P`, then it is still a member of `:P`.
- [x] AC-3 (FR-3): e2e: given the frame `:A`, with `:B` a subclass of it, `:x` an instance of it, `:C` linked by an object property and `:D` not linked, then the panel lists `:B`, `:x` and `:C` with their relations and not `:D`. Ticking `:B` puts it inside and unticking takes it out, with the mouse and with the keyboard. Dragging `:D` onto the frame, or `:B` past its border, changes no membership.
- [x] AC-4 (FR-4): Given `:B` is in frame `:A1`, then in the list of frame `:A2` its checkbox is disabled and the reason names `:A1`. Given `:A` contains the frame `:B`, then `:A` is disabled in the list of `:B`. Given `:B` is a frame with member `:C`, when `:B` is ticked in `:A`, then `:C` is in `:B` and `:B` is in `:A`.
- [x] AC-5 (FR-5): Given links of every arrow kind between `:A` and `:B`, in both directions, when `:B` becomes a member of `:A`, then none of them is drawn and the panel lists all of them. Arrows between two members, from a member or the owner to an outside shape, and between `:A` and a member of a nested frame are still drawn.
- [x] AC-6 (FR-6): Given `:B` lies far from the frame `:A`, when it is ticked, then its box is inside the frame with at least the frame padding, it overlaps no other member and every shape other than `:B`, `:A` and the frames around `:A` has the same box as before. When it is unticked, its box is outside the frame, overlaps no shape, and no other shape has moved. If `:B` is a frame, its members keep their place relative to it in both cases.
- [x] AC-7 (FR-7): Given a frame `:A` with member `:B` made at level 2, then levels 3 and 4 show the same frame and member and level 1 does not. At level 3 `:C` can be added; it is then in the frame at levels 3 and 4 and not at level 2. At level 3 "Convert to shape" and the checkbox of `:B` are not available, and the panel names level 2. Moving or resizing the frame at level 3 does not change level 2.
- [x] AC-8 (FR-8): Given the state of AC-7, when `:B` is unticked at level 2, then it is out of the frame at levels 2, 3 and 4. When `:A` is converted back at level 2, then levels 2, 3 and 4 have no frame `:A` and `:C` is in no frame.
- [x] AC-9 (FR-9): Given `:X` is in frame `:A` at level 3, when it is put in frame `:B` at level 2, then it is in `:B` at levels 2, 3 and 4 and a message names `:X`, `:A` and level 3. The same holds for a change at level 2 that would close a cycle with level 3. Given files on disk with the same contradiction, then opening them gives the same result.
- [x] AC-10 (FR-10): Given the conflict of AC-9, when undo is pressed once at level 2, then `:X` is in `:A` at level 3 at its earlier position, and in no frame at level 2. Converting, ticking and unticking each take exactly one undo. After the conflict levels 2 and 3 are marked unsaved, and Save writes both files.
- [x] AC-11 (FR-11): Given frames defined at levels 2 and 3, when they are saved and the file is reopened, then every level shows the same frames, members, positions and sizes; saving a level again without changes gives a byte-identical file; the `.ttl` is byte-identical. Layout files of versions 1 and 2 open without error with their plain shapes in place, and a frame box of a version 2 file does not make a frame. An unknown version is reported as today.
- [x] AC-12 (FR-12): Given `:B` is a member of `:A`, when the only link between them is removed from the source, then `:B` is a plain shape outside any frame, the report counts the removal and `:A` is still a frame. When a new subclass of `:A` is added to the source, then it is drawn outside the frame with its arrow.
- [x] AC-13 (FR-13): Given a frame defined in the level 2 file and no files for levels 1 and 3, then level 3 shows the frame, and level 1 shows its owner as a plain shape.
- [x] AC-14 (FR-14): Given an ontology with `drawAs` on a class, on a property and on a restriction, and no layout files, then no level has a frame and all arrows are drawn. The panel lists the class's `drawAs` value under its annotations.
- [x] AC-15 (FR-15): `ontology.owl.ttl` of ACME v4.0 contains no `drawAs`. `./20_run_all_UAT.sh --offline`, the three `npm run check:…` commands of the ACME ontology and `npm test` pass. Checked once, at delivery: the rest of its statements equal those at commit `487264c`.
- [x] AC-16 (FR-16): A test opens the committed ACME v4.0 files and finds the frames and members of the table, defined at the levels of the table and inherited by the more detailed ones, with every member's box inside its frame. Checked once, at delivery, because the user rearranges the diagram and edits the ontology afterwards: there are no other frames; the number of arrows drawn at levels 1 to 4 is 10, 22, 46 and 68 (at commit `487264c`: 16, 28, 62 and 84); opening each level reports nothing new or removed; and the boxes of Environment, Productionization and every shape that is not an owner or member of a new frame are unchanged.
- [x] AC-17 (spec 0006 regressions): The existing tests for drawing, auto-layout, moving, resizing, selecting and copying frames to draw.io pass with frames that come from layout files.

## Edge cases and failure modes
- **The layout file of a less detailed level is corrupt, of an unknown version or deleted:** its frames are missing at the more detailed levels. The problem is reported as today, and no file is overwritten until the user saves.
- **A frame is made at level 2 that already exists at level 3:** it becomes a level 2 frame. The members added at level 3 stay level 3 additions.
- **A shape has several links to the owner and one is removed:** it stays a member, because one link is enough.
- **A link is drawn only from level 3, while both shapes are visible at level 2:** the shape cannot be ticked at level 2, only from level 3.
- **More than one shape selected:** the panel lists the selected shapes as today and offers neither button nor checklist. Opening one entry shows its details.
- **A frame grows over a shape that is not a member:** that shape stays where it is and does not become a member, as in spec 0006.
- **An arrow is selected when ticking hides it:** it is no longer selected.

## Open questions
- None. `/plan` decides the new version number and how the file stores the members, and records both in an app ADR.
