# 0024 · Productionization

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term Productionization "The go-live process. The PlatformResource is reviewed, approved and promoted step-by-step across the environments: LAB, DEV, ACC, PRD"

## Refinements

### 2026-12-08

> A class, plus the relation from PlatformResource to Productionization: "promoted by"

Given as the answer to Q1. Read as alternative B with the relation in the other direction; the description of the term stays as it is.

## Conflicts

None found. The ontology has no such term, synonym or process. `:PlatformResource` (statement 0004) and the four environments (statement 0002) are reused. Statement 0018 (every PlatformResource is created in LAB, and only there) fits: LAB is where the promotion starts, and being promoted to PRD is not being created there (own reading).

ACME v4.0 has the same term with the same definition, at level 2. There it is a class with three promotion steps and three approvals.

## Alternatives

In all three: a class, because each PlatformResource that goes live has its own Productionization; label "Productionization", synonym "go-live process", the user's description as the definition, level 2. Also in all three, and not in the description: nothing is both a Productionization and a Team, PlatformResource, PlatformService or Environment (added to the existing disjointness list). All were tried on a copy: they parse, cause no inconsistency and pass all existing UATs.

**A. Only the term.**

```turtle
:Productionization a owl:Class .
```

Follows: only that it is none of the four other kinds. Diagram: a box without arrows. Cost: what is promoted, and along which path, is only in the definition text.

**B. With what it promotes (recommended).** A plus one relation.

```turtle
:promotes a owl:ObjectProperty ;
    rdfs:domain :Productionization ;
    rdfs:range :PlatformResource ;
    :level 2 .
```

Follows: whatever a Productionization promotes is a PlatformResource; it cannot promote a Team. Diagram: an arrow "promotes" to PlatformResource. Cost: "promotes" can then only be said of a Productionization, not of a person or a team. The order of the environments, the reviews and the approvals are only in the definition text.

**C. B with the path.** The order of the environments as facts, with one next environment at most.

```turtle
:nextEnvironment a owl:ObjectProperty , owl:FunctionalProperty ; :level 2 .
:LAB :nextEnvironment :DEV .
:DEV :nextEnvironment :ACC .
:ACC :nextEnvironment :PRD .
```

Follows: also, PRD is not the next environment after LAB. Diagram: also three facts between environments, which are columns of the platform grid. Cost: one more relation; the order belongs to the environments, not to one Productionization. Reviews and approvals are still only in the definition text.

Not offered: steps and approvals as classes of their own, as in v4.0. That is at least two more concepts whose definitions the description does not give; they can follow as their own terms.

**Recommended: B.** It connects the term to what it is about with one relation; the path, reviews and approvals can follow one by one.

**D. B with "promoted by" (from the refinement).** The relation runs from the PlatformResource to its Productionization.

```turtle
:promotedBy a owl:ObjectProperty ;
    rdfs:domain :PlatformResource ;
    rdfs:range :Productionization ;
    :level 2 .
```

Follows: whatever is promoted by something is a PlatformResource, and what promotes it is a Productionization. Not every PlatformResource has to be promoted. Diagram: an arrow "promoted by" from PlatformResource to Productionization. Cost: "promoted by" cannot be said of a person or a team.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run. "–": the relation does not exist in that alternative.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | Question: What is Productionization? | – | – | – |
| 2 | A Productionization is a PlatformResource. | False | False | False |
| 3 | Whatever a Productionization promotes is a PlatformResource. | – | True | True |
| 4 | A Productionization can promote a Team. | – | False | False |
| 5 | PRD is the next environment after LAB. | – | – | False |

With D, UAT 3 reads "Whatever is promoted by a Productionization is a PlatformResource.": True.

## Decision

Alternative D (the user's own: B with "promoted by" from PlatformResource to Productionization) with UATs 1 and 3. Approved on 2026-12-08; no reason was given.

## Result

- Added the class `:Productionization` with the synonym "go-live process". Level 2, CONFIRMED.
- Added the relation `:promotedBy` ("promoted by"), with the domain `:PlatformResource` and the range `:Productionization`. Level 2, CONFIRMED.
- Changed the disjointness list of statement 0004: `:Productionization` joins `:Team`, `:PlatformResource`, `:PlatformService` and `:Environment`.
- Added [uat-statement-0024-productionization.yaml](../UAT/uat-statement-0024-productionization.yaml): `Q1-what-is-productionization`, `S1-promoted-is-a-resource`.
- Reviews, approvals and the order of the environments are in the definition only.
- Diagram: new box and new arrow "promoted by" from PlatformResource, from level 2. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term Productionization (the go-live process of a PlatformResource) be modelled? To change the name, description, synonym or level (now 2), type it under Other.
**Options offered:** B. With what it promotes (Recommended) / A. Only the term / C. B plus the path
**A:** A class, plus the relation from PlatformResource to Productionization: "promoted by"

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which UATs for Productionization should be added? 3 and 4 need model B or C. For UAT 5 "PRD is the next environment after LAB" (False), which needs C, type 5 under Other.
**Options offered:** 1. What is it? / 2. Is a PlatformResource / 3. What it promotes / 4. Promotes a Team
**A:** 1. What is it?, 3. What it promotes

### 2026-12-08 · Q3
**Q:** [define-term · approval] Statement 0024 added the concept Productionization (level 2, synonym "go-live process"), the relation PlatformResource "promoted by" Productionization, the rule that a Productionization is never a Team, PlatformResource, PlatformService or Environment, and 2 UATs. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
