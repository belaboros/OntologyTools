# Spec 0021 · Crossing grid: draw one whole split two ways

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0021-crossing-grid-dual-view](../../../../../docs/ideas/0021-crossing-grid-dual-view.md)
- **Last updated:** 2026-12-08
- **Builds on:** [spec 0019](../0019-frames-in-the-layout-files/spec.md) (frames chosen by the user). Frames keep working as they do, except where a grid and a frame compete for the same shape (FR-12).
- **Partly replaced by:** [spec 0022](../0022-grid-axes-as-class-shapes/spec.md). In a grid with class shapes, the two classes are drawn inside the grid in place of the class names at the edges (FR-3) and no longer stay outside (FR-7). For grids with grey text, both still apply as written.
- **Partly replaced by:** [spec 0025](../0025-npm-diagram-components/spec.md). A dot can no longer be clicked (FR-5); its links are reached through the grid's section in the details panel.

## Problem
Some wholes are split in two ways at once. The AcmeAnalyticalPlatform consists of four Environments, and the same platform consists of three PlatformServices. The editor draws this as seven `consistsOf` arrows plus seven "a" (is an instance of) arrows. A reader sees seven separate parts, not one platform seen from two sides.

A frame does not solve this. It puts all seven parts next to each other and does not show that they are two splits of the same thing.

Option A, "Crossing grid", of the research page [Platform Dual View Options](../../../../../docs/research/05_PlatformDualViewOptions/Platform%20Dual%20View%20Options.html) does: the environments are columns, the services are rows, and both fill the same frame.

## Goals
- The user turns a shape into a crossing grid in the diagram by choosing one class for the columns and one for the rows.
- The grid never claims more than the ontology: a dot marks a crossing only where the ontology links that row and that column.
- The grid is stored only in the layout files. The ontology is not touched.
- The ACME B diagrams show the AcmeAnalyticalPlatform as a grid.

## Non-goals
- The other options of the research page (windows, two cuts, two-sided tree, matrix, regrouping switch).
- Adding a link between PlatformServices and Environments to the ACME B ontology. That is a statement for `/add-statement`. Until then its grid has no dots.
- Detecting by itself that a whole is split two ways.
- Columns or rows that are classes. Only individuals become bars.
- Moving or resizing a single bar (idea Q9).
- An area inside the grid for parts of other classes (idea Q13).
- Links that only a reasoner can derive. As everywhere in the editor, only stated links count.

## Users and scenarios
1. As a diagram user, I turn AcmeAnalyticalPlatform into a grid with Environment as columns and PlatformService as rows, so that a newcomer sees one platform split two ways.
2. As an ontology author, I add the statement that PS-A is exposed via LAB, and a dot appears where they cross.
3. As an ontology author, I add a fourth PlatformService and find it in the grid without editing the picture.
4. As a presenter, I copy the grid into draw.io and edit it there.

