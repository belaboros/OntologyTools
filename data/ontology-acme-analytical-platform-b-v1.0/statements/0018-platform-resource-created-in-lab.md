# 0018 · PlatformResource created in LAB

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-relation PlatformResource "created in" LAB

## Refinements

None.

## Conflicts

None found. `:PlatformResource` (statement 0004) and `:LAB` (statement 0002) are reused. `:creates` (statement 0004) says who creates a PlatformResource, not where, so "created in" is a new relation. Both alternatives were tried on a copy: they parse, cause no inconsistency and pass all existing UATs.

## Alternatives

The answers Q1–Q3 give: every PlatformResource is created in LAB, in one Environment only, and "created in" is used only from a PlatformResource to an Environment. Two models are left. They conclude the same today (checked with the reasoner) and differ in the diagram and in what stays if the LAB rule is ever dropped. Labels, definitions and `:status` are left out.

**A. Environment named as the target (recommended).**

```turtle
:createdIn a owl:ObjectProperty , owl:FunctionalProperty ;
    rdfs:domain :PlatformResource ;
    rdfs:range :Environment ;
    :level 1 .
:PlatformResource rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :createdIn ; owl:hasValue :LAB ; :level 1 ] .
```

Arrows: PlatformResource → LAB "created in value" and PlatformResource → Environment "created in". Cost: the second arrow.

**B. Only the LAB rule.** Like A without `rdfs:range :Environment`. That the target is an Environment follows, because it can only be LAB.

Arrow: only PlatformResource → LAB "created in value". Cost: if the LAB rule is dropped later, nothing says any more that the target is an Environment.

Recommended: A, because it states the answer to Q3 directly and does not depend on the LAB rule.

## Proposed UATs

Verdicts from the offline reasoner, the same for A and B.

| # | UAT | Expected | A | B |
|---|-----|----------|---|---|
| 1 | Question: Where is a PlatformResource created? (offline: the terms exist) | LAB | pass | pass |
| 2 | Every PlatformResource is created in LAB. | True | True | True |
| 3 | A Dashboard is created in LAB. | True | True | True |
| 4 | A PlatformResource can be created in PRD. | False | False | False |
| 5 | A Team can be created in LAB. | False | False | False |
| 6 | A ProductTeam that creates a PlatformResource uses LAB. | Unknown | Unknown | Unknown |

## Decision

Alternative B (only the LAB rule) with UATs 1, 2, 3 and 4. Approved on 2026-12-08; no reason was given.

## Result

- Added the relation `:createdIn` ("created in"), functional, with the domain `:PlatformResource` and no range, at level 1.
- Added the rule: every PlatformResource is created in LAB (`owl:hasValue :LAB`, with `:level 1` on the restriction).
- Added [uat-statement-0018-platform-resource-created-in-lab.yaml](../UAT/uat-statement-0018-platform-resource-created-in-lab.yaml): `Q1-where-created`, `S1-created-in-lab`, `S2-dashboard-created-in-lab`, `S3-created-in-prd`.
- Diagram: new arrow "created in value" from PlatformResource to LAB, from level 1. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-relation · every or can] Is every PlatformResource created in LAB, or can it be created there? Example: you hear of a new dashboard "Sales Overview" and nothing else about it.
**Options offered:** Every one / It can be
**A:** Every one

### 2026-12-08 · Q2
**Q:** [define-relation · how many environments] Can one PlatformResource be created in more than one environment? Example: "Sales Overview" is created in LAB; can it also be created in PRD? (Moving it to PRD later is something else than creating it there.)
**Options offered:** Only one / Several possible
**A:** Only one

### 2026-12-08 · Q3
**Q:** [define-relation · what else] May "created in" also be used for things other than a PlatformResource and an environment? Example: a Team created in a department, or a budget created in a year.
**Options offered:** Only these / Keep it open
**A:** Only these

### 2026-12-08 · Q4
**Q:** [define-relation · modelling alternative] How should PlatformResource "created in" LAB be modelled? Both say: every PlatformResource is created in LAB and nowhere else. To change the relation, type it under Other.
**Options offered:** A. Environment as target (Recommended) / B. Only the LAB rule
**A:** B. Only the LAB rule

### 2026-12-08 · Q5
**Q:** [define-relation · UATs 1–3] Which of these UATs for PlatformResource "created in" LAB do you want to keep?
**Options offered:** 1. Where is it created? / 2. Every one in LAB / 3. Dashboard in LAB
**A:** 1. Where is it created?, 2. Every one in LAB, 3. Dashboard in LAB

### 2026-12-08 · Q6
**Q:** [define-relation · UATs 4–6] And which of these?
**Options offered:** 4. Created in PRD / 5. Team created in LAB / 6. Creator uses LAB
**A:** 4. Created in PRD

### 2026-12-08 · Q7
**Q:** [define-relation · approval] Approve the new relation PlatformResource "created in" LAB (every PlatformResource is created in LAB and nowhere else; one new arrow to LAB; 4 new UATs, all UATs pass)? To change the relation, type the new wording under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
