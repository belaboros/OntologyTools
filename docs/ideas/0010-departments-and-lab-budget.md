# 0010 · Departments, team membership and the CollectiveLabBudget in the ACME ontology

- **Status:** done
- **Scope:** system (ACME ontology data, tools/ontology, and a small change to domain-ai-expert; Q9, Q16)
- **Captured:** 2026-12-03
- **Spec:** [0010-departments-and-lab-budget](../specs/0010-departments-and-lab-budget/spec.md), [plan](../specs/0010-departments-and-lab-budget/plan.md)

## Original idea

2026-12-03, the request that started it:

> Let's extend the /Users/belaboros/_LOCAL_WORK/my_github/OntologyTools/data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl
> and add level-3 info:
>
> 1. Introduce Department class.
> 2. Each ProductTeam belongs to its Department
> NOTE: a Product teams belongs to exactly one Department.
>
> 3. The Department may have a CollectiveLabBudget.
>
> 4. The ProductTeams can experiment in the LAB environment until there is balance on CollectiveLabBudget.
>
> Please check the statements above
> and recommend me options how to modell them in the ontology.

2026-12-03, the answers and decisions after Claude's options (see Q&A log Q1–Q5):

> Open points: can a Department have one budget per year or quarter? What happens to teams in a Department with no budget? Can they not experiment, or do they experiment without a limit?
>
> The LabBudget is per quarter.
> If a department decided not to have a budget, forgot to top-up or ran out of its budget, then its ProductTeams cannot use the LAB environment of the AcmeAnalytical platform.
>
> You are right ProductTeams can experiment as long as the budget has money left.
>
> Create a synonym: "experimentation" is a synonym for using the LAB environment to create/use  PlatformResources.
>
> No balance left is a hard stop.
>
> 1: and 2: Department and team membership
> - Let's introduce the ":Department a owl:Class", ":belongsToDepartment" property and ":hasProductTeam" property.
>
> 3: CollectiveLabBudget
> - option B: without the specific amount, remaining balance and currency.
> - NOTE: this ontology holds the concepts and generic rules. It is not an operational system or and up-to-date knowledge-graph.
> - the Reasoning engine should be able to explain the budget is needed to use the LAB environment, how the budget works and what kinds of budgets are available.
> - NOTE: I will introduce additional types of budgets later.
>
> 4: "experiment in LAB while there is a balance"
> - Text only
> - NOTE: this ontology and DomainAiExpert will not be used to enforce limitations or perform actions. It is responsible to give advice and explain how things work.
>
> Add the new components above to level 3 with CONFIRMED status so far.
>
> Open questions:
> 1: introduce AnalyticalDepartment instance.
> - PlatformTeams belong to the Analytical department.
> - this is level-4 & CONFIRMED
>
> 2. The CollectiveLabBudget has validFrom and validTo property.
> CollectiveLabBudget instances are created periodically, but they are not included in this ontology.
>
> 3. ProductTeam in a department with no CollectiveBudget cannot experiment in the LAB environment.
> If the balance of a CollectiveLabBudget drops to 0, the PlatformResources are stopped, archived, ... and cannot be used any more for that department.
>
> 4. It is a synonym. See my statement above.
>
> 5. Only document and use it for explanation. Enforcement is out of scope.

2026-12-03, the refinement and the request to capture the idea (see Q&A log Q6):

> Two choices:
> * The AnalyticalDepartment has PlatformTeams.
> * All the other teams are ProductTeams and the belong to ProductDepartments or non-platform departments.
> * Create a suggestion how to modell this detail make sure that a PlatformTeam should not be inferred as a ProductTeam.
>
> Let's save my proposal as a new idea.

### Context, for the record (the spec decides the final form)

A first version of the decisions above was written into `acme-analytical-platform-v3.owl.ttl` on 2026-12-03, before this idea was captured, and is not committed: `:Department`, `:belongsToDepartment` (functional, no domain), `:hasProductTeam` (its inverse), `:AnalyticalDepartment`, the PlatformTeam and ProductTeam restrictions, `:Budget`, `:hasBudget` / `:budgetOf`, `:paysForEnvironment`, `:CollectiveLabBudget`, `:validFrom` / `:validTo`, and the `skos:altLabel "experimentation"` and `skos:scopeNote` on `:LAB`.

Claude's suggestion for the third message, so that a PlatformTeam is never inferred to be a ProductTeam:

