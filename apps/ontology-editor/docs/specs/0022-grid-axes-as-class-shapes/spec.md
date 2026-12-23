# Spec 0022 · Crossing grid: the axis names become the class shapes

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0022-grid-axes-as-class-shapes](../../../../../docs/ideas/0022-grid-axes-as-class-shapes.md)
- **Last updated:** 2026-12-08
- **Builds on:** [spec 0021](../0021-crossing-grid-dual-view/spec.md) (crossing grid). For grids with class shapes, this spec replaces what spec 0021 says about the class names at the edges (FR-3) and about the class shapes staying outside (FR-7, idea 0021 Q4). Everything else in spec 0021 still applies.

## Problem
In a crossing grid, each of the two classes appears twice: as grey text at the grid's edge and as a separate box somewhere outside. Nothing links the two. In the ACME B diagram at level 1, a reader sees the boxes Environment and PlatformService and the platform's grid, but not that LAB, DEV, ACC and PRD are Environments and that AWS, Databricks, Power BI, Snowflake and IDPP are PlatformServices.

## Goals
- A reader sees at the grid itself which class its columns and which class its rows belong to, and each class appears only once in the diagram.
- The arrows of a class keep their meaning: they attach to the class, not to the grid.
- The user decides per grid whether it shows class shapes or grey text.
- The ACME B diagrams show Environment and PlatformService in the platform's grid.

## Non-goals
- Arrows between the grid and its classes, or moving the arrows of a class to the grid's border (idea Q1, options 1 and 2).
- Keeping a grid whose classes are hidden at its level (idea Q1, option 4; draft statement 0021 of ACME B). Such a grid is still dropped, as in spec 0021 FR-16.
- A class shape for one direction and grey text for the other.
- Class shapes at the right or bottom edge, or outside the border.
- Moving or resizing a class shape on its own inside the grid.

## Users and scenarios
1. As a newcomer, I look at the ACME B diagram and see that the columns are Environments and the rows are PlatformServices, without searching for two more boxes.
2. As a diagram user, I follow "owned by only" from PlatformService to PlatformTeam and understand that each service has an owner, not the platform as a whole.
3. As a diagram user, I switch a grid back to grey text because I want to put Environment in a frame.
4. As a presenter, I copy the grid with its class shapes into draw.io.

