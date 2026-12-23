# Plan 0030 · Orthogonal edges and Layout Nodes

- **Status:** draft
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-23

## Approach
- Both packages go to 0.3.0, which has both features and exports `layOutNodes` for hosts with their own toolbar (DiagramLayout spec 0009). The app passes its ELK in the Web Worker to `elkLayouter`.
- `EdgeRoute.bends` ("rounded" or "sharp") marks a right-angled route. diagram-view turns it into the package's bend radius and back, document-codec stores it in layout file format v7 ([ADR-1022](../../architecture/adr/1022-layout-file-format-v7-with-right-angled-routes.md)).
- `src/layout/routing.ts` routes arrows with `bends` through the package's right-angled algorithm, around all shapes and beside the other arrows. The algorithm is found by its property `rightAngled`, not by its name.
- diagram-view's `layOutNodes` returns the new layout and the new orders of grids; the session's `applyNodeLayout` makes one undo step of both, or drops the result if the document has changed.
- The shell draws both split buttons with one component, `SplitButton`.

## Verification map
| AC | Check |
|----|-------|
| AC-1 | `test/unit/shell/layout-edges.test.tsx` |
| AC-2, AC-3, AC-4, AC-9 | `test/unit/shell/layout-nodes.test.tsx` |
| AC-5 | `test/unit/session/node-layout.test.ts` |
| AC-6 | `test/unit/codec/layout-file.test.ts`, `test/unit/shell/layout-nodes.test.tsx` |
| AC-7 | `test/unit/layout/right-angled.test.ts` |
| AC-8 | `test/unit/drawio/styles.test.ts`, `test/unit/drawio/convert.test.ts` |
