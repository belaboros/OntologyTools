# ADR-1017: Make the class shapes of a grid its arranged members, and let every other use of a class win over them

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-08
- **Related:** spec 0022 (FR-1, FR-5 – FR-9, FR-11, FR-13), plan 0022; [ADR-1016](1016-layout-file-format-v5-with-class-shapes.md); extends [ADR-1015](1015-grids-as-frames-with-arranged-members.md) and [ADR-1013](1013-frames-from-the-users-choices-settled-across-levels.md), which both stay in force

## Context
In a crossing grid with class shapes, the column class is drawn along the top edge and the row class along the left edge, inside the grid's border. These two shapes are the headings. They move with the grid, can't be moved alone, and the links between them and the owner are hidden. All other arrows attach to them.

A class has only one place in the diagram. It can already be a frame, a member of a frame, a grid, a bar, or a heading of another grid. The user decided that such a use is never undone because of a heading: the grid shows grey text instead, and says why (idea 0022, Q6 and Q11). This differs from the rule between levels in ADR-1013 and ADR-1015, where the less detailed level wins. A frame at level 3 can therefore decide how a grid of level 1 looks.

Two cases need care:
- **Order.** Whether a heading is possible depends on all levels, but choices are settled from level 1 to 4.
- **Undo and redo.** Every level has its own history. A redo at level 3 can put a class into a frame after level 1 has made it a heading. If the frame won, an undo step at level 3 would change the picture of level 1.

## Decision
- **Headings are members of the grid in the frame tree.** `Frame.members` of a grid with class shapes holds its bars and its two classes, and `GridPart.classShapes` says so. In a layout they have the same box kind as a bar, which now means "arranged in a grid". Moving, copying, nesting, hiding the links to the owner, the one block for auto-layout, and free spots for shapes that leave the grid therefore work through the code that bars use.
- **The function that arranges the bars also arranges the headings.** Nothing else sets their boxes.
- **One function says what a shape is used for.** `usedAs(taken, key, grid)` in diagram-model gives the frame, membership, grid, bar or heading that uses a shape, apart from one grid, with its level. Claims, settling, commands, panel reasons and messages all use it. Whatever is in force at some level is also in force at level 4, so a class is free if it is free there.
- **Settling drops class shapes, never the grid.** `settleFrames` settles as before. Then it looks, in the order of level and `rank`, for the first grid whose class shapes are not possible, turns them off, reports it and settles again, until all are possible. Each round turns off one grid, so it ends. A grid with class shapes also reserves its two classes, so that a grid settled later can't claim them as bars.
- **Commands ask first.** A new grid, or a changed class, gets class shapes only if both classes are free at every level, also from headings of more detailed grids. Commands that would use a heading at a level that shows its grid are refused.
- **Undo and redo never change a less detailed level.** When a step puts choices back at the shown level, entries that would use a heading of a grid from a less detailed level are left out and reported as a conflict.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Draw the headings as decoration of the grid and hide the class boxes | No change in the model | Arrows could not attach to them, and they could not be selected | Fails FR-7 and FR-8 |
| A box kind and a member list of their own | Names are exact | Every place that handles bars would handle headings in the same way a second time | No place needs the difference; drawing reads it from `GridPart` |
| The less detailed level wins, as for bars | One rule for everything | A frame at level 3 would lose a member because of a choice at level 1 | The user decided otherwise (idea Q11) |
| Decide class shapes while settling each level | No second round | Levels that are settled later can still use the class | Wrong result for exactly the case of Q11 |
| Let a redo at level 3 turn off the class shapes of level 1 | No special case in the history | A step of one level would change a less detailed one, which no step does today | Against FR-6, and hard to understand for the user |

## Consequences
- **Positive:** few changes outside geometry, settling and drawing; a class can't be drawn twice or not at all; all reasons and messages come from one function.
- **Negative / trade-offs:** settling runs once more for each grid that loses its class shapes. "Bar" in `BoxKind` and `Layout.grids` now includes headings, and code that means only columns and rows must use `grid.columns` and `grid.rows`.
- **Follow-up:** diagram-model (`grids.ts`, `claims.ts`, `frame-choices.ts`, `frames.ts`), layout-editing, auto-layout, session (`grids.ts`, `history.ts`, `apply-frames.ts`, `banners.ts`, panels), diagram-view, drawio-export; `components.json`, "Frames and grids" in `architecture.md`, app `CLAUDE.md`.
