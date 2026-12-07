# 0016 · Show again how a ProductTeam creates PlatformResources: draw union domains and ranges

- **Status:** done
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-12-07
- **Spec:** [0016-draw-union-domains-and-ranges](../../apps/ontology-diagram-editor/docs/specs/0016-draw-union-domains-and-ranges/spec.md)

## Original idea

> Modelling pain-point:
> The ProductTeam rectangle has no connection/relation any other rectangles on level-1 and level-2 diagrams.
> Wiothout the arrow the user cannot understand the how the ProductTeam can create a DataProduct or other PlatformResources.
>
> There is no createdBy relation between ProductTeam and PlatformResource or TeamPlatformResource.
>
> Check  why the arrow disappeared.

Context (not part of the idea): the cause and the proposed direction are in the Q&A log, Q1 and Q2. The range was changed by spec [0013](../specs/0013-personal-engineer-budget/spec.md) FR-4.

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

### 2026-12-07 · idea · Q1
**Asked by:** user
**Q:** Check  why the arrow disappeared.
**Options offered:** free text
**A:** (Claude, summary) `:createdBy` is still in the ontology at level 1, but the editor no longer draws it on any level. Spec 0013 (commit `0d98d4b`, 2026-12-04) widened its range from `:ProductTeam` to `[ owl:unionOf ( :ProductTeam :Engineer ) ]`. `apps/ontology-diagram-editor/src/reader/properties.ts` draws a property only when all its domains and ranges are named classes, and otherwise lists it as not drawn in the ontology's details. Confirmed by running the reader on the v4.0 file: with only the old range put back, `PlatformResource → created by → ProductTeam` returns on L1–L4. The "exactly 1 ProductTeam" restrictions on `:TeamPlatformResource` (`:createdBy`, `:ownedBy`) do not help: the editor does not draw cardinality restrictions, and the class has level 3. The saved L1 and L2 layouts lost the arrow in commit `fd24486`.
**Effect:** Cause known. Proposed direction, to be decided in `/spec`: the editor draws a union of named classes in a domain or range as one arrow per class. L1 and L2 then show the arrow to ProductTeam, L3 and L4 also the one to Engineer (level 3); the ontology does not change. Putting the old range back is not recommended: a reasoner would infer that an Engineer who creates a resource is a ProductTeam, which contradicts Engineer and Team being disjoint. Drawing cardinality restrictions (for example `TeamPlatformResource → owned by → ProductTeam`) would be a separate change.

### 2026-12-07 · idea · Q2
**Asked by:** Claude
**Q:** [Claude] Should I capture this as a new idea with `/idea`, using your pain-point text word for word and the union fix as the proposed direction?
**Options offered:** free text
**A:** "yes, capture it with /idea"
**Effect:** This idea was captured, with the union fix as the proposed direction.

### 2026-12-07 · spec · Q3
**Asked by:** Claude
**Q:** [spec · scope] The diagram editor drops the `created by` arrow because its range is now a union (ProductTeam or Engineer). I propose to change only the app ontology-diagram-editor: no change to the ACME ontology, to domain-ai-expert or to any shared dataset contract. Is that the right scope?
**Options offered:** Editor only (Recommended): Fix how the editor draws unions. The ontology's meaning is correct since spec 0013 and stays as it is. · Editor and ontology: Also change the ACME ontology, for example with extra relations for ProductTeam. The scope becomes 'system' and the UATs are affected. · Ontology only: Leave the editor alone and remodel `createdBy` without a union, for example as two properties.
**A:** "Editor only (Recommended)"
**Effect:** Scope is the app `ontology-diagram-editor`; changing the ontology is a non-goal.

### 2026-12-07 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] `created by` points to 'ProductTeam or Engineer'. At levels 3 and 4 both classes are visible, so there are two arrows from PlatformResource. Levels 1 and 2 show only the one to ProductTeam, because Engineer has level 3. How should these arrows look?
**Options offered:** Plain arrows (Recommended): Each arrow looks like any other property arrow. Simplest picture, but the diagram does not say that the targets are alternatives; the source pane does. · Label marks the union: Every arrow from a union gets a suffix, also at levels where the other class is hidden. More exact, but a level 1 reader may wonder 'or what?'. (Each option had a text preview of the arrows at levels 1-2 and 3-4: `created by` or `created by (or)`.)
**A:** "Plain arrows (Recommended)"
**Effect:** Union arrows have the same label and style as other property arrows (FR-3).

