# Plan 0004 · Draw hasValue restrictions on the diagram

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-11-30
- **ADRs:** none new (see "Architecture impact")

## Approach
A marked hasValue restriction becomes one more **edge kind, `value`**, made by the reader. Every later stage (visibility filter, auto-layout, layout merge and save, rendering, SVG export, selection, Copy for draw.io) already works on any `DiagramEdge` whatever its kind, so they need no new logic. The work is in four places:

1. **Reader** (`ontology-reader`), new module `src/reader/has-value.ts`:
   - `hasValueCandidate(build, restriction)`: the restriction has exactly one `owl:onProperty`, an IRI declared `owl:ObjectProperty` in the file (`build.objectProperties`), exactly one `owl:hasValue`, an IRI, and no other `owl:` predicate besides `rdf:type owl:Restriction` (FR-1). Other predicates (a `level`, an `rdfs:comment`) do not stop it.
   - `restrictionLevel(build, restriction)`: every object of a predicate whose local name is `level` (spec 0002 FR-1, same `localName`); integer values (same `integerValue` as `levels.ts`, now exported) are clamped to 1–4, the lowest wins; when values exist but none is an integer, the level is 4; no value at all → `undefined`, i.e. **unmarked** (FR-2, FR-3).
   - Hook points: `handleClassExpression` (restrictions.ts), used by both `rdfs:subClassOf` of a class and `rdf:type` of an individual, tries the hasValue path before noting the expression as undrawn. A **named** restriction IRI (edge case) is caught in `classes.ts` and `individuals.ts`: a `subClassOf` / `rdf:type` object typed `owl:Restriction` that is a candidate takes the hasValue path instead of becoming a `subclass` / `type` edge.
   - A marked candidate adds the edge `value <subject> <property> <value>` with label `<property label> value`, `definedBy` = subject, `restrictionLevel` = its level (FR-4). Two restrictions with the same subject, property and value give one edge with the lower level (edge case). The value's node is created by the existing `addExternalNodes` when the file does not declare it (FR-7).
   - Every candidate, marked or not, is recorded for the details panel as a structured `ValueRestriction` (FR-10) instead of Turtle text in `undrawn`. Non-candidates (literal value, datatype or inverse property, several values, nested inside another expression) stay in `undrawn` exactly as today (AC-5).
2. **Edge level** (`levels.ts`, `applyLevels`): for a `value` edge, `level = max(property level or 1, restrictionLevel)`. `visibleGraph` already hides an edge whose `level` exceeds the shown level and whose ends are hidden, so FR-6 holds with **no change to the one visibility filter** (app rule), and the draw.io `level` data (max of ends and `level`) is right for FR-9 without change.
3. **Look** (FR-5): the edge gets class `edge-value` and the open arrow, like `edge-some` / `edge-only`, neither of which has its own CSS rule, so screen and SVG export look the same with no style change. The draw.io style table gets `value: ""` (common connector style only, like `some` / `only`); `satisfies Record<EdgeKind, string>` makes the compiler demand it.
4. **Details panel** (`app-shell`): a new section **"hasValue restrictions"** lists the element's `valueRestrictions`: `<property label> value <value label>` and either `Level N (name)` (marked) or `Not drawn. Add a level value to this restriction (e.g. :level 1) to draw it.` (unmarked) (FR-10, AC-12). When a `value` edge is selected, the panel shows, above the restricted element's details, a short list: Property, Value, Restricted element, Restriction level (FR-8, AC-9).

**Layout file**: hasValue edges are keyed like every edge, `<kind> <subject> <predicate> <object>` (ADR-1003/ADR-1004). The kind is the first part of the key, so `value S P O` can never collide with `assertion S P O` or `property S P O` (edge case "assertion and hasValue with the same triple"). The key grammar, the file structure and `LAYOUT_VERSION` (1) do not change; a new kind value is a new key, not a new format (AC-15).

