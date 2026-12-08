# 0033 · WorkloadBudget

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term WorkloadBudget "The ProductDepartment allocates a new WorkloadBudget for each period, typically a quarter; it may choose a shorter or longer period (validFrom, validTo). Approval1 validates the WorkloadBudget a PlatformResource requests before it leaves LAB. The budgets of later periods are the ProductDepartment's call and need no new Approval1, unless there are major changes. When the costs of running a PlatformResource change, its owning ProductTeam requests an adjustment of the budget. The PlatformResources a WorkloadBudget pays for are owned by ProductTeams of the same ProductDepartment. A PlatformResource has at most one WorkloadBudget per period. A PlatformResource can run in DEV, ACC or PRD only while it has a WorkloadBudget for the current period. In LAB, a PlatformResource that has a WorkloadBudget is paid only from it, not from the CollectiveLabBudget. A balance of 0 is a hard stop in every environment: policy and automation stop the PlatformResources it pays for, after FinOps monitoring has warned several times."

## Refinements

### 2026-12-08

> The "pays for" relation should be level-4, the others are lavel-3.

Given in place of an answer to Q5. Alternative B stays; only the level of `:paysFor` changes, from 3 to 4. It has no logical effect, fits the existing statements and breaks no UAT.

## Conflicts

No contradiction. WorkloadBudget is not a term yet; the word is used in the definition of `:Approval1` (statement 0027), which agrees: a WorkloadBudget is needed for DEV, ACC and PRD, and major changes need a re-approval. Remarks (own reading):

- Statement 0031 says that a Department may create Budgets. Here only a ProductDepartment allocates a WorkloadBudget. This is narrower, not contradictory.
- "CollectiveLabBudget" and "FinOps monitoring" are not terms of this ontology. They stay plain words.
- The description is the same text as the scope note of `:WorkloadBudget` in ACME v4.0. It gives the rules, but no short sentence saying what a WorkloadBudget is.

## Alternatives

In all three: a class, label "WorkloadBudget", level 3 as Department and as in v4.0, and the user's description word for word as `skos:scopeNote`. Proposed by Claude, not given by the user:

- the definition "Money that a ProductDepartment allocates for one period to pay for running PlatformResources of its ProductTeams in LAB, DEV, ACC and PRD.";
- a WorkloadBudget is none of the kinds in the disjointness list of statement 0004.

All were tried on a copy: they parse, the new class and relations can have members, and all existing UATs pass.

**A. Only the term.**

```turtle
:WorkloadBudget a owl:Class .
```

Follows: only what it is not. Diagram: one box without arrows. Cost: every rule is text only.

**B. With who allocates it and what it pays for (recommended).**

```turtle
:allocatedBy a owl:ObjectProperty .
:paysFor a owl:ObjectProperty .
:WorkloadBudget rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :allocatedBy ; owl:allValuesFrom :ProductDepartment ] ,
    [ a owl:Restriction ; owl:onProperty :allocatedBy ; owl:qualifiedCardinality 1 ; owl:onClass :ProductDepartment ] ,
    [ a owl:Restriction ; owl:onProperty :paysFor ; owl:allValuesFrom :PlatformResource ] .
```

Follows: also, a PlatformDepartment cannot allocate one, and it cannot pay for a PlatformService. Diagram: also the arrows "allocated by only" and "pays for only". Cost: two more relations. "Exactly one" is Claude's reading of "the ProductDepartment".

**C. B with the approval and the period.**

```turtle
:validatesBudget a owl:ObjectProperty ; rdfs:label "validates"@en ;
    rdfs:domain :Approval1 ; rdfs:range :WorkloadBudget .
:validFrom a owl:DatatypeProperty , owl:FunctionalProperty ; rdfs:domain :WorkloadBudget ; rdfs:range xsd:date .
:validTo a owl:DatatypeProperty , owl:FunctionalProperty ; rdfs:domain :WorkloadBudget ; rdfs:range xsd:date .
```

Follows: also, only an Approval1 validates a WorkloadBudget. Diagram: also the arrow "validates". Cost: the two dates have no use until there are real budgets, and their domain must be widened when another kind of budget comes.

