# 0026 · Promotions go from one environment to the next

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-relation LAB_to_DEV from LAB
> /define-relation LAB_to_DEV to DEV
>
> /define-relation DEV_to_ACC from DEV
> /define-relation DEV_to_ACC to ACC
>
> /define-relation ACC_to_PRD from ACC
> /define-relation ACC_to_PRD to PRD

Given in one message. Kept together: two relations, "from" and "to", each used by the three promotions of statement 0025.

## Refinements

None.

## Conflicts

None found. The ontology has no relation "from" or "to", in either direction. All ends exist: the three promotions (statement 0025) and the four environments (statement 0002). The relations say what the definitions of statement 0025 already say in words.

No questions were asked before modelling: those definitions answer "every or can" (every LAB_to_DEV is from the LAB to the DEV environment) and "how many" (one start, one target). Who else may have the relations is the difference between the alternatives.

## Alternatives

In both: two relations, `:fromEnvironment` (label "from") and `:toEnvironment` (label "to"), level 2, each with at most one value, and for each promotion the rule that every one of them has its two environments. Both were tried on a copy: they parse, cause no inconsistency and pass all existing UATs. In both, six new arrows in the diagram from level 2: LAB_to_DEV "from" LAB and "to" DEV, DEV_to_ACC "from" DEV and "to" ACC, ACC_to_PRD "from" ACC and "to" PRD.

**A. Open for others (recommended).**

```turtle
:fromEnvironment a owl:ObjectProperty , owl:FunctionalProperty .
:toEnvironment a owl:ObjectProperty , owl:FunctionalProperty .
:LAB_to_DEV rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :fromEnvironment ; owl:hasValue :LAB ; :level 2 ] ,
    [ a owl:Restriction ; owl:onProperty :toEnvironment ; owl:hasValue :DEV ; :level 2 ] .
# the same for :DEV_to_ACC and :ACC_to_PRD
```

Follows: each promotion has its two environments and no others. Nothing is concluded about other things that have a "from" or "to". Cost: a wrong use, such as a Dashboard "from" LAB, is not noticed.

**B. Only for these three.** A plus a domain on both relations.

```turtle
rdfs:domain [ a owl:Class ; owl:unionOf ( :LAB_to_DEV :DEV_to_ACC :ACC_to_PRD ) ] ;
```

Follows: also, whatever has a "from" or "to" is one of the three promotions, so whatever goes from LAB is a LAB_to_DEV. A Dashboard "from" LAB is a contradiction. Cost: another kind of promotion, such as a rollback from PRD to ACC, cannot use the relations until the domain is widened.

**Recommended: A.** It adds exactly the six connections given. B also claims that no other promotions exist, which was not said; it can be added later.

Not offered: without "at most one". A DEV_to_ACC to PRD would then not be a contradiction, against the definitions.

No range in either: that the environments are Environments is known already, and a range would not be needed for the arrows.

## Proposed UATs

Verdicts from the offline reasoner.

| # | UAT | A | B |
|---|-----|---|---|
| 1 | A LAB_to_DEV goes from LAB to DEV; the same for DEV_to_ACC and ACC_to_PRD (three items). | True | True |
| 2 | A DEV_to_ACC can lead to PRD. | False | False |
| 3 | A Dashboard can have the relation "from" to LAB. | Unknown | False |
| 4 | Whatever goes from LAB is a LAB_to_DEV. | Unknown | True |

## Decision

Alternative A with UATs 1 and 2. Approved on 2026-12-08; no reason was given.

## Result

- Added the relations `:fromEnvironment` ("from") and `:toEnvironment` ("to"), both functional, without domain and range. Level 2, CONFIRMED.
- Added two rules each to `:LAB_to_DEV` (from LAB, to DEV), `:DEV_to_ACC` (from DEV, to ACC) and `:ACC_to_PRD` (from ACC, to PRD).
- Added [uat-statement-0026-promotion-from-to.yaml](../UAT/uat-statement-0026-promotion-from-to.yaml): `S1-lab-to-dev-path`, `S2-dev-to-acc-path`, `S3-acc-to-prd-path`, `S4-dev-to-acc-to-prd`.
- Diagram: six new arrows from the promotions to the environments, from level 2. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-relation · modelling alternative] How should the relations "from" and "to" between the promotions (LAB_to_DEV, DEV_to_ACC, ACC_to_PRD) and their environments be modelled? Both options draw the same six arrows. To change a label, the level (now 2) or the statement itself, type it under Other.
**Options offered:** A. Open for others (Recommended) / B. Only for these three
**A:** A. Open for others (Recommended)

### 2026-12-08 · Q2
**Q:** [define-relation · UATs] Which UATs for the relations "from" and "to" of the promotions should be added? All fit both models; 3 and 4 get the expected answer of the model you pick. For none, type it under Other.
**Options offered:** 1. The three paths / 2. DEV_to_ACC to PRD / 3. Dashboard from LAB / 4. From LAB
**A:** 1. The three paths, 2. DEV_to_ACC to PRD

### 2026-12-08 · Q3
**Q:** [define-relation · approval] Statement 0026 added the relations "from" and "to" (level 2, at most one of each), the rules that every LAB_to_DEV goes from LAB to DEV, every DEV_to_ACC from DEV to ACC and every ACC_to_PRD from ACC to PRD, six arrows in the diagram, and 4 UAT items. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