**Determinism**: the edge key and level use only IRIs and literal values, never blank-node ids, and the min-merge is order-independent; edges are already sorted by key, and `valueRestrictions` are sorted by (property, value) (AC-13).

## Alternatives considered
- **Check the restriction level in `visibleGraph`** (a second condition beside `edge.level`): two places would have to know it (also the draw.io `edgeLevel`), and the app rule says the filter is one function over one level field. Folding it into `edge.level` keeps both unchanged. Rejected.
- **Collect restriction levels in `collectLevels`** (the element-level map): that map is keyed by IRI and means "absent = 4"; restrictions are mostly blank nodes and "absent = not drawn". Mixing the two meanings in one map invites mistakes. Rejected; a separate `restrictionLevel` reuses the literal parsing only.
- **Keep candidates as Turtle text in `undrawn` and add the hint there**: the panel would have to parse Turtle back to tell candidates from others, and could not show the level. Rejected for a structured field.
- **Strict predicate rule** (like some/only: any predicate other than `rdf:type`, `owl:onProperty`, the filler is refused): the marker itself (`:level`) is such a predicate, and an `rdfs:comment` on the restriction would silently stop the edge. Rejected for "no other `owl:` predicate". `some`/`only` keep their strict rule (spec non-goal: `level` on them means nothing new; they stay undrawn when they carry it, as today).
- **Own draw.io style / CSS class rule for `value`**: rejected by the spec (Q8).

## Components and files
All paths under `apps/ontology-diagram-editor/`. No new component; every change sits in the component that owns that data.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/model/graph.ts` | changed | `EdgeKind` and `EDGE_KINDS` gain `value`; `DiagramEdge.restrictionLevel?`; `ValueRestriction`; `ElementDetails.valueRestrictions`; `level` doc comment |
| `src/reader/has-value.ts` | new | Candidate test, restriction level, `value` edge (min-merge) and the `ValueRestriction` record |
| `src/reader/restrictions.ts` | changed | `handleClassExpression` tries `has-value` before noting undrawn |
| `src/reader/classes.ts`, `src/reader/individuals.ts` | changed | A named restriction that is a candidate takes the hasValue path |
| `src/reader/levels.ts` | changed | Export `integerValue`, `localName` (already); `applyLevels` sets `level = max(property level, restrictionLevel)` for `value` edges |
| `src/reader/build.ts` | changed | `Build.valueRestrictions: Map<string, ValueRestriction[]>` |
| `src/reader/details.ts` | changed | Copy sorted `valueRestrictions` into each element's details |
| `src/reader/vocab.ts` | changed | `V.hasValue`, `OWL` namespace export |
| `src/drawio/styles.ts` | changed | `value: ""` in the edge style table |
| `src/ui/shell/DetailsPanel.tsx` | changed | "hasValue restrictions" section; value-edge facts when such an edge is selected |
| `test/fixtures/has-value.owl.ttl` | new | AC-1 base (PlatformResource / createdIn / LAB, all level 1), an individual case (AC-6), an undeclared value (AC-8), non-candidates (AC-5: literal, datatype property, nested in `allValuesFrom`, two values), a duplicate restriction with levels 3 and 1, a self-loop, a named restriction, an assertion and a marked hasValue with the same triple, one `some` and one `only` edge (AC-7) |
| `test/fixtures/acme-v3.owl.ttl` | new | Unchanged copy of the ACME v3 data file for AC-2 and AC-12 (review follow-up T12) |
| `test/fixtures/has-value-reordered.owl.ttl` | new | The same triples as `has-value.owl.ttl` in another order, restrictions as `_:b` labels (AC-13) |
| `test/fixtures/generate-large.ts` | changed | Option `largeOntology({ hasValue: 20 })` adds 20 marked hasValue restrictions; default output unchanged |
| `test/unit/reader/has-value.test.ts` | new | AC-1 – AC-6, AC-8, AC-13 and the edge cases |
| `test/unit/drawio/convert.test.ts`, `test/unit/drawio/styles.test.ts` | changed | AC-7 (draw.io part), AC-11 |
| `test/unit/shell/has-value-details.test.tsx` | new | AC-9 (details part), AC-12 |
| `test/unit/autolayout/full-layout.test.ts` | changed | AC-9 (routing part) |
| `test/e2e/has-value.spec.ts` | new | AC-7 (screen and export), AC-9, AC-10, AC-15 |
| `test/e2e/perf.spec.ts` | changed | AC-14 |
| `docs/specs/0003-copy-paste-diagram-into-drawio/drawio-paste-reference.md` | changed | Kind list and style table gain `value` |

## Data and interfaces
```ts
// model/graph.ts
export type EdgeKind = "subclass" | "property" | "some" | "only" | "type" | "assertion" | "value";

