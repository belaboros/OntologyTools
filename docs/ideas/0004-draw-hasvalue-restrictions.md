# 0004 · Draw hasValue restrictions on the diagram

- **Status:** done
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-11-30
- **Spec:** [spec 0004](../../apps/ontology-diagram-editor/docs/specs/0004-draw-hasvalue-restrictions/spec.md)

## Original idea

2026-11-30, the question that led to the idea:

> How can we make visible the on the diagram, that PlatformResources are created in the LAB environment?

2026-11-30, the idea (the user chose Option 2 from Claude's answer, pasted it, and added the lines after it):

> Let's go with
>
> Option 2: let the editor draw hasValue restrictions (recommended).
>
> A hasValue restriction with a named property and a named individual becomes an edge from the class to that individual, labelled created in value. "value" is the standard OWL wording for hasValue, the same way the editor already writes some and only.
> The result is an edge from PlatformResource to LAB.
> Size of the change: a new edge kind value (in graph.ts and EDGE_KINDS), one more entry in QUANTIFIERS, and a draw.io edge style.
> Process: it changes what spec 0001 FR-6 and AC-6 say, so under the repo rules it needs an idea and a spec before any code: /idea, then /spec, /plan and /implement.
>
> Extra information I may not want show all hasValue relations on the diagram.
> - hide the hasValue relations by default
> - the user can make some of the hasValue relations visible

Context: the restriction `:PlatformResource rdfs:subClassOf [ owl:onProperty :createdIn ; owl:hasValue :LAB ]` in [data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl](../../data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl). Today [spec 0001](../../apps/ontology-diagram-editor/docs/specs/0001-ontology-drawing-app/spec.md) FR-6 leaves `hasValue` undrawn; it shows only in the class's details panel.

## Q&A log

<!--
Append one entry per question, oldest first. Never delete entries.

### YYYY-MM-DD · <stage: idea | spec | plan | implement | review | architecture | scaffold> · Q<n>
**Asked by:** Claude | user
**Q:** [<skill · stage>] <question exactly as asked>
**Options offered:** <list, or "free text">
**A:** <the answer, verbatim if it is the user's; a summary if it is Claude's>
**Effect:** <what changed because of it, e.g. "added FR-4 to spec">
-->

### 2026-11-30 · idea · Q1
**Asked by:** user
**Q:** How can we make visible the on the diagram, that PlatformResources are created in the LAB environment?
**Options offered:** Claude's answer offered: (1) change the ontology only: add an `:Environment` class, type the environments with it, give `:createdIn` that range (draws `created in` to Environment, not to LAB); (2) let the editor draw `hasValue` restrictions as a `<property> value` edge from the class to the individual (recommended; changes spec 0001 FR-6/AC-6, so needs idea → spec → plan → implement). Both can be combined.
**A:** The user chose option 2, and added that hasValue edges should be hidden by default and the user can make some of them visible.
**Effect:** captured as this idea.

### 2026-11-30 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] Scope: I propose this concerns only the existing app `ontology-diagram-editor` (no library, no shared dataset, no base env variable; it reads the .ttl as today). Spec would live in apps/ontology-diagram-editor/docs/specs/0004-…/. Agree?
**Options offered:** ontology-diagram-editor (Recommended); System
**A:** ontology-diagram-editor (Recommended)
**Effect:** Scope set to app `ontology-diagram-editor`; spec goes to `apps/ontology-diagram-editor/docs/specs/0004-draw-hasvalue-restrictions/`.

### 2026-11-30 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] How does the user make a hidden hasValue edge visible?
**Options offered:** Per edge, in details panel (Recommended) — a 'Show on diagram' checkbox per hasValue restriction; One toolbar toggle — show/hide all; Both
**A:** I want to make some hasValue edges visible by editing the ontology *.owl.ttl file.
**Effect:** No UI control; the choice is a statement in the `.ttl` that the user writes by hand. The app stays read-only on the `.ttl`. Follow-up question on the exact marker (Q6).

### 2026-11-30 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] Where is the choice 'this hasValue edge is shown' kept?
**Options offered:** Per level, in layout file (Recommended); One choice for all levels, saved (every level file or a separate file); Session only
**A:** I want to save this info as part of the *.owl.ttl file and not in the layout JSON file
**Effect:** The layout file format does not change (no codec version bump). The marker lives in the ontology.

### 2026-11-30 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] Which hasValue restrictions qualify for an edge?
**Options offered:** Named prop + named individual (Recommended) — on classes and, via rdf:type, on individuals; literal and nested ones stay undrawn; Also literal values (drawn to a value box); Only on classes
**A:** I want to see the "PlatformResource can be created in the LAB environment" as an arrow. 

So basically I want to make this relation visible.
I do not want to make other values visible, which are not relations.
**Effect:** Only hasValue restrictions whose value is a named individual (a relation) can become edges; literal values are never drawn. The rdf:type-on-individual case is settled in Q6–Q9 or as a listed default.

### 2026-11-30 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] What do you write in the .ttl to make one hasValue edge visible? (The app only reads it; you edit it by hand.)
**Options offered:** A level on the restriction (Recommended) — a restriction with `:level N` is drawn at level N and above, one without a level is never drawn; A show flag on the restriction (`showOnDiagram true`, then normal edge level rules); A flag on the property (every hasValue on that property drawn)
**A:** A level on the restriction (Recommended)
**Effect:** FR-2/FR-3 of spec 0004: the marker is a `level` value (spec 0002 FR-1 rules) on the restriction node itself; no level means not drawn.

### 2026-11-30 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] What label should the edge PlatformResource → LAB carry?
**Options offered:** created in value (Recommended); created in; created in =
**A:** created in value (Recommended)
**Effect:** FR-4: label is the property label plus `value`.

### 2026-11-30 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] Should a hasValue edge look different from a some/only restriction edge?
**Options offered:** Same as some/only (Recommended); Own style (/plan picks it)
**A:** Same as some/only (Recommended)
**Effect:** FR-5: same style as other restriction edges, on screen and in Copy for draw.io.

### 2026-11-30 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] Also draw an individual's `rdf:type [ owl:onProperty :p ; owl:hasValue :x ]` (marked the same way) as an edge from the individual to :x?
**Options offered:** Yes, same rule (Recommended); No, classes only
**A:** Yes, same rule (Recommended)
**Effect:** FR-1 covers both `rdfs:subClassOf` on a named class and `rdf:type` on an individual.

### 2026-11-30 · spec · Q10
**Asked by:** Claude
**Q:** [spec · design approval] Approve spec 0004 (scope ontology-diagram-editor; a hasValue restriction with a named object property and a named individual is drawn as '<property> value' only when the restriction itself has a :level; same look as some/only; layout format unchanged; copied to draw.io as kind 'value')?
**Options offered:** Approve; Change something
**A:** Approve
**Effect:** Spec 0004 approved, including the defaults listed under its Open questions; idea set to `specified`.

### 2026-11-30 · plan · Q11
**Asked by:** Claude
**Q:** [plan · plan approval] Approve plan 0004? Summary: a marked hasValue restriction becomes a new edge kind `value` made by the reader (new src/reader/has-value.ts). The edge's level = max(property level, restriction level), so the visibility filter, layout, save and draw.io code stay unchanged. Same look as some/only. The layout format stays at version 1 with no ADR (the kind is already the first part of every edge key, so `value S P O` cannot collide with `assertion S P O`). The details panel gets a 'hasValue restrictions' section (level, or a hint for unmarked ones) and shows the facts of a selected value edge. Defaults to approve: (a) a restriction is still a candidate if it carries extra non-OWL predicates such as rdfs:comment; (b) a level value like "3"@en counts as 4 (marked); (c) a named (IRI) restriction follows the same rule. 11 tasks.
**Options offered:** Approve; Change something
**A:** Approve
**Effect:** Plan 0004 approved with defaults (a)–(c); idea set to `planned`. Pointers to spec 0004 added next to spec 0001 FR-6 / AC-6 and spec 0003 FR-13.
