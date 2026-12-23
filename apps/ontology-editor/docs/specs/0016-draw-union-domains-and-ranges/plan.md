# Plan 0016 · Draw union domains and ranges

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-07
- **ADRs:** none new (see "Architecture impact")

## Approach
The reader turns a union into ordinary `property` edges, one per pair of domain class and range class. Levels, frames, selection, details, source highlighting, rendering, export and Copy for draw.io already work on any `property` edge, so they do not change. The work is in three places.

1. **Reader: which classes a domain or range names.** A new module, `src/reader/class-values.ts`, returns the classes of all `rdfs:domain` (or `rdfs:range`) values of a property, or `undefined` when one of the values cannot be drawn or there is no value. `addPropertyEdges` draws the property when both sides return classes, and otherwise lists it as not drawn (FR-1, FR-2, FR-5, FR-6). A value is one of:
   - an IRI: that class, as today;
   - a blank node that is a **union**: its members. It has exactly one `owl:unionOf`, no other predicate in the `owl:` namespace, and no `rdf:type` other than `owl:Class` or `rdfs:Class`. Its list is complete (each cell has one `rdf:first` and one `rdf:rest`, it ends in `rdf:nil`, and it has no loop), is not empty and contains only IRIs. An `rdfs:comment` or another annotation on the union does not stop it, the same rule as for hasValue restrictions (plan 0004);
   - anything else: the whole property is not drawn.

   Classes are collected in a set, so a class that occurs twice gives one arrow.
2. **Details panel: the heading** of the not-drawn list becomes `Object properties not drawn (a property needs a domain and a range that are named classes or unions of named classes)` (FR-6).
3. **Placing new arrows without moving saved ones (FR-7).** Today this fails in one case. With straight lines (Variant B, the default guide), opening a layout recomputes every route that has no bend points, with an offset ("lane") that depends on the number of arrows between the same two boxes. A new arrow beside a saved one therefore shifts the saved one. In `placeNew`:
   - a saved route is kept as it is when both its boxes have their saved position and size and the route is still clean. Otherwise it goes through `fitRoute`, as today;
   - saved routes are settled first. A new arrow then starts at its usual lane and takes the first one whose line is not already used by another arrow, so it does not cover a saved one.

A throwaway prototype of parts 1 and 3 was run on 2026-12-07, outside the repo. With the committed ACME v4.0 layouts, levels 1 and 2 get one new arrow (to ProductTeam) and levels 3 and 4 get two (to ProductTeam and Engineer); no saved box or route changes. Of the 642 existing unit tests, one fails: the one that asserts the old rule for a union domain, which T2 replaces.

## Alternatives considered
- **A new edge kind `union`:** every consumer (styles, levels, frames, draw.io) would need a case for an edge that must look and behave like `property` (FR-3). Not chosen.
- **Use the existing `TripleIndex.list()` for the members:** it skips broken cells and stops quietly at a broken end, which suits the details text. Here it would draw part of a broken union, against FR-5. Not chosen; the strict walk lives in `class-values.ts`.
- **Accept only `rdf:type` and `owl:unionOf` on the union:** a comment on the union would silently remove the arrows. Not chosen.
- **Leave `placeNew` alone:** AC-7 as written and the ACME layouts would pass, but FR-7 would not hold when a union arrow runs beside a saved arrow. Not chosen.
- **Give new arrows the lanes after the saved ones, and still recompute saved routes:** lanes are not stored in the layout file; they come from key order. The saved arrows would shift the next time the file is opened. Not chosen.
- **Make `fitRoute` keep every clean straight route:** moving or resizing a box would then leave lines that no longer point at the box centres (spec 0007 FR-6). Not chosen; only opening and reloading a layout changes.

## Components and files
All paths are under `apps/ontology-diagram-editor/`.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/reader/class-values.ts` | new | The named classes of a property's domain or range values, unions included, or `undefined` |
| `src/reader/properties.ts` | changed | Uses `classValues` for both sides; header comment states the new rule |
| `src/reader/vocab.ts` | changed | `V.unionOf` |
| `src/reader/build.ts` | changed | `namedObjects` is removed; only `properties.ts` used it |
| `src/model/graph.ts` | changed | Comment of `undrawnProperties` only |
| `src/ui/shell/DetailsPanel.tsx` | changed | The heading |
| `src/autolayout/place-new.ts` | changed | Keeps saved routes at unchanged boxes; finds a free lane for new arrows |
| `src/codec/merge.ts` | changed | Passes the saved boxes to `placeNew` |
| `test/fixtures/union.owl.ttl` | new | `:createdBy`, `PlatformResource`, `ProductTeam` (all level 1) and `Engineer` (level 3) as in ACME v4.0, plus one property that is not drawn. Tests do not read `data/` (rule of plan 0001) |
| `test/unit/reader/unions.test.ts` | new | AC-1, AC-2, AC-4, AC-5, AC-6 (list) and the edge cases |
| `test/unit/reader/no-unions.test.ts` and its snapshot | new | AC-9 |
| `test/unit/reader/properties.test.ts` | changed | The test for a blank-node domain uses an `owl:intersectionOf` |
| `test/unit/model/frames.test.ts` | changed | AC-8 |
| `test/unit/codec/merge.test.ts` | changed | AC-7 and the parallel case |
| `test/unit/shell/union-details.test.tsx` | new | AC-3, AC-6 (heading) |

## Data and interfaces
```ts
// reader/class-values.ts
/**
 * The named classes in the values of `predicate` (rdfs:domain or rdfs:range) on `property`: named
 * values and members of unions, each once. undefined: no value, or one that is neither.
 */
