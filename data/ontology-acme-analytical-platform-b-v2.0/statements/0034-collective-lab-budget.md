# 0034 · CollectiveLabBudget

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term CollectiveLabBudget "A quarterly Budget of one ProductDepartment, shared by all its ProductTeams, that pays for their use of the LAB environment (for experimentation)."

## Refinements

### 2026-12-08

> A CollectiveLabBudget pays for PRD: must be FALSE

Given as part of the answer to Q3, where UAT 6 was offered with the answer Unknown. Alternative C stays, with one more rule: the only Environment a CollectiveLabBudget pays for is LAB. It fits the existing statements and breaks no UAT.

## Conflicts

No contradiction. CollectiveLabBudget is not a term yet; the word is used in the scope note of `:WorkloadBudget` (statement 0033), which agrees: in LAB, a PlatformResource with a WorkloadBudget is not paid from the CollectiveLabBudget. Remarks (own reading):

- "Budget" is not a term yet either. Statement 0031 uses the word: a Department may create Budgets for its teams and/or engineers.
- "of one ProductDepartment" is read as "allocated by", the relation of statement 0033.
- ACME v4.0 has the same term with almost the same definition, under a general `:Budget`.

## Alternatives

In all three: a class, label "CollectiveLabBudget", level 3 as WorkloadBudget, and the user's description word for word as `skos:definition`. Proposed by Claude, not given by the user: a CollectiveLabBudget is never a WorkloadBudget, nor any other kind in the disjointness list of statement 0004.

All were tried on a copy: they parse, the classes can have members, and all existing UATs pass.

**A. Only who allocates it.**

```turtle
:CollectiveLabBudget a owl:Class ;
    rdfs:subClassOf
        [ a owl:Restriction ; owl:onProperty :allocatedBy ; owl:allValuesFrom :ProductDepartment ] ,
        [ a owl:Restriction ; owl:onProperty :allocatedBy ; owl:qualifiedCardinality 1 ; owl:onClass :ProductDepartment ] .
```

Follows: a PlatformDepartment cannot allocate one, and two ProductDepartments cannot allocate the same one. Diagram: a box and the arrow "allocated by only". Cost: LAB and the ProductTeams are text only.

**B. A with who shares it and what it pays for.**

```turtle
:sharedBy a owl:ObjectProperty ; :level 3 .
:CollectiveLabBudget rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :sharedBy ; owl:allValuesFrom :ProductTeam ] ,
    [ a owl:Restriction ; owl:onProperty :paysFor ; owl:hasValue :LAB ; :level 4 ] .
```

Follows: also, it pays for LAB, and a PlatformTeam cannot share it. Diagram: also the arrow "shared by only" at level 3 and "pays for value" to LAB at level 4, the level of `:paysFor`. Cost: one more relation.

**C. B with a general term Budget (recommended).**

```turtle
:Budget a owl:Class ;
    skos:definition "Money that a Department allocates to pay for the use of the ACME analytical platform by its teams and/or engineers."@en ;
    :level 3 .
:CollectiveLabBudget rdfs:subClassOf :Budget .
:WorkloadBudget rdfs:subClassOf :Budget ; owl:disjointWith :CollectiveLabBudget .
# in the disjointness list of statement 0004, :Budget takes the place of :WorkloadBudget
```

Follows: also, both are Budgets, and no Budget is a Team, a PlatformResource and so on. Diagram: also the box Budget with two subclass arrows. Cost: it touches the model of statement 0033 (no rule is lost). That a WorkloadBudget is a Budget, and the definition of Budget, are Claude's additions, based on statement 0031. The list of kinds stays open.

Text only in all three: "quarterly" (dates are not compared in OWL), and that **all** ProductTeams of the department share it. B and C say only that nothing but ProductTeams share it. That it pays for nothing but LAB is not stated either, so that PlatformResources in LAB can be added later.

**Recommended: C.** The description itself calls it a Budget, and with two kinds there is something to hold in common.