## Terms
- **Grid**: a shape drawn as a crossing grid. Its **owner** is the element that is the whole, here AcmeAnalyticalPlatform.
- **Link**, **frame**, **member**, **more detailed** level, **defined** and **inherited**: as in spec 0019. A link can be of any kind and in either direction.
- **Part**: an individual that has a link to the owner at the shown level.
- **Column class** and **row class**: the two classes the user chooses. A part belongs to a class if the ontology states `rdf:type` with exactly that class.
- **Bar**: a part drawn as a column or a row.
- **Crossing**: the place where a column and a row overlap.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | **Convert to a grid.** With one plain shape selected, the details panel offers "Convert to grid" with a choice of column class and row class. It offers every class that is visible at the shown level and has at least one part. The class with the most parts is preselected for the columns and the next one for the rows; ties are broken by name. With fewer than two such classes the button is disabled and the reason is shown. The grid's top-left corner is where the shape's was. | must |
| FR-2 | **Change or convert back.** With a grid selected that is defined at the shown level, the panel offers the same two choices and "Convert to shape". Choosing the class that the other direction uses swaps the two. After "Convert to shape" the owner is a plain shape at the grid's top-left corner, the former bars are plain shapes at free spots near it, and the hidden arrows return. No other shape moves. | must |
| FR-3 | **Drawing.** The grid is a frame with the owner's name. Inside it, every column runs from top to bottom and every row from left to right, so that each column crosses each row. All columns have the same width and all rows the same height, evenly spaced. Each bar shows its name where no crossing covers it. Columns stay recognisable behind the rows. The name of the column class stands at the top edge and that of the row class at the left edge. | must |
| FR-4 | **Colours.** Columns and rows both use the teal of individuals and differ by tint. All visual values of the grid (tints, lines, fonts, spacing, dot size) come from the design guide. | must |
| FR-5 | **Dots.** A crossing has one dot if at least one link exists between its column and its row at the shown level, and no dot otherwise. Selecting a dot lists the links behind it in the details panel, and the source pane highlights a link as it does for an arrow. | must |
| FR-6 | **Hidden arrows.** Hidden are: links between the owner and a bar, the "a" arrows from a bar to its own column or row class, and links shown by a dot. All other arrows stay and attach to the bar or to the grid's border: between two columns or two rows, between a bar and an outside shape, and between the owner and an outside shape. The panel of the grid lists the hidden links to its owner in words. | must |
| FR-7 | **Classes and other parts.** The shapes of the two classes stay in the diagram, outside the grid. A part of neither class also stays outside, with its arrow to the grid's border. | must |
| FR-8 | **Automatic parts.** The grid always contains every part of the two classes that is visible at the shown level, except those in FR-12. A part that is added to the ontology gets its place in the order of FR-9: where the ontology puts it, or last if the user has changed the order of that direction (idea Q16). The grid grows if it needs room. A part that is removed leaves the grid, and the others keep their order. Both are counted in the existing "n new, m removed" report. | must |
| FR-9 | **Order.** Columns and rows start in the order of the class's closed list (`owl:oneOf`), or else in the order in which the parts first appear as a subject in the file. The panel lists the columns and the rows, and the user can move each one earlier or later. Until the user changes the order of a direction, it follows the ontology. An order the user has changed is stored; later changes of the order in the ontology no longer affect it. | must |
| FR-10 | **Moving, resizing, selecting.** Dragging anywhere in the grid moves it as one block. Resizing the grid spreads the columns and rows evenly and never makes it too small for its names and dots. Clicking a bar selects that individual, with its details and source highlight as today; clicking elsewhere in the grid selects the owner. Bars can't be moved or resized alone. Auto-layout treats the grid as one block and keeps its size. | must |
| FR-11 | **Levels.** A grid defined at a level also applies at every more detailed level, with the same classes and order, and never at a less detailed one. It can be changed or converted back only where it is defined; elsewhere the panel names that level. Parts visible only at a more detailed level come last there. Position and size are separate per level. Converting back or changing a grid takes effect at the more detailed levels too. | must |
| FR-12 | **Grids and frames.** A grid can be a member of a frame like any other shape. A shape can't be a frame and a grid, and a bar can't be a frame, a grid or a member of a frame; the panel disables these actions and gives the reason. A part that is already a frame, a grid, a bar of another grid or a member of a frame at the same or a less detailed level does not become a bar; it stays where it is and the panel names it with the reason. If a frame or membership defined at a more detailed level contradicts a grid, the less detailed level wins: the contradicted choice is removed, and a message names the shape and the level (as in spec 0019 FR-9). The same rules decide when the files on disk contradict each other. | must |
| FR-13 | **A part in both classes** is drawn as a column only, and the panel says so. | must |
| FR-14 | **Undo and unsaved changes.** Converting, changing a class, swapping and reordering are each one undo step of the level where the command was given, which also restores the more detailed levels (as in spec 0019 FR-10). Every level whose stored content changed is marked unsaved. | must |
| FR-15 | **Saving.** A level's layout file stores the grids defined at that level (owner, both classes and any changed order) and the position and size of every grid shown there. The layout file format gets a new version. Files of the earlier versions still open with all their shapes and frames. The editor never writes the `.ttl`. | must |
| FR-16 | **Changed ontology.** If the owner or one of the two classes is no longer visible at the defining level, the grid is dropped and reported, and its remaining bars become plain shapes. If only the last part of a class disappears, the grid stays with that direction empty. | must |
| FR-17 | **Copy for draw.io** (extends spec 0003). A copied grid becomes a draw.io container with its bars, names and dots as native shapes inside, at the same relative positions and in the same colours. Arrows attached to the grid or a bar stay attached. Grid and bars carry the data properties of spec 0003 FR-13; a dot carries the IRIs of its links' properties. A bar copied without its grid becomes a plain shape with the bar's position and size. The message counts the grid and its bars as shapes and does not count dots. | must |
| FR-18 | **ACME B.** The layout files of `data/ontology-acme-analytical-platform-b-v1.0` define one grid at level 1: owner AcmeAnalyticalPlatform, columns LAB, DEV, ACC, PRD, rows PS-A, PS-B, PS-C. Levels 2 to 4 inherit it. The ontology file does not change. | must |