```turtle
# A common superclass; the two kinds are disjoint and cover every team.
:Team a owl:Class ;
    rdfs:subClassOf [ a owl:Class ; owl:unionOf ( :ProductTeam :PlatformTeam ) ] .
:ProductTeam  rdfs:subClassOf :Team .
:PlatformTeam rdfs:subClassOf :Team .
[] a owl:AllDisjointClasses ; owl:members ( :ProductTeam :PlatformTeam ) .

# Kinds of Department.
:PlatformDepartment a owl:Class ; rdfs:subClassOf :Department .
:ProductDepartment  a owl:Class ; rdfs:subClassOf :Department ;
    skos:altLabel "non-platform department"@en .
[] a owl:AllDisjointClasses ; owl:members ( :PlatformDepartment :ProductDepartment ) .
:AnalyticalDepartment a owl:NamedIndividual , :PlatformDepartment .

# Generic membership: domain Team, never ProductTeam.
:belongsToDepartment a owl:ObjectProperty , owl:FunctionalProperty ;
    rdfs:domain :Team ; rdfs:range :Department ; owl:inverseOf :hasTeam .
:hasTeam a owl:ObjectProperty .

# Typed views are sub-properties, so membership alone never implies "product team".
:hasProductTeam  a owl:ObjectProperty ; rdfs:subPropertyOf :hasTeam ;
    rdfs:domain :ProductDepartment ; rdfs:range :ProductTeam .
:hasPlatformTeam a owl:ObjectProperty ; rdfs:subPropertyOf :hasTeam ;
    rdfs:domain :PlatformDepartment ; rdfs:range :PlatformTeam .

:ProductTeam  rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :belongsToDepartment ;
    owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductDepartment ] .
:PlatformTeam rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :belongsToDepartment ;
    owl:hasValue :AnalyticalDepartment ] .
```

Points left for `/spec`: whether "ProductDepartment" and "non-platform department" are the same thing (the suggestion makes the second a synonym of the first); whether the AnalyticalDepartment can also have ProductTeams (the suggestion forbids it, because the two kinds of Department are disjoint); and whether a CollectiveLabBudget belongs only to a ProductDepartment.

## Q&A log

### 2026-12-03 · idea · Q1
**Asked by:** Claude
**Q:** [Claude] Should Departments contain PlatformTeams too, or only ProductTeams?
**Options offered:** free text
**A:** "1: introduce AnalyticalDepartment instance. - PlatformTeams belong to the Analytical department. - this is level-4 & CONFIRMED"
**Effect:** added `:AnalyticalDepartment` and the PlatformTeam restriction to v3 (uncommitted).

### 2026-12-03 · idea · Q2
**Asked by:** Claude
**Q:** [Claude] Does a Department have at most one budget at a time, or one per period (with `validFrom`/`validTo`)?
**Options offered:** free text
**A:** "The LabBudget is per quarter." / "2. The CollectiveLabBudget has validFrom and validTo property. CollectiveLabBudget instances are created periodically, but they are not included in this ontology."
**Effect:** added `:validFrom` / `:validTo` (xsd:date) and the quarterly rule in the CollectiveLabBudget scope note.

### 2026-12-03 · idea · Q3
**Asked by:** Claude
**Q:** [Claude] Can ProductTeams in a Department with no CollectiveLabBudget experiment in LAB: never, or without a limit?
**Options offered:** free text
**A:** "3. ProductTeam in a department with no CollectiveBudget cannot experiment in the LAB environment. If the balance of a CollectiveLabBudget drops to 0, the PlatformResources are stopped, archived, ... and cannot be used any more for that department."
**Effect:** written into the scope notes of `:CollectiveLabBudget` and `:LAB`.

### 2026-12-03 · idea · Q4
**Asked by:** Claude
**Q:** [Claude] Is a "LAB experiment" a new concept (`:LabExperiment`), or the same as creating a PlatformResource in LAB?
**Options offered:** free text
**A:** "4. It is a synonym. See my statement above."
**Effect:** `skos:altLabel "experimentation"@en` on `:LAB`; no new concept.

### 2026-12-03 · idea · Q5
**Asked by:** Claude
**Q:** [Claude] Should the ontology only document rule 4 (4a + 4b), or should a check enforce it (4d)?
**Options offered:** free text
**A:** "5. Only document and use it for explanation. Enforcement is out of scope."
**Effect:** rule 4 is text only (scope notes); no defined classes, SHACL or checks.

