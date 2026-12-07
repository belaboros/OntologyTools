# Spec 0016 · Draw union domains and ranges

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0016-draw-union-domains-and-ranges](../../../../../docs/ideas/0016-draw-union-domains-and-ranges.md)
- **Last updated:** 2026-12-07

> **Replaced in part (2026-12-07):** [spec 0019](../0019-frames-in-the-layout-files/spec.md) replaces FR-8 (`drawAs` with unions). `drawAs` has no effect any more.

## Problem
In the ACME ontology, `:createdBy` says that a PlatformResource is created by a ProductTeam or an Engineer. Its range is therefore a union: `[ owl:unionOf ( :ProductTeam :Engineer ) ]`. The editor draws an object property only when its domain and range are named classes (spec [0001](../0001-ontology-drawing-app/spec.md) FR-5), so it draws no arrow for `:createdBy` at any level. On levels 1 and 2 the ProductTeam rectangle has no arrow at all, and the reader cannot see that ProductTeams create DataProducts and other PlatformResources.

A union of named classes is a normal way to write a domain or range in OWL. The editor needs to be able to draw it.

## Goals
- An object property whose domain or range is a union of named classes is visible in the diagram, with an arrow for each member of the union.
- In the ACME v4.0 diagram, the reader sees at every level that a ProductTeam creates PlatformResources.

## Non-goals
- Changing the ACME ontology, its UATs or its committed layout files. The user places the new arrows and saves the layouts after the fix (idea Q6).
- Marking union arrows as alternatives, with a label, a style or a junction symbol (idea Q4).
- Drawing unions inside restrictions, such as `some (A or B)`. Plain arrows would read as "some A and some B" (idea Q7).
- Drawing cardinality restrictions, such as "owned by exactly 1 ProductTeam".
- Drawing arrows for an inverse property that has no domain or range of its own, such as `:creates`.
- Drawing covering axioms, such as `:Team rdfs:subClassOf [ owl:unionOf ( … ) ]`. They stay in the details of the class.

## Users and scenarios
1. As a reader of the level 1 diagram, I want an arrow between PlatformResource and ProductTeam, so that I understand who creates the resources.
2. As a reader of the level 3 diagram, I want to see that a PlatformResource can be created by a ProductTeam and by an Engineer.
3. As an ontology author, I want to widen a domain or range to a union without losing the property from the diagram.

## Functional requirements
In this table, a **union** is an unnamed class expression written with `owl:unionOf` and a list of classes, with or without `a owl:Class`. The **domain classes** of a property are the named classes in its `rdfs:domain` values plus the members of the unions there; the **range classes** are the same for `rdfs:range`.

| ID   | Requirement | Priority (must/should/could) |
|------|-------------|------------------------------|
| FR-1 | **Union range.** An object property whose range is a union of named classes is drawn as one arrow from each domain class to each member of the union. | must |
| FR-2 | **Union domain.** An object property whose domain is a union of named classes is drawn as one arrow from each member of the union to each range class. With a union on both sides, there is one arrow for every pair. | must |
| FR-3 | **Plain arrows.** An arrow drawn from a union has the same label, style and behaviour as any other property arrow: selecting, details, source highlighting, moving, saving, export and copy. | must |
| FR-4 | **Levels.** The level rule of spec [0002](../0002-diagram-editor-visibility-levels-and-layout/spec.md) FR-4 applies to each arrow on its own. An arrow to a visible member is shown even when another member of the same union is hidden. | must |
| FR-5 | **All or nothing.** When a domain or range value is neither a named class nor a union of only named classes, the property is not drawn at all and is listed in the ontology's details, as today. This includes a union with an unnamed member. | must |
| FR-6 | **Not-drawn list.** A property drawn through a union is no longer in the list of object properties that are not drawn. The heading of that list, now "no named domain and range", describes the new rule correctly. | must |
| FR-7 | **Existing layouts.** Opening an ontology with a layout saved before this change adds the new arrows and leaves all saved positions, routes and labels as they were (spec 0001 FR-18). | must |
| FR-8 | **Frames.** When the property has `drawAs "container-and-domain"`, each arrow drawn from a union is a frame link, under the rules of spec [0006](../0006-draw-containers-from-annotation/spec.md). | should |

This changes spec 0001 FR-5. Properties without unions are drawn exactly as before.

## Apps and shared data affected
This app only. It changes no dataset, contract, library or base environment variable. The ACME v4.0 ontology is read as the main example and is not modified.

## Non-functional requirements
None beyond those of specs 0001 and 0002.

## Acceptance criteria
- [x] AC-1 (FR-1): Given `:p rdfs:domain :A ; rdfs:range [ a owl:Class ; owl:unionOf ( :B :C ) ]`, then the property arrows of `:p` are exactly `:A → :B` and `:A → :C`. The same holds without `a owl:Class`.
- [x] AC-2 (FR-2): Given `:p rdfs:domain [ owl:unionOf ( :A :B ) ] ; rdfs:range :C`, then the arrows are exactly `:A → :C` and `:B → :C`. Given the unions `( :A :B )` as domain and `( :C :D )` as range, then there are exactly four arrows, one per pair.
- [x] AC-3 (FR-3): Given the property of AC-1 with the label "p label", then both arrows have the kind and label of a normal property arrow, and selecting either one shows the details of `:p` and highlights its definition in the source.
- [x] AC-4 (FR-1, FR-4): Given an ontology with `:createdBy` and its classes as in ACME v4.0, then levels 1 and 2 show `PlatformResource → created by → ProductTeam` and no arrow to Engineer, and levels 3 and 4 show the arrows to both ProductTeam and Engineer.
- [x] AC-5 (FR-5): Given a range `[ owl:unionOf ( :B [ owl:intersectionOf ( :C :D ) ] ) ]`, then no arrow is drawn for the property and it is in the not-drawn list. The same holds for a range that is an `owl:intersectionOf`, and for a property with a union range and no domain.
- [x] AC-6 (FR-6): Given the property of AC-1, then it is not in the not-drawn list. Given a property that is in the list, then the heading says that a property needs a domain and a range that are named classes or unions of named classes.
- [x] AC-7 (FR-7): Given a layout saved without the arrows of `:p`, when the ontology of AC-1 is opened with it, then both arrows have a route, and every saved node position, edge route and label position is unchanged.
- [x] AC-8 (FR-8): Given the property of AC-1 with `:drawAs "container-and-domain"`, then both arrows are frame links with owner `:A`, and the members are `:B` and `:C`.
- [x] AC-9 (FR-1 to FR-6): Given an ontology without unions in any domain or range, then its nodes, arrows and not-drawn list are the same as before this change.

## Edge cases and failure modes
- The same class twice in a union, or both as a named range and as a union member: one arrow.
- Several `rdfs:range` values, one of them a union: arrows go to all range classes. The editor already draws one arrow per value when there are several named ones.
- A class in both the domain and the range: an arrow from the class to itself, as for any property today.
- A union member that the file does not declare as a class: a dashed external node (spec 0001 FR-8).
- A union inside a union: the inner one is an unnamed member, so FR-5 applies.
- An empty or broken `owl:unionOf` list, or an expression that combines `owl:unionOf` with another class constructor: FR-5 applies. The file still opens.

## Open questions
None.
