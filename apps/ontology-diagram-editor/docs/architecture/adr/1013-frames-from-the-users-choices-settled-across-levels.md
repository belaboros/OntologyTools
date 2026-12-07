# ADR-1013: Decide frames from the user's choices, settled across levels by one function, and carry a change to the more detailed levels at once

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-07
- **Related:** spec 0019 (FR-4 – FR-12), plan 0019; [ADR-1012](1012-layout-file-format-v3-with-frame-choices.md); supersedes only the first point of [ADR-1008](1008-frames-in-the-visible-graph-and-the-layout.md) ("Reader marks candidates, the model resolves them") and its "a layout edit changes one level" assumption; the rest of ADR-1008 stands (owner's box is the frame, frame-aware edits, ELK compound nodes)

## Context
Until spec 0019 a frame followed from the ontology: the reader marked candidate links (`frameLink`) and `visibleGraph(graph, level)` turned them into a frame tree. Each level had its own layout, undo history and file, and no edit touched more than one level.

Now the user chooses the frames, and a choice made at one level also applies at every more detailed level (a higher number). Three things become possible that were not before:

- **Levels can contradict each other.** Level 3 has X in frame A, and then level 2 puts X in frame B. Files on disk can contradict each other too, after a hand edit, a merge in git or a failed save. The less detailed level must win.
- **The ontology can contradict the choices**, when an element or the last link between two elements is gone.
- **One edit changes several levels**, with one undo for all of them, although every level keeps its own history.

## Decision
- **Choices are data of their own.** diagram-model defines `LevelFrames` (`made`: owners of frames made at the level; `members`: owner → members added at the level) and `FrameChoices` (one per level). The session holds one `FrameChoices` for all four levels, read from all files when the document opens, even for levels that are not shown yet.
- **One function settles them.** `settleFrames(graph, choices)` goes from level 1 to level 4, and within a level in owner, then member order. It keeps what is valid and returns every entry it dropped, with a reason: `stale` (element, link or frame is gone), `conflict` (second parent or cycle) or `redundant` (a less detailed level already says the same). Opening, reloading, every frame command, undo and redo all go through it, so the rules exist once. A link visible at a level is visible at every more detailed level, so what is valid at its own level is valid above it too.
- **`visibleGraph(graph, level, choices)` still decides what is drawn.** It builds the frame tree from the settled choices of levels 1 to `level` and leaves out every edge between an owner and its direct member, of any kind and direction. Nothing else decides frames. The reader knows nothing about them any more.
- **A frame command changes all affected levels at once.** The session first builds the more detailed levels that have a layout file and were not shown yet. It then settles the changed choices and brings every loaded level from the shown one upwards in line with `reframe` (auto-layout): boxes change kind in place, shapes that enter a frame move to a free spot inside, unticked shapes move just outside, nothing else moves. A level without a file that was not shown yet needs nothing; it gets the frames when it is built.
- **Undo belongs to the level where the command was given.** A frame step stores that level's layout and choices, the entries that settling dropped elsewhere, and each other level's layout before and after. Undo puts the choices back and settles again. Another level gets its exact earlier layout back if its layout is still the one the step left (same object); otherwise its current layout is brought in line with `reframe`. A layout restored from a history that predates a frame change is brought in line the same way, so histories need not be cleared.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Keep `frameLink` on edges and let the session set it from the choices | `visibleGraph` unchanged | Subclass links point from member to owner, others from owner to member, and several links can join one pair; a graph rewritten on every click | The choice is about two shapes, not about one edge |
| Settle lazily, inside `visibleGraph` | No separate step | Dropped entries can't be reported or undone, and stay in the files | FR-9 and FR-12 ask for a report |
| Bring other levels in line only when they are shown | Less work per click | Save would not write them (AC-10 asks for both files), and undo could not restore their positions | Fails AC-10 |
| One undo history for the whole document | Simple multi-level steps | Undo at level 2 could undo an unrelated move at level 4; changes spec 0002 FR-10 | Histories per level stay |
| Clear the history of the other levels after a frame change | No old layouts to bring in line | The user loses undo steps on levels they are not looking at | `reframe` is needed anyway |

## Consequences
- **Positive:** one rule set for files, edits and undo; the panel can ask the same data why a shape can't be ticked; the reader gets simpler.
- **Negative / trade-offs:** `undo` and `redo` need the design guide and the text measurer, because they may have to place shapes; a frame command at level 1 may build three more levels; undo at a level can bring back a member that was undone at another level in between.
- **Follow-up:** diagram-model (`frame-choices.ts`, `frames.ts`, `levels.ts`), ontology-reader (remove `draw-as.ts`), auto-layout (`reframe.ts`, `spots.ts`), document-codec, session (`frames.ts`, `history.ts`), app-shell (`FrameSection.tsx`); responsibilities in `components.json`, "Frames" flow in `architecture.md`, app `CLAUDE.md`.
