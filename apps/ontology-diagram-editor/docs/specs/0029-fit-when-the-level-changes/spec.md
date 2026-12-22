# Spec 0029 · Fit the diagram when another level is chosen

- **Status:** draft (built directly from the request, for the user to try; not reviewed yet)
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0029-fit-when-the-level-changes](../../../../../docs/ideas/0029-fit-when-the-level-changes.md)
- **Last updated:** 2026-12-22

## Problem
Each level has its own layout, but the view keeps its zoom and position when another level is chosen, so a part of the diagram can be outside the pane.

## Goals
- The whole diagram of a level is visible as soon as the level is chosen.

## Non-goals
- Remembering a zoom and position per level.
- Fitting after any other change, such as an edit, Undo or Auto-layout.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | Choosing another level in the toolbar shows its diagram as the Fit button would. | must |

## Acceptance criteria
- [x] AC-1 (FR-1): after zooming in and choosing another level, the view is the one that Fit gives, also when banners appear or go. An edit keeps the view.

## Open questions
_None._
