# Tasks 0016 · Draw union domains and ranges

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. `U` = `npm test -w apps/ontology-diagram-editor`. All paths are under `apps/ontology-diagram-editor/`.

- [x] T1 · Before any change in `src/`: add `test/unit/reader/no-unions.test.ts`, which compares nodes, edges and `undrawnProperties` of `acme-v2`, `acme-v3` and `acme-v5` with a stored snapshot. Later tasks never update this snapshot — covers AC-9 — check: U passes, and `git diff --stat -- src` shows no change
- [x] T2 · Reader, tests first: add `test/fixtures/union.owl.ttl` and `test/unit/reader/unions.test.ts`, and change the blank-node test in `properties.test.ts` to an `owl:intersectionOf`. Then add `src/reader/class-values.ts` and `V.unionOf`, and use them in `properties.ts`. Remove `namedObjects` from `build.ts`; nothing else uses it — covers AC-1, AC-2, AC-4, AC-5, AC-6 (list), AC-9 and the edge cases — check: U · `unions.test.ts`, `properties.test.ts`, `no-unions.test.ts`
- [x] T3 · Frames: add the union case to `test/unit/model/frames.test.ts` (no source change expected) — covers AC-8 — check: U · `frames.test.ts` › "spec 0016 AC-8"
- [x] T4 · Placement, tests first: add the two spec 0016 tests to `merge.test.ts`. Then change `place-new.ts` (keep saved routes at unchanged boxes, free lane for new arrows) and pass `savedNodes` in `merge.ts` — covers AC-7 — check: U · `merge.test.ts`, `place-new.test.ts`; the parallel test fails with the straight guide before the change
- [x] T5 · Details panel, test first: add `test/unit/shell/union-details.test.tsx`, then change the heading in `DetailsPanel.tsx` and the comment of `undrawnProperties` in `src/model/graph.ts` — covers AC-3, AC-6 (heading) — check: U · `union-details.test.tsx`
- [x] T6 · Open the ACME v4.0 ontology in the running app **without saving**. Levels 1 and 2 show `created by` to ProductTeam; levels 3 and 4 also show it to Engineer — covers AC-4 and the goals — check: screenshots of levels 1 and 3; `git status --short data/` is empty
- [x] T7 · Full gate and docs: add plan 0016 to the "Reflects" line of `docs/architecture/architecture.md` and take a metrics snapshot with `/arch-metrics` — covers all ACs — check, from the repo root: `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e -w apps/ontology-diagram-editor` and `pre-commit run --all-files` pass
