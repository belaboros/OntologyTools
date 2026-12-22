# Tests of ontology-diagram-editor

Paths are relative to `apps/ontology-diagram-editor/`.

## End-to-end tests

- CI runs them on Linux for every pull request, in Chromium and WebKit, and the three screenshot tests every night on macOS (root ADR-1026). Give a new screenshot test the tag `@mac-screenshot`. A failed run keeps its traces and pictures as an artifact.
- `test/e2e/drawio-cli.spec.ts` (spec 0003 AC-8) needs the draw.io desktop app at `/Applications/draw.io.app` (reference v32.7.4) and is skipped without it; the clipboard tests run in Chromium only.
- The frame screenshot in `test/e2e/frames.spec.ts` (spec 0006 AC-6), the design-guide screenshot in `test/e2e/design-guide.spec.ts` (spec 0007 AC-12) and the grid screenshot in `test/e2e/grid.spec.ts` (spec 0021 AC-3) have Chromium-on-macOS baselines and are skipped elsewhere; refresh them with `-- --update-snapshots` only after the user has checked the picture.
- The canvas is the npm package's, so its element names can change with a version. Tests find shapes, arrows and labels only through `test/e2e/support.ts` and `test/support/canvas.ts`.

## Scripts that other tests start

- `test/support/print-arrows.ts <file.ttl> <property IRI>` prints the arrows of one property at each level as JSON. `tools/ontology/uses-platform-service.test.mjs` starts it as a child process (spec 0017), so keep its arguments and output stable.
- `test/support/print-frames.ts <file.ttl>` prints the frames of a file and its layout files at each level as JSON. `tools/ontology/acme-frames.test.mjs` starts it as a child process (spec 0019), so the same holds for it. It leaves grids out.
- `test/support/print-grids.ts <file.ttl>` prints the crossing grids in the same way. `tools/ontology/acme-b-grid.test.mjs` starts it as a child process (spec 0021), so the same holds for it. A grid with class shapes also has `headings`.
- `test/support/print-boxes.ts <file.ttl>` prints key, kind, parent and box of everything drawn at each level as JSON. The same test starts it (spec 0022), so the same holds for it.