### 2026-12-03 · idea · Q6
**Asked by:** Claude (raised as a modelling issue, not a question)
**Q:** `:belongsToDepartment` has no domain, because a ProductTeam domain would make every PlatformTeam a ProductTeam; and `:hasProductTeam`, as its inverse, would name a PlatformTeam a "product team" of the AnalyticalDepartment. Rename it to `:hasTeam`?
**Options offered:** keep `:hasProductTeam` with no range, or rename to `:hasTeam`
**A:** "Two choices: * The AnalyticalDepartment has PlatformTeams. * All the other teams are ProductTeams and the belong to ProductDepartments or non-platform departments. * Create a suggestion how to modell this detail make sure that a PlatformTeam should not be inferred as a ProductTeam."
**Effect:** Claude's suggestion recorded under "Context" above; this idea captured.

### 2026-12-03 · idea · Q7
**Asked by:** Claude
**Q:** [Claude] Points left for `/spec`: are "ProductDepartment" and "non-platform department" the same thing? Can the AnalyticalDepartment also have ProductTeams? Can only a ProductDepartment have a CollectiveLabBudget? (And: do you accept suggestion points 1–5: `:Team` superclass with disjoint, covering ProductTeam / PlatformTeam; disjoint PlatformDepartment / ProductDepartment with AnalyticalDepartment a PlatformDepartment; generic `:belongsToDepartment` (domain Team) with inverse `:hasTeam`; `:hasProductTeam` / `:hasPlatformTeam` as sub-properties of `:hasTeam`; the ProductTeam and PlatformTeam restrictions?)
**Options offered:** free text
**A:** "I accept your 1-5 points. In this ontology PlatformDepartmenmt cannot have ProductTeams and only ProductTeams have CollectiveLabBudget."
**Effect:** suggestion points 1–5 accepted as the target model. PlatformDepartments have no ProductTeams (the disjoint Department kinds stay). A CollectiveLabBudget is held by a Department, not a team, so "only ProductTeams have CollectiveLabBudget" is read as: only a ProductDepartment has a CollectiveLabBudget, spent by its ProductTeams (`:CollectiveLabBudget` ⊑ `:budgetOf` exactly 1 `:ProductDepartment`); to confirm in `/spec`. Still open: whether "non-platform department" is a synonym of ProductDepartment.

### 2026-12-03 · idea · Q8
**Asked by:** Claude
**Q:** [Claude] Is "non-platform department" just another name for ProductDepartment? / [Claude] Do you want to take idea 0010 through `/spec 0010` in a fresh session, or should I apply the agreed model to v3 now, replacing the uncommitted first version?
**Options offered:** free text; for the second question: `/spec 0010` in a fresh session, or apply to v3 now
**A:** "Yes, "non-platform department" is a synonym for ProductDepartment."
**Effect:** `skos:altLabel "non-platform department"@en` on `:ProductDepartment`, as in the suggestion. The second question is still unanswered.

### 2026-12-03 · spec · Q9
**Asked by:** Claude
**Q:** **[spec · scope]** I propose scope `system`, as with spec 0005. The change touches only the shared ontology file in data/ontology-acme-analytical-platform/. No app code changes: domain-ai-expert and the diagram editor read any .ttl as it is. Do you agree?
**Options offered:** system, data only (Recommended) · domain-ai-expert
**A:** "system, data only (Recommended)"
**Effect:** Scope `system`; spec at `docs/specs/0010-departments-and-lab-budget/spec.md`; no app changes.

### 2026-12-03 · spec · Q10
**Asked by:** Claude
**Q:** **[spec · target file]** v3 already holds an uncommitted first version of this model, plus your own edits to the LAB/DEV/ACC/PRD definitions. Where should the agreed model go?
**Options offered:** Edit v3 in place (Recommended) · New v4 file
**A:** "Edit v3 in place (Recommended)"
**Effect:** The agreed model replaces the first version in `acme-analytical-platform-v3.owl.ttl`; the user's environment-definition edits are kept; no new file.