export function classValues(build: Build, property: string, predicate: string): string[] | undefined;

// autolayout/place-new.ts
export interface PlaceOptions {
  guide: DesignGuide;
  measure: TextMeasurer;
  /** Boxes as saved, before resizing to the guide. Default: the kept boxes. */
  savedNodes?: Layout["nodes"];
}
```
Edge keys keep their form, `property <domain IRI> <property IRI> <range IRI>`, so the layout file format and its version do not change. The arrow's `definedBy` is the property, which gives the details and the source highlight of FR-3.

## Architecture impact
- **System level:** none. No app, library, dataset, contract, dependency edge or base environment variable changes.
- **App level:** `components.json` is unchanged. Every change is inside an existing component (ontology-reader, auto-layout, document-codec, app-shell), and their responsibilities stay true.
- **Components added/changed:** none added.
- **New dependencies between components:** none. auto-layout already depends on layout-editing, which exports `isCleanRoute`.
- **ADRs:** none. [ADR-1011](../../architecture/adr/1011-line-shape-in-the-route-invariant.md) says that `fitRoute` is for boxes that move or change size and that a clean route is kept; part 3 makes opening a layout follow that. The other choices are local to one module.
- **App environment variables:** none.
- **New languages:** none.

## Verification map
`U` = `npm test -w apps/ontology-diagram-editor`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | U · `unions.test.ts` › "AC-1: union range, with and without a owl:Class" |
| AC-2 | U · `unions.test.ts` › "AC-2: union domain; unions on both sides give one arrow per pair" |
| AC-3 | U · `union-details.test.tsx` › "AC-3: each arrow has the normal kind and label; selecting it shows the property and highlights its source" |
| AC-4 | U · `unions.test.ts` › "AC-4: created by at levels 1 to 4" (`union.owl.ttl`, `visibleGraph`) |
| AC-5 | U · `unions.test.ts` › "AC-5: unnamed member, intersection, missing domain → not drawn, listed" |
| AC-6 | U · `unions.test.ts` › "AC-6: a property drawn through a union is not listed"; `union-details.test.tsx` › "AC-6: heading of the not-drawn list" |
| AC-7 | U · `merge.test.ts` › "spec 0016 AC-7: union arrows are added, everything saved is unchanged" and "spec 0016 FR-7: a new arrow beside saved ones moves none of them, also after save and reopen", each with the straight and the orthogonal guide |
| AC-8 | U · `frames.test.ts` › "spec 0016 AC-8: container-and-domain with a union range" |
| AC-9 | U · `no-unions.test.ts` › "AC-9: nodes, edges and not-drawn list of acme-v2, v3 and v5 match the snapshot", with the snapshot taken before the reader changes (T1) |

Edge cases of the spec, all in `unions.test.ts`: a duplicate class, a named value together with a union, a class on both sides, an undeclared member, a nested union, an empty list, a broken or looping list, a union combined with another constructor, and a union with a comment.

## Risks and mitigations
- The AC-9 snapshot is taken after the reader change and proves nothing → T1 creates it first, on unchanged code; later tasks must not update it.
- A layout saved with an orthogonal guide and opened with a straight one keeps lines without bends where they were, if the boxes did not change, instead of centring them → accepted: ADR-1011 already accepts this for routes with bends. Auto-layout or moving a box centres them.
- With `drawAs "container-and-domain"` on a property with a union, the domain class becomes a frame, and its saved plain box is replaced (spec 0006 FR-12) → existing rule; ACME has no such case.
- Large unions on both sides give many arrows → wanted by FR-2; the level rule limits what is shown.

## Out of scope for this plan
- The non-goals of the spec, in particular the ACME ontology and its committed layouts. The user places the new arrows and saves (idea Q6).
- Saved arrows may still shift when the user moves or resizes one of their boxes, as today.
