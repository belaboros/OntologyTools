# Tasks 0007 · Design guides for diagrams: shapes and lines

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. Every task also runs `npm run lint -w apps/ontology-diagram-editor` and `npm test -w apps/ontology-diagram-editor`.

## Guide file and loader
- [x] T1 · Add `yaml` 2.9.1 and `zod` 4.6.7 (exact) to the app; check that the language hook allows `design-guides/*.yaml`; register the **design-guide** component (`src/guide/**`, public `index.ts` and `load.ts`, depends on diagram-model) in the app's `components.json`, and the new dependency edges of the plan — covers setup — check: `npm install`, `npm run lint:deps`
- [x] T2 · `src/guide/schema.ts` (zod schema, strict objects, colour/positive-number/enum checks, fixed text line count per kind) and `src/guide/index.ts` (inferred types, `fontCss`, `strokeOf`, `edgeLook`); add `LineShape` to diagram-model. Test that the built UI bundle contains neither `zod` nor `yaml` — covers FR-1, FR-2, FR-5 — check: `test/unit/guide/schema.test.ts`, `test/unit/guide/bundle.test.ts`
- [x] T3 · `src/guide/load.ts`: `parseGuide(text, file)` and `loadGuide(path)` returning `{ file, key, reason }` errors for a missing file, a YAML error and each schema error — covers FR-8, AC-9 (unit part) — check: `test/unit/guide/load.test.ts` › error cases
- [x] T4 · Write `design-guides/variant-b.yaml` with comments, grouped into `shapes`, `lines`, `spacing`, `canvas`, with the values of the plan's decision table; add the test fixtures `test/fixtures/guides/{orthogonal,missing-key,bad-colour,wide}.yaml` — covers AC-1 — check: `load.test.ts` › "variant-b.yaml passes the schema and returns its values"
- [x] T5 · `test/support/guide.ts`: `VARIANT_B`, `ORTHOGONAL`, `withGuide(overrides)`, a font-aware test measurer (width = chars × size × 0.6) — covers test setup — check: `npm test -w apps/ontology-diagram-editor`

## Model and reader
- [x] T6 · ontology-reader fills `DiagramNode.superclasses` (sorted labels of named superclasses); diagram-model `nodeLines(node)` (FR-4: `a <types>` / `individual`, `⊑ <supers>` / `class`, one line for external) — covers FR-4, AC-5 (text) — check: `test/unit/model/node-lines.test.ts`, reader test for `superclasses`

## Routing and layout edits (ADR-1011)
- [x] T7 · `isValidRoute(…, shape)` and `isCleanRoute(…, shape)`; `src/layout/rules.ts` (`LayoutRules`, `layoutRules(guide)`); `routeBetween`/`loopRoute` take `rules` (lane step, loop gap); Euclidean `routeLength`. Update callers and existing tests with `ORTHOGONAL` rules, behaviour unchanged — covers FR-6, FR-7 — check: all existing `test/unit/layout/*` and `test/unit/model/route-invariant.test.ts` pass; `route-invariant.test.ts` › "straight allows diagonal segments"
- [x] T8 · `straightRoute`, `refitEnds` (straight and orthogonal) and `fitRoute`; `routeBetween` with `straight` returns `straightRoute` — covers FR-6, AC-7 (router), edge cases loop and parallel edges — check: `test/unit/layout/straight-route.test.ts`, `test/unit/layout/refit-ends.test.ts`
- [x] T9 · `moveNode`, `moveNodes`, `refitRoutes`, `growFrames`, `resizeFrame` use `fitRoute` and take `rules`; `FrameContext.rules` replaces the `FRAME_*` constants (padding, label band/inset/margin/position, empty size, incl. `top-left`); `moveSegment` is a no-op with `straight` — covers FR-2 (frames), FR-6, FR-10 — check: `test/unit/layout/*` incl. new cases "straight: moving a node keeps bend points and refits the ends", "top-left label band"