### 2026-12-03 · spec · Q11
**Asked by:** Claude
**Q:** **[spec · verification]** How should we check that the ontology says what the spec asks for?
**Options offered:** Structural check script (Recommended) · Check plus reasoner · Manual review only
**A:** "Structural check script (Recommended)"
**Effect:** A `node:test` in `tools/ontology/` checks the structure (classes, properties, restrictions, disjointness); labels and wording are not pinned. No reasoner dependency.

### 2026-12-03 · spec · Q12
**Asked by:** Claude
**Q:** **[spec · levels]** Which levels should the new elements get? Department, Budget, CollectiveLabBudget and the restrictions are already level 3, and AnalyticalDepartment plus the PlatformTeam restriction are level 4.
**Options offered:** All new at L3 (Recommended) · Team at L1
**A:** "All new at L3 (Recommended)"
**Effect:** `:Team`, `:ProductDepartment`, `:PlatformDepartment`, `:hasTeam`, `:hasProductTeam`, `:hasPlatformTeam` at level 3; `:AnalyticalDepartment` and the PlatformTeam restriction at level 4; all CONFIRMED.

### 2026-12-03 · spec · Q13
**Asked by:** Claude
**Q:** **[spec · budget owner]** In Q7 you said "only ProductTeams have CollectiveLabBudget". Because a budget is held by a Department, I read this as: every CollectiveLabBudget belongs to exactly one ProductDepartment, and that department's ProductTeams spend from it. Is that right?
**Options offered:** Yes, ProductDepartment (Recommended) · Any Department
**A:** "ProductDepartments can have CollectiveLabBudgets. Every CollectiveLabBudget instance belongs to exactly one ProductDepartment. And ProductTeams in each ProductDepartment are allowed to use the CollectiveBudget of their ProductDepartment. Both the PlatformDepartment and the ProductDepartments will have other kinds of budgets in the future. I think that this is the same as you stated in the first bullet point. Please check it."
**Effect:** Confirmed: same as the first option. `:CollectiveLabBudget` ⊑ `:budgetOf` exactly 1 `:ProductDepartment`; `:hasBudget` keeps domain `:Department`, so every kind of Department can hold the later kinds of Budget; that a ProductTeam spends only its own ProductDepartment's CollectiveLabBudget is stated in text (scope note).

### 2026-12-03 · spec · Q14
**Asked by:** Claude
**Q:** **[spec · platform departments]** Is the AnalyticalDepartment the only PlatformDepartment there will ever be?
**Options offered:** Leave it open (Recommended) · Close it
**A:** "Leave it open (Recommended)"
**Effect:** No `owl:oneOf` on `:PlatformDepartment`; other PlatformDepartments may be added later.

### 2026-12-03 · spec · Q15
**Asked by:** Claude
**Q:** **[spec · explanation]** You want the reasoning engine to explain why a budget is needed, how it works and which kinds exist. Should the spec include a manual acceptance step in which domain-ai-expert answers a few fixed questions from v3?
**Options offered:** Yes, manual demo (Recommended) · No
**A:** "Create a set of questions and expected answers based on the idea 0010 and save them unde /Users/belaboros/_LOCAL_WORK/my_github/OntologyTools/data/ontology-acme-analytical-platform/UAT. Include the UAT test into your automated test as well as make it possible for me to execute them."
**Effect:** A UAT set (questions and expected answers) goes into `data/ontology-acme-analytical-platform/UAT/`; it runs in the automated tests and on demand by the user. How it runs is asked next (Q16–Q17).

