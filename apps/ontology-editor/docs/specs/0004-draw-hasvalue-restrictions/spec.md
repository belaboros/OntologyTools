# Spec 0004 · Draw hasValue restrictions on the diagram

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0004-draw-hasvalue-restrictions](../../../../../docs/ideas/0004-draw-hasvalue-restrictions.md)
- **Last updated:** 2026-11-30
- **Builds on:** [spec 0001](../0001-ontology-drawing-app/spec.md), [spec 0002](../0002-diagram-editor-visibility-levels-and-layout/spec.md) (both implemented) and [spec 0003](../0003-copy-paste-diagram-into-drawio/spec.md). Where this spec changes one of their requirements, it says so.

## Problem
An ontology author states facts like "every PlatformResource is created in the LAB environment" as an `owl:hasValue` restriction:

```turtle
:PlatformResource rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :createdIn ; owl:hasValue :LAB ] .
```

The diagram editor does not draw such restrictions (spec 0001 FR-6); they appear only in the class's details panel, so the picture cannot show the relation. Drawing every hasValue restriction is not wanted either: an ontology can have many of them, and most would clutter the picture. The author wants to pick, in the ontology itself, the few that the diagram shows.

## Goals
- Show a chosen hasValue restriction between a class (or individual) and a named individual as an edge, e.g. `PlatformResource —created in value→ LAB`.
- Keep hasValue restrictions hidden unless the author marks them in the `.ttl` file.
- Let the author choose per restriction, and per audience (visibility level, spec 0002), which ones are drawn.

## Non-goals
- A control in the editor to show or hide a hasValue edge (Q3). The choice is made only by editing the `.ttl`; the editor stays read-only on it.
- Storing the show/hide choice in the layout files (Q4). The layout file format does not change.
- Drawing hasValue restrictions whose value is a literal (string, number, date …) (Q5): they are not relations and stay in the details panel only.
- Drawing nested hasValue restrictions (a hasValue restriction used as the filler of another restriction, e.g. `owl:allValuesFrom [ owl:onProperty :p ; owl:hasValue :x ]`), hasValue inside unions, intersections or equivalent-class expressions.
- Giving `level` on other restrictions (`some`, `only`, cardinality) a new meaning. They behave as before.
- Changing the `.ttl` file of the ACME dataset; the author adds the marker by hand.

## Users and scenarios
1. As an ontology author, I want to add `:level 1` to the restriction `[ owl:onProperty :createdIn ; owl:hasValue :LAB ]` on `:PlatformResource`, so that the level-1 picture shows an arrow `created in value` from PlatformResource to LAB.
2. As an ontology author, I want hasValue restrictions I did not mark to stay off the diagram, so that the picture is not cluttered.
3. As an ontology author, I want to mark a restriction with `:level 3`, so that it shows only in the detailed and technical pictures, not in the core one.
4. As a draw.io user receiving a pasted diagram, I want a drawn hasValue edge to come along like any other edge.

## Functional requirements

### Which restrictions qualify
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | A **hasValue edge candidate** is an `owl:Restriction` with exactly one `owl:onProperty` that is a named object property and exactly one `owl:hasValue` that is a named IRI (not a literal, not a blank node), used directly as (a) an `rdfs:subClassOf` object of a named class, or (b) an `rdf:type` object of an individual (spec 0001 FR-7). Its edge goes from that class or individual to the value's node (Q5, Q9). | must |
| FR-2 | A candidate is **marked** when the restriction node itself has a level value, read by the rules of spec 0002 FR-1 (local name `level` in any namespace, clamped to 1–4, lowest of several values wins, a non-integer value counts as 4). A candidate with no level value is **unmarked** (Q6). | must |
| FR-3 | An unmarked candidate is never drawn, at any level. It stays in the details panel as an undrawn restriction (spec 0001 FR-21). This is the default for every hasValue restriction in an existing ontology (Q6). | must |

