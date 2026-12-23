# App: ontology-diagram-editor

This file adds to the root `CLAUDE.md`; everything there applies here too. Purpose: Shows a local OWL Turtle ontology as an editable diagram next to its source and saves the layout beside it.

This app's architecture, components, ADRs (cited as `ontology-diagram-editor/ADR-NNNN`) and specs are in `apps/ontology-diagram-editor/docs/`; paths in its `components.json` are relative to the repo root. Run it with its environment through `tools/env/with-env.sh ontology-diagram-editor -- <command>`; its code never reads `.env` files itself.

## Commands

Tech stack (plan 0001, ADR-1001/1002): TypeScript; Node.js server with built-in `http`; browser UI in Preact bundled by Vite; N3.js (Turtle), ELK.js (positions), `@diagram-layout/diagram-editor` (canvas) and `@diagram-layout/edge-layouter` (arrow routes) from npm (ADR-1020); Vitest (unit, component) and Playwright (e2e). These commands work once T1–T2 of plan 0001 are done.

| What | Command (from the repo root) |
|------|------------------------------|
| Install | `npm install` |
| Build | `npm run build -w apps/ontology-diagram-editor` |
| Run | `tools/env/with-env.sh ontology-diagram-editor -- npm start -w apps/ontology-diagram-editor -- [<file.ttl>] [--root <dir>]` (another design guide: set `DIAGRAM_EDITOR_GUIDE_FILE`; a bad guide exits with code 78) |
| Run with live reload | `./12_dev_OntologyEditor.sh [<file.ttl>] [--root <dir>]` (`npm run dev`, spec 0027): shows a saved change at once, on port 5173 or the next free one |
| Unit tests a change affects | `npm run test:changed -w apps/ontology-diagram-editor` (uncommitted changes; add `-- origin/main` for the whole branch) |
| Unit tests | `npm test -w apps/ontology-diagram-editor` |
| End-to-end tests | `npm run e2e -w apps/ontology-diagram-editor` (only WebKit: `npm run e2e:webkit`; both: add `-- --project=all`). Skipped specs and screenshot baselines: `test/CLAUDE.md` |
| Lint | `npm run lint -w apps/ontology-diagram-editor` |

App rules:
- The server never parses Turtle and writes only `<name>.owl.ttl.L1.json` … `L4.json` (one layout file per visibility level, ADR-1004; format v7 with the user's frame and grid choices, placed ends of arrows and right-angled routes, ADR-1022; v1 to v6 are still read) next to an open `.ttl`, never a read-only one; every path goes through the realpath sandbox. The legacy `<name>.owl.layout.json` is never read or written.
- Every layout edit is a pure `Layout → Layout` function in `layout-editing`; every arrow route comes from the npm package `edge-layouter`, and only `src/layout/routing.ts` calls it (ADR-1020). Make new routes with `routeEdges`, keep bend points with `fitEdges`, and ask `isSettled` whether a saved route can stay. An end the user placed (`EdgeRoute.placed`, spec 0023) stays at its side and fraction of the drawn outline (ADR-1019). A route with `EdgeRoute.bends` is right-angled (spec 0030): its corners are the router's, and `fitEdges` keeps it right-angled. Routes are in whole units.
- The canvas and its gestures are the npm package's `DiagramEditor`; don't add gestures, snapping or SVG shapes here, change them in [DiagramLayout](https://github.com/belaboros/DiagramLayout/) and raise both packages to the same exact version. Only `src/ui/diagram/to-diagram.ts` and `from-diagram.ts` convert between `Layout` and the package's `Diagram` (ADR-1020).
- Visual values come only from the design guide (`design-guides/*.yaml`, checked by `src/guide/schema.ts`; ADR-1010), passed as a parameter, never kept in a global; `test/unit/guide/no-hard-coded-style.test.ts` enforces it. The browser imports only `src/guide/index.ts`; `src/guide/load.ts` is Node-only.
- The layout file format is owned by `document-codec`; changing it needs a version bump and an app ADR (ADR-1004, ADR-1022).
- Everything drawn, laid out, selected or saved goes through `visibleGraph(graph, level, choices)` (diagram-model); never filter hidden elements anywhere else. It is also the only place that decides what is drawn as a frame, grid, bar or heading (ADR-1008, ADR-1013, ADR-1015, ADR-1017).
- Frames come only from the user's choices (`FrameChoices` per level, spec 0019), never from the ontology; `drawAs` has no effect. Choices must go through `settleFrames` before anything uses them, and a frame command changes the shown and every more detailed level in one undo step (ADR-1013). Tests give a graph its frames with `choicesOf` from `test/support/frames.ts`.
- A crossing grid (spec 0021) is a `Frame` with a `grid` part; code that means only frames must check for it. Its bars are claimed by class, never chosen one by one, and `arrangeBars` in `layout-editing` is the only function that sets a bar's box. Tests use the base fixture and `gridOf` from `test/support/grids.ts`.
- In a grid with class shapes (spec 0022), the two classes are **headings**: members of the grid with the box kind `bar`, also set only by `arrangeBars`. Code that means only columns and rows must use `grid.columns` and `grid.rows`, not `members`. Any other use of a class wins over a heading and gives the grid grey text; ask `usedAs` or `classInUse` in diagram-model, never check it elsewhere (ADR-1017). `gridOf` gives grey text, `withShapes(gridOf(…))` class shapes; a grid made with a command has class shapes if both classes are free.
- Tests in `tools/ontology/` start the `test/support/print-*.ts` scripts as child processes: keep their arguments and output stable (`test/CLAUDE.md`).
