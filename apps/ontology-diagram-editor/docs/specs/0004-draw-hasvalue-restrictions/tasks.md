# Tasks 0004 · Draw hasValue restrictions on the diagram

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. `U` = `npm test -w apps/ontology-diagram-editor`, `E` = `npm run e2e -w apps/ontology-diagram-editor`.

- [x] T1 · Fixtures: `test/fixtures/has-value.owl.ttl` and `has-value-reordered.owl.ttl` as listed in the plan; `largeOntology({ hasValue })` option in `generate-large.ts` (default output byte-identical) — covers AC-13, AC-14 (inputs) — check: U (existing suite green; a test that `largeOntology()` text is unchanged)
- [x] T2 · Model: `value` in `EdgeKind`/`EDGE_KINDS`, `restrictionLevel`, `ValueRestriction`, `ElementDetails.valueRestrictions` (reader fills `[]`); `value: ""` in the draw.io style table; `V.hasValue` — covers AC-7 (draw.io part) — check: `npm run typecheck`, U `styles.test.ts` › "AC-7: value, some, only connectors have the same style", `model/keys.test.ts` › "value keys parse and differ from assertion keys"
- [x] T3 · Reader, test first: `has-value.ts` (`hasValueCandidate`, `restrictionLevel`, `handleHasValue` with min-merge), hooked into `handleClassExpression` — covers AC-1, AC-2, AC-4, AC-5, AC-6, AC-8 — check: U `has-value.test.ts` (those cases), `restrictions.test.ts` still green (plus "some with :level stays undrawn")
- [x] T4 · Edge level: `applyLevels` sets `level = max(property level or 1, restrictionLevel)` for `value` edges — covers AC-3, AC-6 — check: U `has-value.test.ts` › AC-3 cases over `visibleGraph` levels 1–4
- [x] T5 · Edge cases: named restriction IRI in `classes.ts` / `individuals.ts`, duplicates, self-loop, malformed, inverse property, assertion + value on the same triple; determinism — covers AC-13 and the spec's edge cases — check: U `has-value.test.ts` edge-case and AC-13 tests
- [x] T6 · Details from the reader: sorted `valueRestrictions` per element in `details.ts`; candidates no longer in `undrawn`, non-candidates still there — covers AC-2, AC-5, AC-12 (data) — check: U `has-value.test.ts`, `details.test.ts` green
- [x] T7 · Details panel: "hasValue restrictions" section with level or hint; value-edge facts (Property, Value, Restricted element, Restriction level) — covers AC-9 (details), AC-12 — check: U `has-value-details.test.tsx`
- [x] T8 · draw.io: AC-11 test on the AC-1 fixture; update `drawio-paste-reference.md` kind list and style table — covers AC-9 (none), AC-11 — check: U `convert.test.ts` › AC-11
- [x] T9 · Layout: value edge routed by auto-layout; 200-element case with `{ hasValue: 20 }`; merge drops a removed value edge — covers AC-9 (routing), AC-14 (unit) — check: U `full-layout.test.ts`, `codec/merge.test.ts`
- [x] T10 · End-to-end: `test/e2e/has-value.spec.ts` (AC-7 screen + export, AC-9, AC-10, AC-15) and AC-14 in `perf.spec.ts` — covers AC-7, AC-9, AC-10, AC-14, AC-15 — check: E
- [x] T11 · Quality gate and docs: tick spec ACs, set statuses — covers all — check: `npm run lint`, `npm run typecheck`, `npm run lint:deps`, U, E, `tools/monorepo/system-map.sh`, `pre-commit run --all-files`

## Follow-ups from the review (2026-11-30)

- [x] T12 · Tests must not read `data/` (untracked, not a registered dataset): copy the ACME v3 file to `test/fixtures/acme-v3.owl.ttl` for AC-2 / AC-12, and replace the `platform-option-d.ttl` read in AC-5 by an inline snippet of the same nested shape; also take the value-edge property label from the element's `valueRestrictions` instead of parsing the edge label — check: U, `npm run lint`, `npm run typecheck`, `grep -rn "data/" test/unit` finds only comments
