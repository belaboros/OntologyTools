# Plan 0031 · Toolbar improvements

- **Status:** draft
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-23

## Approach
`Toolbar.tsx` gets the new name and order. The command `autoLayout` in `use-editor.ts` fits the diagram after its result is applied, as Layout Nodes does.

## Verification map
| AC | Check |
|----|-------|
| AC-1 | `test/unit/shell/toolbar.test.tsx` |
| AC-2 | `test/e2e/viewport.spec.ts`, `test/unit/shell/routing-refused.test.tsx` |
