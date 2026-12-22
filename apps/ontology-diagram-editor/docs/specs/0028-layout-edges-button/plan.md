# Plan 0028 · Layout Edges button with both center-to-center algorithms

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-22

## Approach
`layOutEdges` in diagram-view turns the layout into the package's diagram, calls the package's `layOutAll`, and takes the result back with `withEdit`, as every other edit of the canvas. The shell keeps the chosen algorithm beside the viewport and passes it to `DiagramView` for drags. `LayoutEdgesButton.tsx` draws the split button, because the package exports its own only together with its whole toolbar. No new dependency between components, so no ADR.

## Verification map
| AC | Check |
|----|-------|
| AC-1 to AC-5 | `test/unit/shell/layout-edges.test.tsx` |
| All levels of ACME v4.0 | By hand in Chromium, 2026-12-22: both algorithms on levels 1 to 4 without errors |