## Terms
- **Grid**, **owner**, **part**, **bar**, **column class**, **row class**: as in spec 0021. **Link**, **defined**, **inherited**, **more detailed** level: as in spec 0019.
- **Heading**: the shape of the column class or row class when it is drawn inside the grid, in place of the grey text.
- **In use**: a class is in use if it is a frame, a member of a frame, the owner or a bar of a grid, or a heading of another grid, at the level that defines the grid in question or at a level that inherits that grid.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | **Headings.** In a grid with class shapes, the two classes are drawn inside the grid's border where the grey text was: the column class along the top edge, spanning all columns, and the row class along the left edge, spanning all rows and turned by 90° so that it reads from bottom to top. The grey text and the separate boxes of the two classes are not drawn. | must |
| FR-2 | **Look.** A heading has the fill, outline, fonts and the two text lines of the plain shape of that class. Both lines of the row class are turned. Only its size differs. The strips at the edges are as thick as the two lines need, and the grid is never too small for its headings. New visual values, if any, come from the design guide. | must |
| FR-3 | **Switch.** With a grid selected that is defined at the shown level, the details panel offers a choice between class shapes and grey text, for both directions together. Switching to class shapes moves both classes into the grid. Switching to grey text puts both at free spots near the grid as plain shapes. The grid keeps its top-left corner, and grows if it needs room. No other shape moves. | must |
| FR-4 | **Default.** A newly made grid has class shapes if neither class is in use. A grid in a layout file written before this spec opens with grey text, at the same place and size as before. | must |
| FR-5 | **Class in use: not allowed.** If one of the two classes is in use, the grid can't have class shapes and shows grey text at both edges. The choice in the panel is disabled, and the reason names the class, what uses it and the level. If the user makes a grid with such a class, or changes a grid with class shapes to such a class, the grid is made or changed, shows grey text, and a message gives the same reason. The frames and grids that use the class do not change. | must |
| FR-6 | **A heading is taken.** A class drawn as a heading can't become a frame, a grid, a bar or a member of a frame at any level that shows the grid. The panel disables these actions and names the grid. | must |
| FR-7 | **Arrows.** Links between a heading and the owner of its grid are hidden, and the panel of the grid lists them in words with the other hidden links. The "a" arrows from a bar to its own class stay hidden, as today. Every other arrow of the class is drawn and attaches to its heading: to a shape outside, to a bar, or to the other heading. Arrows of the owner still attach to the grid's border. | must |
| FR-8 | **Selecting, moving, resizing.** Clicking a heading selects that class, with its details and source highlight as today. Dragging a heading moves the whole grid. A heading can't be moved or resized alone; it follows when the grid is resized or gets more or fewer bars. Auto-layout treats the grid with its headings as one block. | must |
| FR-9 | **Changing classes.** When another class is chosen for a direction, the former class becomes a plain shape at a free spot near the grid and the new one becomes the heading. Swapping the directions swaps the headings. After "Convert to shape" both classes are plain shapes at free spots near the owner, like the former bars. | must |
| FR-10 | **Levels.** The choice between class shapes and grey text belongs to the grid: it applies at every more detailed level and can be changed only at the level that defines the grid. Elsewhere the panel names that level. | must |
| FR-11 | **Undo and unsaved changes.** Switching is one undo step of the level where it was done. Undo also restores the more detailed levels, including the former positions of the two class boxes. Every level whose stored content changed is marked unsaved. | must |
| FR-12 | **Saving.** The layout file of the defining level stores the choice. Files of the earlier versions still open with all their shapes, frames and grids. The editor never writes the `.ttl`. | must |
| FR-13 | **Contradicting files.** If the files on disk give a grid class shapes although one of its classes is in use, the grid is shown with grey text and a message names the class and the level. If two grids claim the same class, the one defined at the less detailed level keeps its headings; at the same level, the one made first. | must |
| FR-14 | **Copy for draw.io.** A copied grid contains its headings as native shapes inside the container, at the same relative positions, in the same colours and with the row class turned. Arrows attached to a heading stay attached. Headings carry the data properties of spec 0003 FR-13 and are counted as shapes in the message. A heading copied without its grid becomes a plain shape, not turned, with the usual size of that class. | must |
| FR-15 | **ACME B.** In the layout files of `data/ontology-acme-analytical-platform-b-v1.0`, the grid of AcmeAnalyticalPlatform has class shapes at all four levels, defined at level 1. Shapes are moved where needed so that no shape overlaps another and the "owned by only" arrow from PlatformService to PlatformTeam is easy to follow. The ontology file does not change. | must |

## Apps and shared data affected
This app only. The layout file stores one more choice per grid. `/plan` decides whether that needs a new format version and records it in an app ADR that supersedes or extends [ADR-1014](../../architecture/adr/1014-layout-file-format-v4-with-grids.md). [ADR-1015](../../architecture/adr/1015-grids-as-frames-with-arranged-members.md) is extended to headings.

Data: the four layout files of ACME B v1.0 change. They are not a registered dataset and have no contract. The domain-ai-expert does not read layout files. No library or base environment variable is touched.

## Non-functional requirements
- Switching shows its result without a noticeable delay on the ACME ontologies.
- The switch can be used with the keyboard alone.
- A heading can be told from a bar without colour, by its place at the edge and its type line.
- Saving an unchanged level gives an identical file.