## Auto-layout and codec
- [x] T10 · `TextMeasurer(text, font)`; `nodeSize(node, guide, measure)` from the guide's lines and size; ELK options and frame padding from `guide.spacing` / `shapes.frame`; straight routes after ELK with the default label offset — covers FR-4, FR-6, FR-7, AC-5 (width), AC-7, AC-8 — check: `test/unit/autolayout/node-size.test.ts`, `spacing.test.ts`, `line-shape.test.ts`, existing autolayout tests
- [x] T11 · `placeNew`, `mergeLayout`, `levelLayout`, `readDocument` options take the guide; kept routes go through `fitRoute`, so resized boxes keep their bend points — covers FR-10, AC-11 — check: `test/unit/codec/merge.test.ts` › "a layout saved before spec 0007 keeps positions and bend points" (VARIANT_B and ORTHOGONAL), layout-file version still 2
- [x] T12 · session holds the guide and passes it to codec, layout edits and auto-layout — covers FR-1 — check: session tests and `npm run typecheck`

## Server and shell
- [x] T13 · `SessionInfo.guide` in api-contract; `ServerOptions.guide`; `/api/session` returns it; `main.ts` loads `DIAGRAM_EDITOR_GUIDE_FILE` or the shipped file before listening, prints `<file>: <key>: <reason>` and exits 78 on errors; add the variable to `.env.example` — covers FR-1, FR-8, AC-9 — check: `test/unit/server/guide-startup.test.ts`, server session test, `tools/env/with-env.sh ontology-diagram-editor --check`
- [x] T14 · app-shell waits for the session's guide and passes it and `canvasMeasurer(font)` down; a guide error answer shows a banner — covers FR-1 — check: shell tests, `npm run typecheck`

## Drawing
- [x] T15 · `style.ts`: attribute builders from the guide; static `<style>` without visual values; `shapes.tsx` draws nodes (pill / radius, two text lines with their fonts), frames (guide label position and fonts) and edges (source colour, width, dash, label font and halo) — covers FR-2, FR-3, FR-4, FR-5, AC-3, AC-4, AC-5 — check: `test/unit/diagram-view/guide-look.test.tsx` (AC-3 … AC-5 cases), existing `render.test.tsx`, `frames.test.tsx`
- [x] T16 · Markers per arrowhead shape and colour (`triangle`, `hollow-triangle`, `open`, `none`) with the guide's size — covers FR-5, AC-6 — check: `guide-look.test.tsx` › "arrowheads and dashes per edge kind", "a test guide's arrowSize and line width reach the marker and the stroke"
- [x] T17 · Canvas chrome from `guide.canvas` and grid size from `guide.spacing.grid` (`DiagramView.tsx`, `snap.ts`, `keys.ts`); selection highlight from the guide; with `straight`, a press on a line selects it and starts no segment drag — covers FR-7, FR-11, idea Q12 — check: `gestures.test.tsx` › "straight: a drag on a line selects it and changes no route", `snap.test.ts`, `keys.test.tsx`
- [x] T18 · `no-hard-coded-style.test.ts` and removal of every remaining literal it finds — covers AC-2 — check: `test/unit/guide/no-hard-coded-style.test.ts`

## draw.io export
- [x] T19 · `drawio/styles.ts` builds styles from the guide per the plan's mapping table; two-line `html=1` values with HTML-escaped labels; `edgeStyle=none` with waypoints for straight lines — covers FR-9, AC-10 — check: `test/unit/drawio/guide-styles.test.ts`, updated `styles.test.ts`, `convert.test.ts`, `frames.test.ts`, escaping case `<b>&"`; `test/e2e/drawio-cli.spec.ts` where draw.io is installed

## End-to-end and docs
- [x] T20 · e2e: servers of tests that drag segments start with `orthogonal.yaml`; position assertions read sizes from the guide — covers no regression — check: `npm run e2e -w apps/ontology-diagram-editor`
- [x] T21 · `test/e2e/design-guide.spec.ts`: ACME promotion steps (`acme-v5.owl.ttl`) drawn with variant-b, screenshot test — covers AC-12 — check: the test runs against a fresh baseline
- [x] T22 · **User check:** show the new AC-12 screenshot and the refreshed spec 0006 frame screenshot (`frames-level2`) to the user next to Variant B; commit the baselines only after approval, and log it in the idea's Q&A — covers AC-12 — check: user approval logged
- [x] T23 · Docs: app `architecture.md` (design-guide component, dependency diagram, a "Design guide" runtime flow, section 6 variable), app `components.json` responsibilities, app `CLAUDE.md` rules (ADR-1010, ADR-1011), spec 0007 NFR "Readability" wording if not already done, `/arch-metrics` snapshot — covers rule 5 — check: `npm run lint:deps`, `tools/monorepo/system-map.sh`, `pre-commit run --all-files`
