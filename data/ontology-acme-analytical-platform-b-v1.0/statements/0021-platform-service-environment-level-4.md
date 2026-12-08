# 0021 · PlatformService and Environment move to level 4

- **Date:** 2026-12-08
- **Status:** DRAFT <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /change-term PlatformService "move it to level-4"
> /change-term Environment "move it to level-4"

## Refinements

None.

## Conflicts

Tried on a copy. No logical change, because the reasoner ignores levels: all UATs pass offline.

- **Diagram:** the crossing grid of the platform disappears at all four levels. It is made at level 1 and takes its columns from `:Environment` and its rows from `:PlatformService`; the editor drops a grid whose classes are hidden at the level where it is made (spec 0021 of the diagram editor). The test `tools/ontology/acme-b-grid.test.mjs` (FR-18: the grid is made at level 1) then fails, which blocks the commit.
- **Arrows gone at levels 1 to 3:** PlatformService "owned by only" PlatformTeam (statement 0011), and the "is a" arrows from the 9 services and environments to their class, which the grid hides today anyway.
- **UATs:** 3 items are asked at level 1, require `:PlatformService` and do not name it in the question, so a live run can hide it (own reading of the code, not run live): `Q1-what-does-a-platform-team-do` (0011), `Q1-what-is-snowflake` (0015), `Q1-what-is-idpp` (0016). Items that name the class in their text are not affected.
- The definition of `:PlatformTeam`, at level 1, still mentions PlatformService.

## Alternatives

All three move both classes to level 4 and ask the 3 UAT items at level 4.

**A. Grid at level 4 only.** Levels 1 to 3 show the platform and its 9 parts as separate shapes with "consists of" arrows. The grid test must change, against FR-18.

**B. A frame instead of the grid.** The 9 parts are plain boxes inside the platform at every level; no grid anywhere, because a shape cannot be a frame at one level and a grid at another. The grid test must change or go, against FR-18.

**C. First let the editor keep a grid whose classes are hidden (recommended).** The classes disappear as boxes at levels 1 to 3 and the grid stays. It needs a change of the diagram editor, so an idea and a spec; until then nothing changes here.

## Proposed UATs

None new, because the meaning does not change.

## Decision

## Result

## Q&A log