### 2026-12-07 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] The arrow would read `PlatformResource → created by → ProductTeam`, as it did before spec 0013. Is that enough to show how a ProductTeam creates a DataProduct or another PlatformResource, or do you need more arrows?
**Options offered:** Yes, that arrow (Recommended): Restores the earlier picture at all four levels. Other arrows can be a separate idea. · Also cardinality arrows: Also draw 'exactly 1' restrictions, for example TeamPlatformResource → owned by → ProductTeam. They appear only at levels 3 and 4 and add many arrows across the ontology. · Reverse direction: Draw ProductTeam → creates → PlatformResource instead. `creates` has no domain or range today, so the editor would have to derive them from its inverse.
**A:** "I don't want to "restore the earlier picture". The ontology diagram drawer needs to be able to draw arrows for createdBy relation the members of the union. "
**Effect:** The goal is a drawing capability, not the old picture: the editor draws an arrow to each member of the union (FR-1). Cardinality arrows and reversed arrows are non-goals.

### 2026-12-07 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] The saved ACME v4.0 layouts (L1 to L4) do not contain the `created by` arrow. When you open the file, the editor will add it with an automatic route and leave the other elements in place. Should this work also update the committed layout files?
**Options offered:** I tidy and save them (Recommended): The work delivers the editor change only. You place the new arrows by hand and commit the layouts when you like the picture. · Update them in this work: The four layout files are saved with the automatically routed arrows and committed with the fix. You can still tidy them later.
**A:** "I tidy and save them (Recommended)"
**Effect:** Changing the committed layout files is a non-goal; the user saves them after the fix.

### 2026-12-07 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] Today only `createdBy` in the ACME ontology has a union, in its range. Which unions should the editor be able to draw as one arrow per member?
**Options offered:** Domain and range (Recommended): Any object property in any ontology, with a union in its domain, its range or both. A union of 2 classes on each side gives 4 arrows. · Range only: Any object property with a union in its range. A property with a union in its domain stays in the 'not drawn' list. · Also restrictions: Domain and range, plus restrictions such as 'some (A or B)'. Two plain 'some' arrows would wrongly read as 'some A and some B', so these would need their own look.
**A:** "Domain and range (Recommended)"
**Effect:** FR-1 and FR-2 cover domain and range; unions in restrictions are a non-goal.

### 2026-12-07 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] A union can contain a member that is not a named class, for example `ProductTeam or (Engineer and Manager)`. What should the editor do with such a property? ACME has no such case today.
**Options offered:** Draw nothing, list it (Recommended): The property stays in the 'not drawn' list of the ontology's details, as today. The diagram never shows only part of a union because of how it is written. · Draw the named members: Arrows go to the named classes (ProductTeam), and the property is also listed as only partly drawn. You see more, but the picture is incomplete.
**A:** "Draw nothing, list it (Recommended)"
**Effect:** FR-5: a property is drawn for all members of its unions or not at all.

### 2026-12-07 · spec · Q9
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0016, 'Draw union domains and ranges'?

Scope: the app ontology-diagram-editor only; the ontology and the saved layouts are not changed.

Goal: the editor draws an object property whose domain or range is a union, with one arrow per member.

Must-haves: (1) unions work in the domain, the range or both; (2) the arrows look and behave like normal property arrows; (3) each arrow follows the level rule on its own, so `created by` goes to ProductTeam at levels 1-2, and to ProductTeam and Engineer at levels 3-4; (4) a union with an unnamed member is not drawn and stays in the 'not drawn' list, whose heading is corrected; (5) saved layouts keep their positions when the new arrows are added.

Should-have: `drawAs "container-and-domain"` also works with unions.

Open questions: none.
**Options offered:** Approve: The spec becomes 'approved', the indexes are updated, and the next step is /plan 0016 in a fresh session. · Change something: Tell me what to change; the spec stays a draft until you approve it.
**A:** "Approve"
**Effect:** Spec 0016 is approved; the idea is `specified`.

### 2026-12-07 · plan · Q10
**Asked by:** Claude
**Q:** [plan · approval] Do you approve plan 0016, 'Draw union domains and ranges'?

(1) Reader: a union of named classes in a domain or range becomes normal property arrows, one per pair of classes. A broken union or one with an unnamed member is not drawn and stays in the 'not drawn' list.

(2) Details panel: the heading of that list states the new rule.

(3) Layout: today, a new arrow between two boxes that already have a straight arrow shifts the saved arrow when the file is opened. The plan fixes this for every new arrow, not only union arrows, because the spec says saved routes must not change.

I tried (1) and (3) in a throwaway copy: the ACME v4.0 diagram gets the `created by` arrows at all four levels and nothing saved moves.

There are 7 tasks, with no new component, ADR or layout file version. The ACME ontology and its layouts are not changed.
**Options offered:** Approve: The plan becomes 'approved', the idea 'planned', the indexes are updated, and the next step is /implement 0016 in a fresh session. · Approve without (3): Leave the layout code alone. ACME still works, but a union arrow beside a saved straight arrow would shift it, so the spec's FR-7 must be weakened first. · Change something: Tell me what to change; the plan stays a draft until you approve it.
**A:** "Approve"
**Effect:** Plan 0016 is approved, including the layout fix for FR-7; the idea is `planned`.
