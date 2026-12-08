# App: ontology-diagram-editor

This file adds to the root `CLAUDE.md`; everything there applies here too. Purpose: Shows a local OWL Turtle ontology as an editable diagram next to its source and saves the layout beside it.

## Where things live for this app

| Path | What it holds |
|------|---------------|
| `apps/ontology-diagram-editor/docs/architecture/architecture.md` | This app's internal architecture: its components and runtime flows |
| `apps/ontology-diagram-editor/docs/architecture/components.json` | This app's components and their allowed dependencies (paths are relative to the repo root) |
| `apps/ontology-diagram-editor/docs/architecture/adr/` | Decisions that concern this app only, cited as `ontology-diagram-editor/ADR-NNNN` |
| `apps/ontology-diagram-editor/docs/specs/` | Specs whose scope is this app only. Ideas always live in the root `docs/ideas/` |
| `apps/ontology-diagram-editor/.env.example` | Variables this app adds to, or overrides in, the root `.env.example` |

## Rules specific to working in an app

1. **Never import from another app.** Use libraries from `libs/` (listed in this app's `mayDependOn` in the root `docs/architecture/components.json`) or a shared dataset through its contract.
2. **Shared data goes through contracts.** This app writes only the datasets it owns and reads others only as described in `libs/contracts/<dataset>/`. A new read or write is a change to the root `components.json` (and possibly a root ADR).
3. **Decide where a decision belongs.** If it changes anything another app can see (a contract, libraries, a base env variable, repo tooling), it is a root ADR; otherwise an app ADR here.
4. **Configuration comes from the environment**, loaded by `tools/env/with-env.sh ontology-diagram-editor`. Never read `.env` files from code paths of your own, never hard-code secrets.

## Commands

Tech stack (plan 0001, ADR-1001/1002): TypeScript; Node.js server with built-in `http`; browser UI in Preact bundled by Vite; N3.js (Turtle), ELK.js (layout); Vitest (unit, component) and Playwright (e2e). These commands work once T1–T2 of plan 0001 are done.

| What | Command (from the repo root) |
|------|------------------------------|
| Install | `npm install` |
| Build | `npm run build -w apps/ontology-diagram-editor` |
| Run | `tools/env/with-env.sh ontology-diagram-editor -- npm start -w apps/ontology-diagram-editor -- [<file.ttl>] [--root <dir>]` (another design guide: set `DIAGRAM_EDITOR_GUIDE_FILE`; a bad guide exits with code 78) |
| Unit tests | `npm test -w apps/ontology-diagram-editor` |
| End-to-end tests | `npm run e2e -w apps/ontology-diagram-editor` (add `-- --project=all` for WebKit too). `test/e2e/drawio-cli.spec.ts` (spec 0003 AC-8) needs the draw.io desktop app at `/Applications/draw.io.app` (reference v32.7.4) and is skipped without it; the clipboard tests run in Chromium only. The frame screenshot in `test/e2e/frames.spec.ts` (spec 0006 AC-6), the design-guide screenshot in `test/e2e/design-guide.spec.ts` (spec 0007 AC-12) and the grid screenshot in `test/e2e/grid.spec.ts` (spec 0021 AC-3) have Chromium-on-macOS baselines and are skipped elsewhere; refresh them with `-- --update-snapshots` only after the user has checked the picture. Specs that drag route segments start the app with `test.use({ guideFile: ORTHOGONAL_GUIDE })` |
| Lint | `npm run lint -w apps/ontology-diagram-editor` |

App rules:
- The server never parses Turtle and writes only `<name>.owl.ttl.L1.json` … `L4.json` (one layout file per visibility level, ADR-1004; format v5 with the user's frame and grid choices, ADR-1016; v1 to v4 are still read) next to an open `.ttl`, never a read-only one; every path goes through the realpath sandbox. The legacy `<name>.owl.layout.json` is never read or written.
- Every layout edit is a pure `Layout → Layout` function in `layout-editing`; routes must satisfy `isValidRoute` for the guide's line shape (ADR-1011).
- Visual values come only from the design guide (`design-guides/*.yaml`, checked by `src/guide/schema.ts`; ADR-1010), passed as a parameter, never kept in a global; `test/unit/guide/no-hard-coded-style.test.ts` enforces it. The browser imports only `src/guide/index.ts`; `src/guide/load.ts` is Node-only.
- The layout file format is owned by `document-codec`; changing it needs a version bump and an app ADR (ADR-1004, ADR-1016).
- Everything drawn, laid out, selected or saved goes through `visibleGraph(graph, level, choices)` (diagram-model); never filter hidden elements anywhere else. It is also the only place that decides what is drawn as a frame, grid, bar or heading (ADR-1008, ADR-1013, ADR-1015, ADR-1017).
- Frames come only from the user's choices (`FrameChoices` per level, spec 0019), never from the ontology; `drawAs` has no effect. Choices must go through `settleFrames` before anything uses them, and a frame command changes the shown and every more detailed level in one undo step (ADR-1013). Tests give a graph its frames with `choicesOf` from `test/support/frames.ts`.
- A crossing grid (spec 0021) is a `Frame` with a `grid` part; code that means only frames must check for it. Its bars are claimed by class, never chosen one by one, and `arrangeBars` in `layout-editing` is the only function that sets a bar's box. Tests use the base fixture and `gridOf` from `test/support/grids.ts`.
- In a grid with class shapes (spec 0022), the two classes are **headings**: members of the grid with the box kind `bar`, also set only by `arrangeBars`. Code that means only columns and rows must use `grid.columns` and `grid.rows`, not `members`. Any other use of a class wins over a heading and gives the grid grey text; ask `usedAs` or `classInUse` in diagram-model, never check it elsewhere (ADR-1017). `gridOf` gives grey text, `withShapes(gridOf(…))` class shapes; a grid made with a command has class shapes if both classes are free.
- `test/support/print-arrows.ts <file.ttl> <property IRI>` prints the arrows of one property at each level as JSON. `tools/ontology/uses-platform-service.test.mjs` starts it as a child process (spec 0017), so keep its arguments and output stable.
- `test/support/print-frames.ts <file.ttl>` prints the frames of a file and its layout files at each level as JSON. `tools/ontology/acme-frames.test.mjs` starts it as a child process (spec 0019), so the same holds for it. It leaves grids out.
- `test/support/print-grids.ts <file.ttl>` prints the crossing grids in the same way. `tools/ontology/acme-b-grid.test.mjs` starts it as a child process (spec 0021), so the same holds for it. A grid with class shapes also has `headings`.
- `test/support/print-boxes.ts <file.ttl>` prints key, kind, parent and box of everything drawn at each level as JSON. The same test starts it (spec 0022), so the same holds for it.