export interface DiagramEdge {
  // … as today …
  /**
   * Lowest level at which the edge may be drawn apart from its ends (spec 0002 FR-4):
   * the defining property's level for property/some/only/assertion edges;
   * for value edges max(property level or 1, restrictionLevel) (spec 0004 FR-6).
   */
  level?: Level;
  /** value edges only: the restriction's own level (spec 0004 FR-2). */
  restrictionLevel?: Level;
}

/** A hasValue restriction with a named object property and a named value (spec 0004 FR-1). */
export interface ValueRestriction {
  property: string;
  propertyLabel: string;
  value: string;
  valueLabel: string;
  /** Absent: unmarked, not drawn (FR-3). */
  level?: Level;
}

export interface ElementDetails {
  // … as today …
  valueRestrictions: ValueRestriction[];
}

// reader/has-value.ts
export function hasValueCandidate(build: Build, restriction: Term): { property: string; value: string } | undefined;
export function restrictionLevel(build: Build, restriction: Term): Level | undefined;
/** Records the candidate and, when marked, adds or min-merges its value edge. Returns false for a non-candidate. */
export function handleHasValue(build: Build, subject: string, restriction: Term): boolean;
```
- Edge key: `value <subject IRI> <property IRI> <value IRI>`; label `<property label> value`.
- draw.io data of a value connector: `kind="value"`, `iri` = property IRI, `level` = max(source level, target level, `edge.level`), `source-iri`, `target-iri` (unchanged code).
- Details texts: section heading `hasValue restrictions`; entry `<propertyLabel> value <valueLabel>`; marked suffix `Level N (name)`; unmarked suffix `Not drawn. Add a level value to this restriction (e.g. :level 1) to draw it.`; value-edge facts: `Property`, `Value`, `Restricted element`, `Restriction level`.
- Level literal rule for restrictions: a language-tagged value like `"3"@en`, an IRI or any other non-integer counts as 4 (spec FR-2 "a non-integer value counts as 4"); for elements spec 0002 still ignores language-tagged values (unchanged).

## Architecture impact
- **System level:** none. No app, library or dataset added; no `reads`/`writes`/`mayDependOn` edges; no contract change; no base env variable. `tools/monorepo/system-map.sh` stays green.
- **App level:** `components.json` and `architecture.md` unchanged. No component added; responsibilities stay true as written (ontology-reader "reads Turtle text into the drawable graph with each element's level, its element details …"; drawio-export, app-shell unchanged in scope). No new dependency between components.
- **ADRs:** none. The layout key grammar of ADR-1003/ADR-1004 already has an open `<kind>` part; a new kind value is not a format change, so no version bump and no ADR (app rule on `document-codec`). The marker and filter design is a spec decision (Q6) recorded in the spec.
- **App environment variables:** none.
- **New languages:** none.
- **Earlier specs:** pointers to this spec added next to spec 0001 FR-6 / AC-6 and spec 0003 FR-13 (done with this plan).

## Verification map
`U` = `npm test -w apps/ontology-diagram-editor`, `E` = `npm run e2e -w apps/ontology-diagram-editor`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1  | U · `has-value.test.ts` › "AC-1: marked restriction → one `created in value` edge PlatformResource → LAB at level 1" |
| AC-2  | U · `has-value.test.ts` › "AC-2: v3 unchanged → no value edge at any level, restriction in valueRestrictions without level" (reads `test/fixtures/acme-v3.owl.ttl`, an unchanged copy of `data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl`, so tests do not depend on `data/` (rule of plan 0001); review follow-up T12) |
| AC-3  | U · `has-value.test.ts` › "AC-3: restriction level 3; property level 2; value node level 3" (Turtle variants built in the test, `visibleGraph` at levels 1–4) |
| AC-4  | U · `has-value.test.ts` › "AC-4: levels {3,1} → 1, 'high' → 4, 0 → 1" |
| AC-5  | U · `has-value.test.ts` › "AC-5: literal, datatype property, nested in allValuesFrom → no edge, listed in undrawn" |
| AC-6  | U · `has-value.test.ts` › "AC-6: individual rdf:type restriction → edge; without level none" |
| AC-7  | U · `styles.test.ts` › "AC-7: value, some, only connectors have the same style"; E · `has-value.spec.ts` › "AC-7: some, only and value edges have equal stroke, dash, marker and label colour on screen and in the exported SVG" (computed styles, Chromium) |
| AC-8  | U · `has-value.test.ts` › "AC-8: undeclared value → external node and edge" |
| AC-9  | E · `has-value.spec.ts` › "AC-9: move label, save, reopen → label kept; click edge → details"; U · `full-layout.test.ts` › "AC-9: value edge gets a valid orthogonal route, no overlaps"; U · `has-value-details.test.tsx` › "AC-9: selected value edge shows property, value, restricted element, level" |
| AC-10 | E · `has-value.spec.ts` › "AC-10: adding :level 1 on disk draws and routes the edge, nodes unmoved, '1 new'" |
| AC-11 | U · `convert.test.ts` › "AC-11: value connector PlatformResource → LAB with kind=value, iri, level=1, source-iri, target-iri" |
| AC-12 | U · `has-value-details.test.tsx` › "AC-12: v3 shows the hint; AC-1 fixture shows Level 1" |
| AC-13 | U · `has-value.test.ts` › "AC-13: reordered fixture gives the same edges, keys and levels at every level" |
| AC-14 | E · `perf.spec.ts` › "AC-14: 200-element fixture + 20 marked hasValue opens and lays out within 3 s"; U · `full-layout.test.ts` 200-element case also run with `{ hasValue: 20 }` |
| AC-15 | E · `has-value.spec.ts` › "AC-15: .ttl sha256 unchanged; layout file format and version 1" |
| Edge cases | U · `has-value.test.ts` › "duplicate restriction → one edge, lower level", "self-loop", "named restriction IRI", "two onProperty/hasValue → undrawn", "inverse property → undrawn", "assertion and value with the same triple → two keys"; U · `codec/merge.test.ts` › "removed value edge is dropped on save" (existing merge behaviour, one added case) |
| Regression | U and E full suites, `npm run lint`, `npm run typecheck`, `npm run lint:deps`, `pre-commit run --all-files` |

## Risks and mitigations
- **The marker on an existing some/only restriction** (an author adds `:level` to it expecting the same effect): spec non-goal; it stays undrawn as today. The details panel lists it as Turtle, so the author can see it. → covered by an unchanged-behaviour test in `restrictions.test.ts`.
- **Named restriction IRI changes an existing `subclass` edge into a `value` edge**: only when it is a candidate, which was never drawn usefully before (an edge to an external "restriction" node). → edge-case test; the ACME files have no named restrictions.
- **Edge-kind lists elsewhere** (e.g. a `switch` on `EdgeKind` without a default): `satisfies Record<EdgeKind, …>` and `npm run typecheck` catch them; a grep for `"assertion"` lists the places to check.
- **Performance** of the extra restriction scan: one pass over class expressions that are already visited. → AC-14.

## Out of scope for this plan
- Everything in the spec's non-goals: an editor control, layout-stored choice, literal values, nested hasValue, `level` on other restrictions, changing the ACME `.ttl` files.