## Acceptance criteria
Unit tests use small Turtle fixtures unless noted; e2e tests run in Chromium. The **base fixture** is that of spec 0021: a whole `:W` with `:consistsOf` facts to `:c1`, `:c2` (a `:C`) and `:r1`, `:r2`, `:r3` (a `:R`). "The grid" has columns `:C` and rows `:R`.
- [x] AC-1 (FR-1): Given the grid with class shapes, then `:C` and `:R` are each drawn exactly once, inside the grid's border. The box of `:C` is above all bars and reaches from the first to the last column; the box of `:R` is left of all bars and reaches from the first to the last row, with its text turned by 90°. No grey axis text is drawn, and neither heading overlaps a bar or the owner's label.
- [x] AC-2 (FR-2): Given a design guide with other values for class shapes, then the headings use them. Both headings show the same two lines as the plain shapes. Given long class names, the grid can't be made smaller than they need. The existing test against hard-coded style values passes. A screenshot of the ACME B grid, checked once by the user, is the new baseline.
- [x] AC-3 (FR-3): e2e: given the grid with class shapes, when it is switched to grey text with the keyboard, then it looks as in spec 0021, `:C` and `:R` are plain shapes that overlap no other shape, and the grid's corner and all other boxes are unchanged. Switching back restores the headings.
- [x] AC-4 (FR-4): When the grid is made from the base fixture, then it has class shapes. Given a version 4 layout file with a grid, when it is opened, then the grid has grey text, all boxes are as stored and nothing is marked unsaved.
- [x] AC-5 (FR-5): Given `:C` is a frame, a member of a frame, or a heading of another grid, when the grid is made, then it has grey text at both edges, `:R` stays a plain shape, a message names `:C` and what uses it, and the choice is disabled with the same reason. The same holds when a grid with class shapes is changed to a class in use. Given `:C` is a member of a frame only at level 3 and the grid is defined at level 1, then the choice is disabled at level 1, the reason names the frame and level 3, and the frame keeps `:C`.
- [x] AC-6 (FR-6): Given `:C` is a heading of a grid defined at level 2, then at levels 2, 3 and 4 "Convert to frame" and "Convert to grid" are disabled for `:C` and it can't be ticked in a frame; each reason names the grid. After switching to grey text, these actions follow the usual rules again.
- [x] AC-7 (FR-7): Given links from `:C` to `:W`, from `:R` to an outside class `:X`, from `:R` to `:c1`, from `:R` to `:C`, and from `:W` to `:X`, then all but the first are drawn. The arrows of `:R` start at its heading, and the one of `:W` at the grid's border. The panel of the grid lists the first in words. No "a" arrow from a bar to its own class is drawn.
- [x] AC-8 (FR-8): e2e: clicking the heading of `:R` selects `:R` and highlights it in the source. Dragging it moves the grid with all bars and headings. After resizing the grid, and after adding `:r4`, the headings span all bars again. After auto-layout no shape overlaps the grid.
- [x] AC-9 (FR-9): Given a third class `:D` with a part, when it is chosen for the columns, then `:D` is the heading and `:C` is a plain shape that overlaps nothing. After a swap the headings have changed places. After "Convert to shape", `:C` and `:R` are plain shapes that overlap nothing.
- [x] AC-10 (FR-10): Given a grid defined at level 2, when it is switched there, then levels 3 and 4 show the same choice. At level 3 the choice is disabled and the panel names level 2.
- [x] AC-11 (FR-11): After switching at level 1, one undo restores the choice and all positions at levels 1 to 4, and redo applies them again. Every level whose content changed is marked unsaved.
- [x] AC-12 (FR-12): Given one grid with class shapes and one with grey text, when they are saved and reopened, then both look the same as before, saving again gives byte-identical files and the `.ttl` is byte-identical. Files of versions 1 to 4 open as before.
- [x] AC-13 (FR-13): Given files where the grid has class shapes and `:C` is a member of a frame, at the same or at a more detailed level, when they are opened, then the grid has grey text at every level, the frame keeps `:C` and a message names `:C` and the level. Given two grids with class shapes that share a class, then the less detailed one, or at the same level the one made first, keeps its headings, and the other has grey text.
- [x] AC-14 (FR-14): Given the grid with an arrow from `:R` to an outside shape, when all is copied, then both headings are children of the grid's container at the same relative positions, the text of `:R` is turned, the connector starts at the heading and the message counts both. A heading copied alone is a plain class shape that is not turned. The draw.io command-line test of spec 0003 accepts the result.
- [x] AC-15 (FR-15): A test opens the committed ACME B files and finds, at all four levels, the grid with class shapes defined at level 1 and Environment and PlatformService inside it. No two plain shapes, frames or grids that are not nested overlap. Checked once, at delivery: the user accepts the picture, opening each level reports nothing new or removed, and `ontology.owl.ttl` is not changed by this work.
- [x] AC-16 (regressions): The existing tests of grids, frames, layout, saving and copying pass. Only tests that make a new grid and expect grey text, that expect the class shapes outside, or that name the newest layout file version are changed. Tests that call a function the plan replaces are adapted to the new one and still check the same facts. The design guides used by tests get the new values for headings.

## Edge cases and failure modes
- **One direction has no bars:** its heading stays and spans the empty area.
- **One of the two classes disappears from the ontology or from the defining level:** the grid is dropped and reported (spec 0021 FR-16). The other class becomes a plain shape at a free spot.
- **A class is no longer in use elsewhere:** the grid keeps its grey text. The choice in the panel becomes available.
- **The grid is a member of a frame:** its headings move with it, and arrows from a heading to shapes outside the frame stay attached to the heading.
- **A heading is selected when the grid is switched to grey text:** the class stays selected.
- **An arrow is selected when switching hides it:** it is no longer selected.
- **The grid grows over another shape because of its headings:** that shape stays where it is, as in spec 0021.

## Open questions
- None. How the file stores the choice is decided in [ADR-1016](../../architecture/adr/1016-layout-file-format-v5-with-class-shapes.md).