## Apps and shared data affected
This app only. The layout file format changes, which needs an app ADR that supersedes [ADR-1012](../../architecture/adr/1012-layout-file-format-v3-with-frame-choices.md). The rules for choices across levels of [ADR-1013](../../architecture/adr/1013-frames-from-the-users-choices-settled-across-levels.md) are extended to grids. The design guide gets a section for grids ([ADR-1010](../../architecture/adr/1010-design-guides-as-checked-yaml-loaded-by-the-server.md)).

Data: the four layout files of ACME B v1.0 change. They are not a registered dataset and have no contract. The domain-ai-expert does not read layout files. No library or base environment variable is touched.

## Non-functional requirements
- Converting, changing and reordering show their result without a noticeable delay on the ACME ontologies.
- Every command in the panel can be used with the keyboard alone, and dots can be reached without a mouse through the panel of the grid.
- Columns and rows can be told apart without colour, by their direction and the class names at the edges.
- Saving an unchanged level gives an identical file, so grids can be compared in a git diff.

## Acceptance criteria
Unit tests use small Turtle fixtures unless noted; e2e tests run in Chromium. The **base fixture** is a whole `:W` with `:consistsOf` facts to `:c1`, `:c2` (a `:C`) and `:r1`, `:r2`, `:r3` (a `:R`).
- [x] AC-1 (FR-1): e2e: given the base fixture, when `:W` is selected, then "Convert to grid" is offered with `:R` as columns and `:C` as rows preselected. After choosing `:C` as columns and converting, `:W` is a grid with columns `:c1`, `:c2` and rows `:r1`, `:r2`, `:r3`, and the same top-left corner. Given parts of only one class, the button is disabled and the reason is shown.
- [x] AC-2 (FR-2): Given that grid, when `:R` is chosen as column class, then `:C` is the row class. When "Convert to shape" is pressed, then all six individuals are plain shapes, `:W` is at the grid's top-left corner, no former bar overlaps another shape, every other shape has the same box as before and all ten arrows (five facts, five types) are drawn.
- [x] AC-3 (FR-3): Given a grid, then every column's box overlaps every row's box, all bars lie inside the frame, columns have equal widths and gaps, rows have equal heights and gaps, and no bar name overlaps a crossing. Both class names are drawn at their edges. A screenshot of the ACME B grid, checked once by the user, is the baseline.
- [x] AC-4 (FR-4): Given the design guide with other grid values, then the drawn grid uses them. The existing test against hard-coded style values passes. In the shipped guide the column and row tints differ, and their lines and names use the individual's colour.
- [x] AC-5 (FR-5): Given the base fixture without links between rows and columns, then the grid has no dots. Given `:r1 :via :c1` and `:c1 :hosts :r1`, then it has exactly one dot, at `:r1` × `:c1`; selecting it lists both facts, and choosing one highlights it in the source.
- [x] AC-6 (FR-6): Given the facts of AC-5, `:c1 :next :c2`, `:r1 :uses :X` and `:W :ownedBy :X`, then only the arrows of the last three are drawn. The second attaches to the bar `:r1` and the third to the grid's border. The panel of the grid lists the five `consistsOf` facts.
- [x] AC-7 (FR-7): Given a further part `:d` of a class `:D`, then `:d` is a plain shape outside the grid with its `consistsOf` arrow to the grid's border, and the shapes `:C` and `:R` are outside the grid.
- [x] AC-8 (FR-8): Given a saved grid, when `:r4 a :R` and `:W :consistsOf :r4` are added to the source, then `:r4` is the last row and the report counts it as new. When `:r2` is removed, then the rows are `:r1`, `:r3`, `:r4` and the report counts the removal. Given `:R` with `owl:oneOf ( :r1 :r2 :r3 )`, when `:r4` is added between `:r1` and `:r2`, then it is the second row; if the user had reordered the rows before, it is the last one.
- [x] AC-9 (FR-9): Given `:C` with `owl:oneOf ( :c2 :c1 )`, then the columns start as `:c2`, `:c1`. Without it they follow the file. e2e: when `:c1` is moved with the keyboard, saved and reopened, then the changed order is shown, also after the closed list is reordered in the source.
- [x] AC-10 (FR-10): e2e: dragging from a bar moves the whole grid and changes no bar's place within it. Resizing keeps the equal sizes of AC-3 and stops at the smallest size at which names and dots fit. Clicking a bar selects its individual; clicking the grid's empty area selects `:W`. Auto-layout leaves the grid's size unchanged and no shape overlaps it.
- [x] AC-11 (FR-11): Given a grid made at level 2, then levels 3 and 4 show it with the same classes and order, and level 1 does not. A part visible only from level 3 is last there and missing at level 2. At level 3 the choices, reordering and "Convert to shape" are not available and the panel names level 2. Moving it at level 3 does not change level 2. Converting back at level 2 removes it at levels 2, 3 and 4.
- [x] AC-12 (FR-12): Given a grid `:W` linked to a shape `:P`, when `:P` is a frame, then `:W` can be ticked and moves with its bars. For a bar, "Convert to frame" and "Convert to grid" are disabled with a reason, and it can't be ticked in a frame. Given `:c1` is in a frame at level 2 and the grid is made at level 2, then `:c1` is not a bar and the panel names the frame. Given `:c1` is in a frame at level 3 and the grid is made at level 2, then `:c1` is a bar at levels 2, 3 and 4 and a message names `:c1` and level 3. Contradicting files on disk give the same results.
- [x] AC-13 (FR-13): Given `:x` is a `:C` and an `:R`, then it is a column, not a row, and the panel says so.
- [x] AC-14 (FR-14): Converting, changing a class, swapping and reordering each take exactly one undo, and undo restores the earlier layout at the more detailed levels. After the conflict of AC-12, levels 2 and 3 are marked unsaved and one undo brings the membership at level 3 back.
- [x] AC-15 (FR-15): Given grids defined at two levels, when they are saved and reopened, then every level shows the same grids, order, positions and sizes; saving again without changes gives byte-identical files; the `.ttl` is byte-identical. Layout files of versions 1 to 3 open as before, with the frames of version 3.
- [x] AC-16 (FR-16): Given a grid, when `:R` is removed from the source, then the grid is gone, the report counts it and `:c1` and `:c2` are plain shapes. When only all parts of `:R` are removed, then the grid stays with its columns and no rows.
- [x] AC-17 (FR-17): Given a grid with one dot and an arrow from a bar to an outside shape, when all is copied, then the draw.io XML has one container with the bars and the dot as its children at the same relative positions, and the connector ends at the bar. The message counts the grid and its bars and not the dot. A bar copied alone is a plain shape with the bar's size. The draw.io command-line test of spec 0003 accepts the result.
- [x] AC-18 (FR-18): A test opens the committed ACME B files and finds the grid of FR-18, defined at level 1 and inherited by levels 2 to 4. Checked once, at delivery: no level shows any of the 14 arrows that level 1 shows today, there are no dots, opening each level reports nothing new or removed, and `ontology.owl.ttl` is byte-identical.
- [x] AC-19 (regressions): The existing tests of frames, layout, saving and copying pass.

## Edge cases and failure modes
- **The layout file of a less detailed level is corrupt, of an unknown version or deleted:** its grids are missing at the more detailed levels, as for frames. No file is overwritten until the user saves.
- **The same shape is stored as a frame and as a grid at one level** (a hand edit or a merge): the frame is kept, and the grid is dropped and reported.
- **A part loses its last link to the owner, or its type:** it leaves the grid and becomes a plain shape at a free spot, with its arrows.
- **A part has several links to the owner and one is removed:** it stays a bar.
- **Many parts:** the grid grows so that every name stays readable. There is no limit and no scrolling inside the grid.
- **A grid grows over another shape:** that shape stays where it is, as with frames.
- **An arrow is selected when converting hides it:** it is no longer selected.

## Open questions
- None. `/plan` decides the new version number and how the file stores a grid, and records both in an app ADR.