### 2026-12-03 · spec · Q16
**Asked by:** Claude
**Q:** **[spec · UAT automation]** Answers from Claude vary from run to run and cost money, so an automated UAT has to be split. domain-ai-expert already has a golden-set format (questions; statements with expected True/False/Unknown verdicts; IRIs that must be cited; a reference hypothesis that the app's own reasoner can verify without Claude). How should the UAT for 0010 run?
**Options offered:** Reasoner in CI + live on demand (Recommended) · Live only, skipped without key · No app change
**A:** "Reasoner in CI + live on demand (Recommended)"
**Effect:** The UAT file uses the golden format; `npm test` checks every expected verdict against v3 with the app's reasoner (no API); `npm run eval` gets options to run another golden file against another ontology live. Scope becomes `system` + a small change to `domain-ai-expert`.

### 2026-12-03 · spec · Q17
**Asked by:** Claude
**Q:** **[spec · UAT pass rule]** When you run the UAT live, what counts as a pass?
**Options offered:** Every item passes (Recommended) · ≥ 90 %, as the golden set
**A:** "Every item passes (Recommended)"
**Effect:** The live UAT run exits 0 only when every item passes; the existing golden set keeps its 90 % rule.

### 2026-12-03 · spec · Q18
**Asked by:** Claude
**Q:** **[spec · approval]** Do you approve spec 0010? It changes v3 in place and adds a UAT set, a structural check and eval options to domain-ai-expert. The summary is above, and the file is docs/specs/0010-departments-and-lab-budget/spec.md.
**Options offered:** Approve · Changes needed
**A:** "Approve"
**Effect:** Spec 0010 approved; idea status `specified`; both indexes updated.

### 2026-12-03 · plan · Q19
**Asked by:** Claude
**Q:** **[plan · spec conflict]** I ran the domain-ai-expert reasoner on the model exactly as spec 0010 defines it. Two of the four required UAT statements come out Unknown, not False: "a ProductTeam can belong to the AnalyticalDepartment" and "a PlatformDepartment can hold a CollectiveLabBudget". "A ProductTeam belongs to a ProductDepartment" is True only as a class-level claim. The cause is that "exactly 1 ProductDepartment" (qualified cardinality) does not let an OWL 2 RL reasoner infer that the one department actually is a ProductDepartment. For the budget it is not even logically entailed, because budgetOf is not functional. How should the spec change?
**Options offered:** Add 'only' restrictions (Recommended): keep exactly-1 and add `:ProductTeam` ⊑ `:belongsToDepartment` only `:ProductDepartment` and `:CollectiveLabBudget` ⊑ `:budgetOf` only `:ProductDepartment`; the AC-10/AC-12 altered copy then drops both AllDisjointClasses · New reasoner rule (functional budgetOf + a rule in the app's reasoner) · Weaken the UAT (expect Unknown, or phrase through hasProductTeam)
**A:** "Add 'only' restrictions (Recommended)"
**Effect:** Spec updated: FR-5 and FR-7 add the two `owl:allValuesFrom :ProductDepartment` restrictions (level 3, FR-9); AC-5, AC-7, AC-9 check them; the altered copy of AC-10 and AC-12 removes both the team and the department `AllDisjointClasses`; the first edge case now names the rule (cls-avf) that makes the AnalyticalDepartment a ProductDepartment. Checked in a scratch run of the reasoner: all four statements give the expected verdicts with the restrictions, and all three False ones turn Unknown without the two disjointness axioms.

### 2026-12-03 · plan · Q20
**Asked by:** Claude
**Q:** **[plan · approval]** Do you approve plan 0010 (docs/specs/0010-departments-and-lab-budget/plan.md and tasks.md)? In short: v3 gets the agreed model plus the two 'only' restrictions from Q19. tools/ontology/check-departments.mjs checks AC-1–AC-9. domain-ai-expert's eval gains --golden, --ontology, --pass-rate and an --offline reasoner-only mode, all with paths from the caller and none hard-coded (new root ADR-1022). The UAT YAML and its README go in data/…/UAT/. A tools test runs the UAT offline in npm test. There are 9 tasks.
**Options offered:** Approve · Changes needed
**A:** "Approve"
**Effect:** Plan 0010 approved; idea status `planned`; ADR-1022 stays `proposed` until T8; both indexes updated.

### 2026-12-03 · implement · Q21
**Asked by:** Claude
**Q:** **[implement · live UAT acceptance]** T1–T8 of spec 0010 are done and the full gate passes. The last step of T9 is the live UAT: 10 items asked of Claude through the domain-ai-expert on v3, every item must pass. It costs money (roughly 10 × a few US cents). Should I run it now?
**Options offered:** Run it now (Recommended) · I'll run it myself · Skip for now
**A:** "Run it now (Recommended)"
**Effect:** Claude runs the live command from the UAT README through `tools/env/with-env.sh domain-ai-expert` and records the result in the spec review.

### 2026-12-03 · commit · Q22
**Asked by:** Claude
**Q:** **[Claude]** Two diagram layout files changed outside my work: acme-analytical-platform-v3.owl.ttl.L2.json and .L3.json (≈200 lines, edge/node positions, probably saved from the diagram editor). Should they go into this push?
**Options offered:** Commit separately (Recommended) · Include in the spec commit · Leave them out
**A:** "Include in the spec commit"
**Effect:** The two layout files are committed with spec 0010.