### How a marked candidate is drawn
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-4 | A marked candidate is drawn as an edge from the restricted class or individual to the value's node, labelled with the property label (spec 0001 label rules) followed by `value`, e.g. `created in value` (Q7). This changes spec 0001 FR-6, which listed `hasValue` among the restrictions that are never drawn. | must |
| FR-5 | A hasValue edge has the same look (line, dash, arrow head, label colour) as the `some` and `only` restriction edges, on screen, in the SVG export and in Copy for draw.io (Q8). | must |
| FR-6 | A hasValue edge is visible at the selected level when the rule of spec 0002 FR-4 allows it (both end nodes visible; the property's level, if any, ≤ the selected level) **and** the restriction's own level (FR-2) ≤ the selected level. | must |
| FR-7 | When the value IRI has no node of its own (not declared as an individual or class in the file), it is drawn as an external node, as for other edges to undeclared IRIs (spec 0001). | must |
| FR-8 | A hasValue edge is a normal edge in every other way: it is laid out by auto-layout, can be selected (its details panel shows the property, the value, the restricted element and the restriction's level), can have its segments and label moved, and its route and label position are saved in the level's layout file and restored (spec 0001 FR-15 – FR-18, spec 0002 FR-7 – FR-12). | must |
| FR-9 | Copy for draw.io (spec 0003) copies a visible hasValue edge as a connector like the others, with data `kind` = `value`, `iri` = the property IRI, `level` = the lowest level at which it is drawn (FR-6), `source-iri` and `target-iri`. This adds the kind `value` to spec 0003 FR-13. | must |

### Details panel
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-10 | The details panel of a class or individual lists each of its hasValue restrictions with the property and the value. For an unmarked candidate it says that adding a `level` to the restriction draws it; a marked one shows its level. Literal and other non-candidate hasValue restrictions are listed as today. | should |

## Apps and shared data affected
- **App:** `ontology-diagram-editor` only (Q2).
- **Datasets:** none. The app reads `.ttl` files as before; nothing new is written. The ACME ontology files in `data/ontology-acme-analytical-platform/` are not changed by this spec.
- **Libraries, base env variables, server:** none. The change is in reading the ontology into the graph, the edge kinds, rendering, the details panel and the draw.io conversion, all in the browser.
- **Layout file format:** unchanged (Q4). hasValue edges are keyed like other edges (subject, predicate, object); `/plan` checks that this key cannot collide with another edge kind and decides whether an app ADR is needed.
- **Earlier specs changed:** spec 0001 FR-6 and AC-6 (hasValue can now be drawn), spec 0003 FR-13 (new kind `value`). `/plan` adds a pointer to this spec next to those requirements.

## Non-functional requirements
- **Speed:** the 200-element fixture of spec 0001 AC-10, with 20 marked hasValue restrictions added, opens and auto-lays out within the same 3 s.
- **Privacy, platform:** unchanged from spec 0001 (local only, macOS, current Chrome and Safari).
- **Determinism:** the same `.ttl` gives the same set of hasValue edges at each level, independent of triple order.

## Acceptance criteria
Fixture names are examples; the plan names the real fixtures and tests.
- [x] AC-1 (FR-1, FR-2, FR-4, FR-6): Given a fixture where `:PlatformResource rdfs:subClassOf [ owl:onProperty :createdIn ; owl:hasValue :LAB ; :level 1 ]`, `:createdIn` is labelled `created in` with level 1, and `:PlatformResource` and `:LAB` have level 1, when it is shown at level 1, then there is exactly one edge from `:PlatformResource` to `:LAB` labelled `created in value`.
- [x] AC-2 (FR-3): Given `acme-analytical-platform-v3.owl.ttl` unchanged (its `:createdIn` hasValue restriction has no level), then at every level there is no edge from `:PlatformResource` to `:LAB` labelled `created in value`, and the restriction appears in the details panel of `:PlatformResource`.
- [x] AC-3 (FR-2, FR-6): Given the fixture of AC-1 with the restriction's level changed to 3, then the edge is absent at levels 1 and 2 and present at levels 3 and 4; given the restriction level 1 but `:createdIn` level 2, then the edge is absent at level 1 and present at level 2; given `:LAB` level 3, then the edge is absent at levels 1 and 2.
- [x] AC-4 (FR-2): Given a restriction with two level values 3 and 1, then the edge is present at level 1; given a level value `"high"`, then the edge is present only at level 4; given a level value 0, then it counts as 1.
- [x] AC-5 (FR-1, Q5): Given marked restrictions `[ owl:onProperty :p ; owl:hasValue "LAB" ; :level 1 ]` (literal), `[ owl:onProperty :dp ; owl:hasValue :x ; :level 1 ]` where `:dp` is an `owl:DatatypeProperty`, and a marked hasValue nested inside `owl:allValuesFrom` (as in `data/ontology-example/platform-option-d.ttl`), then none of them is drawn and each is listed in the details panel.
- [x] AC-6 (FR-1, Q9): Given an individual `:i a [ owl:onProperty :p ; owl:hasValue :x ; :level 1 ]` with `:i`, `:x` and `:p` at level 1, then there is an edge from `:i` to `:x` labelled `<p label> value` at level 1; without the `:level`, there is none.
- [x] AC-7 (FR-5): Given a fixture with one `some`, one `only` and one marked hasValue edge, then the three rendered edges have the same stroke, dash pattern, arrow head and label colour in the SVG of the diagram and in the SVG export; in Copy for draw.io content the three connectors have the same style except for their data.
- [x] AC-8 (FR-7): Given a marked restriction whose value `:Undeclared` is not defined in the file, then an external node for `:Undeclared` is drawn with the edge to it.
- [x] AC-9 (FR-8): Given the fixture of AC-1 at level 1, when the hasValue edge's label is moved and the layout saved and the file reopened, then the label is at the moved position; when auto-layout runs, then the edge has an orthogonal route and does not overlap nodes; when the edge is clicked, then the details panel shows `created in`, `:LAB`, `:PlatformResource` and level 1.
- [x] AC-10 (FR-8): Given a saved layout of a level without the hasValue edge, when `:level 1` is added to the restriction in the `.ttl` while the file is open, then the diagram reloads, the new edge is drawn and routed without moving any node, and the user is told one element is new (spec 0001 FR-18, FR-19).
- [x] AC-11 (FR-9): Given the fixture of AC-1 at level 1 with nothing selected, when Copy for draw.io is pressed, then the clipboard content has a connector from the `:PlatformResource` vertex to the `:LAB` vertex with label `created in value` and data `kind` = `value`, `iri` = the full IRI of `:createdIn`, `level` = `1`, `source-iri` and `target-iri` set.
- [x] AC-12 (FR-10): Given the v3 file, when `:PlatformResource` is selected, then its details panel lists the `created in` / `LAB` restriction with a note that adding a `level` draws it; given the AC-1 fixture, then the same entry shows level 1.
- [x] AC-13 (NFR determinism): Given the AC-1 fixture and a copy with its triples in a different order, then both give the same edges with the same identifiers at every level.
- [x] AC-14 (NFR speed): Given the 200-element fixture with 20 marked hasValue restrictions and no layout file, when it is opened, then within 3 s every node is placed and every edge, including the hasValue edges, is routed.
- [x] AC-15 (non-goal, read-only): Given any of the fixtures above, after opening, laying out and saving, the `.ttl` file is byte-for-byte unchanged and the layout file has the same format version as before this spec.

## Edge cases and failure modes
- **Restriction with several `owl:onProperty` or `owl:hasValue` values** (malformed): not a candidate; listed in the details panel.
- **Value is a class IRI** (punning) or another drawn node: the edge goes to that node; the rule only asks for a named IRI.
- **Same restriction content written twice** (two blank nodes with the same property and value on the same class): one edge; the lowest level of the two counts.
- **An object-property assertion and a marked hasValue with the same subject, property and value** (e.g. `:PlatformResource :createdIn :LAB` with punning): two edges of different kinds; `/plan` makes sure their layout keys do not collide.
- **Value equal to the restricted element** (`:a rdfs:subClassOf [ owl:onProperty :p ; owl:hasValue :a ]`): drawn as a self-loop, like other self-edges.
- **Inverse property** (`owl:onProperty [ owl:inverseOf :p ]`): not a named property, so not a candidate (FR-1).
- **Restriction is a named IRI** instead of a blank node: same rules apply; its `level` is read from that IRI.
- **Marked restriction removed or its level removed** while the file is open: the edge disappears on reload; its layout entry is dropped on the next save (spec 0001 FR-18).

## Open questions
_None. All questions were asked and answered in the idea's Q&A log (Q2–Q9). Defaults chosen without a question and listed for approval: the level marker uses the exact rules of spec 0002 FR-1 for its value, but "no value" means "not drawn" rather than level 4 (FR-2, FR-3); the restriction level combines with the edge rule of spec 0002 FR-4 (FR-6); only named object properties qualify, datatype properties and inverse properties do not (FR-1); undeclared values become external nodes (FR-7); draw.io kind name `value` (FR-9); details panel hint for unmarked candidates (FR-10, should); NFR speed; edge cases above._
