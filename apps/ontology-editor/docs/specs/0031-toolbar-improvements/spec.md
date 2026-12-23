# Spec 0031 · Toolbar improvements

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0031-toolbar-improvements](../../../../../docs/ideas/0031-toolbar-improvements.md)
- **Last updated:** 2026-12-23

## Problem
"Auto-layout" stands beside "Layout Nodes" (spec 0030), and its name does not say that both place the shapes. After it, a part of the diagram can be outside the pane. Save is far from Open.

## Goals
- The toolbar shows what belongs together, and the whole diagram is visible after it was laid out.

## Non-goals
- Changing the layout that the button makes, or the word "auto-layout" for it in the code and in earlier specs and ADRs.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | The button "Auto-layout" is called "Layout Nodes 0". | must |
| FR-2 | After Layout Nodes 0 the view is the one that the Fit button gives. This replaces the non-goal of spec 0029 for this button. | must |
| FR-3 | Save is directly to the right of "Open…". | must |

## Acceptance criteria
- [x] AC-1 (FR-1, FR-3): the toolbar starts with "Open…" and "Save", and "Layout Nodes 0" comes before "Layout Nodes"; no button is called "Auto-layout".
- [x] AC-2 (FR-2): after zooming in, Layout Nodes 0 gives the view of Fit. If the layout fails, the view stays.

## Open questions
_None._
