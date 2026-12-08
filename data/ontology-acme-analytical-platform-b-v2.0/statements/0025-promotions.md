# 0025 · LAB_to_DEV, DEV_to_ACC and ACC_to_PRD

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term "LAB_to_DEV" "Promotion of a PlatformResource from the LAB to the DEV environment."
>
> /define-term "DEV_to_ACC" "Promotion of a PlatformResource from the DEV to the ACC environment."
>
> /define-term "ACC_to_PRD" "Promotion of a PlatformResource from the ACC to the PRD environment."

Given in one message. Kept together: three legs of one path, with the same modelling choice.

## Refinements

None.

## Conflicts

None found. The ontology has none of the three terms and no synonym. `:PlatformResource` (statement 0004), the four environments (statement 0002) and the path in the definition of `:Productionization` (statement 0024) fit. `:promotedBy` (statement 0024) leads to a Productionization, not to one of these promotions, so it is not reused.

ACME v4.0 has the same three terms with the same definitions, as classes at level 2, with a from and a to environment.

## Alternatives

In all three: the names as labels, the user's descriptions as definitions, level 2. Also in all three, and not in the descriptions: the three exclude each other, and none of them is a Team, PlatformResource, PlatformService, Environment or Productionization. All were tried on a copy: they parse, cause no inconsistency and pass all existing UATs.

**A. Only the terms.** Three separate classes, added to the disjointness list of statement 0004.

```turtle
:LAB_to_DEV a owl:Class .   # the same for :DEV_to_ACC and :ACC_to_PRD
```

Follows: only what they are not. Diagram: three boxes without arrows. Cost: from where to where is only in the definition text and the name.

**B. Three kinds of Promotion, with from and to (recommended).** A shared class and two relations, each with at most one value.

```turtle
:Promotion a owl:Class .
:fromEnvironment a owl:ObjectProperty , owl:FunctionalProperty ; rdfs:domain :Promotion .   # label "from"
:toEnvironment a owl:ObjectProperty , owl:FunctionalProperty ; rdfs:domain :Promotion .     # label "to"
:LAB_to_DEV a owl:Class ; rdfs:subClassOf :Promotion ,
    [ a owl:Restriction ; owl:onProperty :fromEnvironment ; owl:hasValue :LAB ; :level 2 ] ,
    [ a owl:Restriction ; owl:onProperty :toEnvironment ; owl:hasValue :DEV ; :level 2 ] .
# the same for :DEV_to_ACC and :ACC_to_PRD
```

Follows: every LAB_to_DEV goes from LAB to DEV and nowhere else; the three exclude each other because their environments differ. Stays open: whether other promotions exist, such as LAB directly to PRD. Diagram: four boxes, three subclass arrows and six arrows "from" and "to". Cost: one concept and two relations more.

**C. Three fixed, named steps.** `:Promotion` is a closed list of three individuals, modelled like the environments, with from and to as facts.

```turtle
:Promotion a owl:Class ; owl:equivalentClass [ a owl:Class ; owl:oneOf ( :LAB_to_DEV :DEV_to_ACC :ACC_to_PRD ) ] .
:LAB_to_DEV a owl:NamedIndividual , :Promotion ; :fromEnvironment :LAB ; :toEnvironment :DEV .
# the same for :DEV_to_ACC and :ACC_to_PRD
```

Follows: the same paths, and there are no other promotions. Diagram: the same boxes and six arrows. Cost: there is one LAB_to_DEV for all PlatformResources, so the date, the approval or the result of one resource's promotion cannot be attached to it.

**Recommended: B.** "Promotion of a PlatformResource" reads as something that happens to each resource, like Productionization, and B puts everything the description says about the path into the model.

Not offered: the connection to Productionization (steps), to PlatformResource, and the order of the three. The descriptions name the PlatformResource but no relation to it; `/define-relation` can add these.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run. "–": cannot be said in that alternative.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | Question: Which promotions bring a PlatformResource from LAB to PRD? | – | – | – |
| 2 | A LAB_to_DEV goes from LAB to DEV. | – | True | True |
| 3 | A DEV_to_ACC can lead to PRD. | – | False | False |
| 4 | One promotion can be both a LAB_to_DEV and an ACC_to_PRD. | False | False | False |
| 5 | A LAB_to_DEV is a Productionization. | False | False | False |
| 6 | A Promotion can go from LAB directly to PRD. | – | Unknown | Unknown |

UAT 6 with C: by own reading the closed list rules it out, but this reasoner does not go through the list case by case.

## Decision

Alternative A, without UATs. Approved on 2026-12-08; no reason was given. UAT 2 was picked too, but it needs the relations of B or C; the user will add UATs later.

## Result

- Added the classes `:LAB_to_DEV`, `:DEV_to_ACC` and `:ACC_to_PRD`. Level 2, CONFIRMED.
- Changed the disjointness list of statement 0004: the three join `:Team`, `:PlatformResource`, `:PlatformService`, `:Environment` and `:Productionization`.
- No UATs added.
- The from and to environments are in the definitions only.
- Diagram: three new boxes without arrows, from level 2. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should LAB_to_DEV, DEV_to_ACC and ACC_to_PRD (promotions of a PlatformResource between environments) be modelled? To change a name, description or level (now 2), or the statement itself, type it under Other.
**Options offered:** B. Kinds of Promotion (Recommended) / A. Only the terms / C. Three fixed steps
**A:** A. Only the terms

### 2026-12-08 · Q2
**Q:** [define-term · UATs 1-3] Which of these UATs for the three promotions should be added? 2 and 3 need model B or C.
**Options offered:** 1. Which promotions? / 2. LAB_to_DEV path / 3. DEV_to_ACC to PRD
**A:** 2. LAB_to_DEV path

### 2026-12-08 · Q3
**Q:** [define-term · UATs 4-6] And which of these UATs for the three promotions should be added? 6 needs model B or C.
**Options offered:** 4. Two at once / 5. Is a Productionization / 6. LAB directly to PRD
**A:** later I will add UATs.

### 2026-12-08 · Q4
**Q:** [define-term · approval] Statement 0025 added the concepts LAB_to_DEV, DEV_to_ACC and ACC_to_PRD (level 2, no arrows) and the rule that they exclude each other and the five existing kinds. UAT 2 "A LAB_to_DEV goes from LAB to DEV", which you picked, cannot be checked with model A, so no UAT was added. All existing UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve without UATs / Switch to B with UAT 2 / Pick another alternative / Withdraw
**A:** Approve without UATs
