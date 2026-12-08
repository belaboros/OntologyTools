# 0029 · The next step of a promotion

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-relation LAB_to_DEV "next step" DEV_to_ACC
> /define-relation DEV_to_ACC "next step" ACC_to_PRD

Given in one message. Kept together: one relation, "next step", that puts the three promotions of statement 0025 in order.

## Refinements

None.

## Conflicts

None found. The ontology has no relation "next step", in either direction, and no more general one. All ends exist (statement 0025). The order fits "from" and "to" (statement 0026): each promotion starts in the environment where the previous one ends.

## Alternatives

The answers Q1 to Q3 leave one open point: whether ACC_to_PRD is the last step. In both: the relation `:nextStep` (label "next step"), level 2, at most one value, and the rules "only DEV_to_ACC after LAB_to_DEV" and "only ACC_to_PRD after DEV_to_ACC". Both were tried on a copy: they parse, cause no inconsistency and pass all existing UATs. In both, two new arrows from level 2, labelled "next step only": LAB_to_DEV to DEV_to_ACC, and DEV_to_ACC to ACC_to_PRD.

**A. The order as given (recommended).**

```turtle
:nextStep a owl:ObjectProperty , owl:FunctionalProperty .
:LAB_to_DEV rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :nextStep ; owl:allValuesFrom :DEV_to_ACC ] .
:DEV_to_ACC rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :nextStep ; owl:allValuesFrom :ACC_to_PRD ] .
```

Follows: what comes after a LAB_to_DEV is a DEV_to_ACC, and after that an ACC_to_PRD; skipping or repeating a step is a contradiction. Stays open: whether something comes after ACC_to_PRD. Cost: "at most one" holds for everything that uses "next step", so steps in parallel cannot be said with it.

**B. A, and ACC_to_PRD is the last step.**

```turtle
:ACC_to_PRD rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :nextStep ; owl:allValuesFrom owl:Nothing ; :level 2 ] .
```

Follows: also, a next step after ACC_to_PRD is a contradiction. The `:level` on the rule keeps a box "Nothing" out of the diagram. Cost: a later step after go-live, such as a decommissioning, needs this rule removed first.

**Recommended: A.** It adds exactly the two connections given. B also claims that the path ends at PRD, which was not said; it can be added later.

Not offered:

- A domain and range. Other things, such as approvals, may get a next step later, as for "from" and "to" (statement 0026).
- The next step derived from "to" and "from", as in ACME v4.0 (a property chain). OWL 2 DL does not allow it together with "at most one" (Q3).

## Proposed UATs

Verdicts from the offline reasoner.

| # | UAT | A | B |
|---|-----|---|---|
| 1 | The next step after a LAB_to_DEV is a DEV_to_ACC, and after a DEV_to_ACC an ACC_to_PRD (two items). | True | True |
| 2 | An ACC_to_PRD can be the next step of a LAB_to_DEV. | False | False |
| 3 | One LAB_to_DEV can have two different next steps. | False | False |
| 4 | Every LAB_to_DEV has a DEV_to_ACC as its next step. | Unknown | Unknown |
| 5 | An ACC_to_PRD can have a next step. | Unknown | False |

## Decision

Alternative B with UATs 1 and 5. Approved on 2026-12-08; no reason was given.

## Result

- Added the relation `:nextStep` ("next step"), functional, without domain and range. Level 2, CONFIRMED.
- Added one rule each to `:LAB_to_DEV` (only DEV_to_ACC next), `:DEV_to_ACC` (only ACC_to_PRD next) and `:ACC_to_PRD` (nothing next).
- Added [uat-statement-0029-promotion-next-step.yaml](../UAT/uat-statement-0029-promotion-next-step.yaml): `S1-after-lab-to-dev`, `S2-after-dev-to-acc`, `S3-after-acc-to-prd`.
- Diagram: two new arrows "next step only", LAB_to_DEV to DEV_to_ACC and DEV_to_ACC to ACC_to_PRD, from level 2. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-relation · every or can] Does every LAB_to_DEV promotion have a DEV_to_ACC as its next step, or can it end there? Example: a sales Dashboard is promoted to DEV and then the initiative is stopped. The answer applies to DEV_to_ACC and ACC_to_PRD in the same way.
**Options offered:** Can end there / Every one has it
**A:** Can end there

### 2026-12-08 · Q2
**Q:** [define-relation · only or also others] If a LAB_to_DEV promotion has a next step, is that always a DEV_to_ACC, or can it be something else? Example: after LAB_to_DEV, the next step is a second LAB_to_DEV with a corrected version, or directly an ACC_to_PRD. The answer applies to DEV_to_ACC in the same way.
**Options offered:** Only this kind / Others are possible
**A:** Only this kind

### 2026-12-08 · Q3
**Q:** [define-relation · how many] How many next steps can one promotion have? Example: one LAB_to_DEV of a sales Dashboard is followed by a DEV_to_ACC that fails, and later by a second DEV_to_ACC attempt.
**Options offered:** At most one / Several are possible
**A:** At most one

### 2026-12-08 · Q4
**Q:** [define-relation · modelling alternative] How should "next step" between the promotions LAB_to_DEV, DEV_to_ACC and ACC_to_PRD be modelled? Both options draw the same two arrows. To change the label, the level (now 2) or the statement itself, type it under Other.
**Options offered:** A. The order as given (Recommended) / B. ACC_to_PRD is the last
**A:** B. ACC_to_PRD is the last

### 2026-12-08 · Q5
**Q:** [define-relation · UATs 1-3] Which of these UATs for "next step" should be added? All fit both models. For none, type it under Other.
**Options offered:** 1. The order / 2. Skipping a step / 3. Two next steps
**A:** 1. The order

### 2026-12-08 · Q6
**Q:** [define-relation · UATs 4-5] And which of these UATs for "next step" should be added? 5 gets the expected answer of the model you pick. For none, type it under Other.
**Options offered:** 4. Always a next step / 5. After ACC_to_PRD
**A:** 5. After ACC_to_PRD

### 2026-12-08 · Q7
**Q:** [define-relation · approval] Statement 0029 added the relation "next step" (level 2, at most one), the rules that only a DEV_to_ACC follows a LAB_to_DEV, only an ACC_to_PRD follows a DEV_to_ACC and nothing follows an ACC_to_PRD, two arrows labelled "next step only", and 3 UAT items. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
