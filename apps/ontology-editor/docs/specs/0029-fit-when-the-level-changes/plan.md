# Plan 0029 · Fit the diagram when another level is chosen

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-22

## Approach
The layout effect in `App.tsx` that fits a newly opened file also runs when the level changes. It runs after the page is updated, so it uses the size that the banners leave to the pane.

## Verification map
| AC | Check |
|----|-------|
| AC-1 | `test/e2e/viewport.spec.ts` |