**C after the refinement.** One more rule:

```turtle
:CollectiveLabBudget rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :paysFor ;
      owl:allValuesFrom [ a owl:Class ; owl:unionOf ( :PlatformResource [ a owl:Class ; owl:oneOf ( :LAB ) ] ) ] ;
      :level 4 ] .
```

Follows: it does not pay for DEV, ACC or PRD. "Nothing but LAB", without PlatformResource, gives the same verdicts for the environments. It was not used, because statement 0033 implies that a CollectiveLabBudget pays for PlatformResources in LAB that have no WorkloadBudget. The rule draws no arrow. It also excludes a PlatformService, by Claude's reading; the reasoner of this repo answers Unknown there.

## Proposed UATs

Verdicts from the offline reasoner. "–": cannot be said in that alternative.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | A PlatformDepartment can allocate a CollectiveLabBudget. | False | False | False |
| 2 | A CollectiveLabBudget can be a WorkloadBudget. | False | False | False |
| 3 | A CollectiveLabBudget pays for LAB. | Unknown | True | True |
| 4 | A PlatformTeam can share a CollectiveLabBudget. | – | False | False |
| 5 | Every WorkloadBudget is a Budget. | – | – | True |
| 6 | A CollectiveLabBudget pays for PRD. | Unknown | Unknown | Unknown |

After the refinement, UAT 6 is False in C. Picked: 1, 3, 5 and 6 (as False).

## Decision

Alternative C with UATs 1, 3, 5 and 6, and the added rule that LAB is the only Environment it pays for, so that UAT 6 is False. Approved on 2026-12-08; no other reason was given.

## Result

- Added the classes `:Budget` and `:CollectiveLabBudget` and the relation `:sharedBy`, all at level 3 and CONFIRMED.
- Added the rules that a CollectiveLabBudget is allocated by exactly one ProductDepartment and by nothing else, is shared only by ProductTeams, pays for LAB, and otherwise pays only for PlatformResources.
- Changed `:WorkloadBudget` (statement 0033): it is a kind of `:Budget` and never a CollectiveLabBudget.
- Changed the disjointness list of statement 0004: `:Budget` takes the place of `:WorkloadBudget`, which stays separate from the other kinds as a Budget.
- Added [uat-statement-0034-collective-lab-budget.yaml](../UAT/uat-statement-0034-collective-lab-budget.yaml): `S1-platform-department-allocates`, `S2-pays-for-lab`, `S3-workload-budget-is-budget`, `S4-pays-for-prd`.
- "Quarterly" and that all ProductTeams of the department share it are in the definition only.
- The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term CollectiveLabBudget be modelled? To change a definition, the level (now 3) or the statement itself, type it under Other.
**Options offered:** C. B plus general Budget (Recommended) / B. Allocated, shared, pays for / A. Only who allocates it
**A:** C. B plus general Budget (Recommended)

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which UATs for CollectiveLabBudget should be added? 3 and 4 need model B or C.
**Options offered:** 1. PlatformDepartment / 2. Is a WorkloadBudget / 3. Pays for LAB / 4. PlatformTeam shares
**A:** 1. PlatformDepartment, 3. Pays for LAB

### 2026-12-08 · Q3
**Q:** [define-term · UATs] And which of these UATs for CollectiveLabBudget? 5 needs model C, 6 works with every model.
**Options offered:** 5. WorkloadBudget is a Budget / 6. Pays for PRD
**A:** 5. WorkloadBudget is a Budget, A CollectiveLabBudget pays for PRD: must be FALSE

### 2026-12-08 · Q4
**Q:** [define-term · approval] Statement 0034 added CollectiveLabBudget and the general term Budget (WorkloadBudget is now a Budget too), the relation "shared by", and 4 UAT items. A CollectiveLabBudget is allocated by exactly one ProductDepartment, shared only by ProductTeams, and pays for LAB but not for DEV, ACC or PRD; paying for PlatformResources stays possible. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