Text only in all three: at most one WorkloadBudget per period, running only while there is a current one, paid only from it in LAB, and the stop at a balance of 0. They depend on dates, today or amounts, which OWL does not compare. "Owned by ProductTeams of the same ProductDepartment" is text only too: the property chain for it cannot be combined with "exactly one ProductDepartment" in OWL 2 DL.

**Recommended: B.** It holds the two facts that say what the budget is. The approval and the dates can follow without breaking anything.

## Proposed UATs

Verdicts from the offline reasoner. "–": cannot be said in that alternative.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | A PlatformDepartment can allocate a WorkloadBudget. | – | False | False |
| 2 | Every WorkloadBudget is allocated by exactly one ProductDepartment. | – | True | True |
| 3 | A WorkloadBudget can pay for a PlatformService. | – | False | False |
| 4 | Every PlatformResource is paid for by a WorkloadBudget. | – | Unknown | Unknown |
| 5 | A WorkloadBudget can be a PlatformResource. | False | False | False |
| 6 | Approval2 can validate a WorkloadBudget. | – | – | False |

## Decision

Alternative B with UATs 1, 2 and 5, and `:paysFor` at level 4. The user first picked A together with UATs 1 and 2, which A cannot express, and then switched to B (Q4). Approved on 2026-12-08; no other reason was given.

## Result

- Added the class `:WorkloadBudget` and the relation `:allocatedBy` at level 3, and the relation `:paysFor` at level 4. All CONFIRMED.
- Added the rules that a WorkloadBudget is allocated by exactly one ProductDepartment and by nothing else, and that it pays only for PlatformResources.
- Changed the disjointness list of statement 0004: `:WorkloadBudget` joins the twelve kinds that were in it.
- Added [uat-statement-0033-workload-budget.yaml](../UAT/uat-statement-0033-workload-budget.yaml): `S1-platform-department-allocates`, `S2-exactly-one-product-department`, `S3-budget-is-resource`.
- The period, the validation by Approval1, the same ProductDepartment, at most one per period, running only with a current budget, and the stop at a balance of 0 are in the scope note only.
- Diagram: a new box and the arrow "allocated by only" from level 3, and the arrow "pays for only" at level 4. The layout files were not changed.
- Partly changed by [0034](0034-collective-lab-budget.md): `:WorkloadBudget` is a kind of the new `:Budget`, which takes its place in the disjointness list. The rules still hold.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term WorkloadBudget be modelled? To change the definition, the level (now 3) or the statement itself, type it under Other.
**Options offered:** B. Allocated by, pays for (Recommended) / A. Only the term / C. B plus approval and period
**A:** A. Only the term

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which UATs for WorkloadBudget should be added? 1 to 4 need model B or C.
**Options offered:** 1. PlatformDepartment / 2. Exactly one / 3. Pays for a service / 4. Every resource
**A:** 2. Exactly one, 1. PlatformDepartment

### 2026-12-08 · Q3
**Q:** [define-term · UATs] And which of these UATs for WorkloadBudget? 5 works with every model, 6 needs model C.
**Options offered:** 5. Is a resource / 6. Approval2 validates
**A:** 5. Is a resource

### 2026-12-08 · Q4
**Q:** [define-term · UAT does not fit the model] You picked model A (only the term WorkloadBudget) and UATs 1 (a PlatformDepartment can allocate one: False) and 2 (allocated by exactly one ProductDepartment: True). Both need the relation "allocated by", which A does not have. Which one should give way?
**Options offered:** Keep A, drop UATs 1 and 2 / A plus "allocated by" / Switch to B
**A:** Switch to B

### 2026-12-08 · Q5
**Q:** [define-term · approval] Statement 0033 added the concept WorkloadBudget (level 3), the relations "allocated by" and "pays for", the rules that exactly one ProductDepartment allocates it and that it pays only for PlatformResources, and 3 UAT items. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** The "pays for" relation should be level-4, the others are lavel-3.

### 2026-12-08 · Q6
**Q:** [define-term · approval] Statement 0033 now has WorkloadBudget and "allocated by" at level 3 and "pays for" at level 4. The rules (allocated by exactly one ProductDepartment, pays only for PlatformResources) and the 3 UAT items are unchanged, and all UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
