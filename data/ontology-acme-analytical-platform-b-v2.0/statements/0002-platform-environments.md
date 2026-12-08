# 0002 · The platform consists of environments

- **Date:** 2026-12-07
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> The AcmeAnalyticalPlatform consists of environments: LAB, DEV, ACC and PRD.

Given in one message together with statement 0003.

## Refinements

None.

## Conflicts

None found. `:AcmeAnalyticalPlatform` exists (statement 0001) and is reused. Statement 0003 uses the same relation "consists of" for PlatformServices, so this statement must not be modelled as "consists only of environments".

## Alternatives

Labels, definitions, `:level 1` and `:status` are left out of the sketches. All four were tried on a copy: they parse, cause no inconsistency and pass the UATs of statement 0001.

All four add the general relation `:consistsOf` and its reverse `:partOf`, and the class `:Environment`.

**A. Open list.** LAB, DEV, ACC and PRD are four different, concrete environments. There may be more.

```turtle
:consistsOf a owl:ObjectProperty ; owl:inverseOf :partOf .
:partOf a owl:ObjectProperty .
:Environment a owl:Class .
:LAB a owl:NamedIndividual , :Environment .   # the same for :DEV, :ACC, :PRD
[] a owl:AllDifferent ; owl:distinctMembers ( :LAB :DEV :ACC :PRD ) .
:AcmeAnalyticalPlatform :consistsOf :LAB , :DEV , :ACC , :PRD .
```

Follows: each one is part of the platform; LAB is not PRD. Open: a fifth environment. Cost: "these four and no others" is not said.

**B. Closed list (recommended).** Like A, and these four are all the environments there are.

```turtle
:Environment owl:equivalentClass [ a owl:Class ; owl:oneOf ( :LAB :DEV :ACC :PRD ) ] .   # added to A
```

Follows: also, a fifth environment is a contradiction. Cost: adding an environment later means changing this list, and is a breaking change if UAT 5 is kept.

**C. Own relation for environments.** Like A, with the more specific relation `:hasEnvironment`, a kind of `:consistsOf`.

```turtle
:hasEnvironment a owl:ObjectProperty ; rdfs:subPropertyOf :consistsOf ; rdfs:range :Environment .
:AcmeAnalyticalPlatform :hasEnvironment :LAB , :DEV , :ACC , :PRD .   # instead of :consistsOf
```

Follows: also, whatever the platform "has as environment" is an Environment. Cost: one more relation per kind of part (`:hasPlatformService` would come next).

**D. LAB, DEV, ACC and PRD are kinds.** There can be several LABs, for example one per department. The platform consists of at least one of each.

```turtle
:LAB a owl:Class ; rdfs:subClassOf :Environment .   # the same for :DEV, :ACC, :PRD
[] a owl:AllDisjointClasses ; owl:members ( :LAB :DEV :ACC :PRD ) .
:AcmeAnalyticalPlatform a [ a owl:Restriction ; owl:onProperty :consistsOf ; owl:someValuesFrom :LAB ] .   # one per kind
```

Follows: nothing is both a LAB and a PRD. Cost: heavier; no concrete LAB to link other things to.

**Recommended: B.** The statement names four concrete environments as a finished list, and the general relation also serves statement 0003.

## Proposed UATs

Verdicts from the offline reasoner. UATs 2–4 are about concrete environments, so they would be reworded for D.

| # | UAT | A | B | C | D |
|---|-----|---|---|---|---|
| 1 | Question: Which environments does the AcmeAnalyticalPlatform consist of? (offline: the terms exist) | pass | pass | pass | pass |
| 2 | The AcmeAnalyticalPlatform consists of LAB, DEV, ACC and PRD. | True | True | True | Unknown |
| 3 | LAB is part of the AcmeAnalyticalPlatform. | True | True | True | Unknown |
| 4 | LAB and PRD are the same environment. | False | False | False | Unknown |
| 5 | There is a fifth Environment, different from LAB, DEV, ACC and PRD. | Unknown | False | Unknown | Unknown |
| 6 | Everything the AcmeAnalyticalPlatform consists of is an Environment. | Unknown | Unknown | Unknown | Unknown |

## Decision

Alternative B (closed list), with UATs 1, 2 and 3 ("UATs 1-3 are enough"). Approved on 2026-12-07, at level 1.

## Result

- Added the class `:Environment`, defined as exactly `:LAB`, `:DEV`, `:ACC` and `:PRD`; the four individuals, all different; the relations `:consistsOf` and `:partOf` (inverse of each other). All level 1, CONFIRMED.
- Added the facts `:AcmeAnalyticalPlatform :consistsOf :LAB , :DEV , :ACC , :PRD`.
- Added [uat-statement-0002-platform-environments.yaml](../UAT/uat-statement-0002-platform-environments.yaml): `Q1-which-environments`, `S1-consists-of-the-four`, `S2-lab-is-part-of-the-platform`. No UAT checks that the list is closed.

## Q&A log

### 2026-12-07 · Q1
**Q:** [add-statement · modelling alternative] Statement 0002: how should "The AcmeAnalyticalPlatform consists of environments: LAB, DEV, ACC and PRD" be modelled? To change the statement or its level, type it under Other.
**Options offered:** B. Closed list (Recommended) / A. Open list / C. Own relation / D. They are kinds
**A:** B. Closed list (Recommended)

### 2026-12-07 · Q2
**Q:** [add-statement · UATs, part 1] Statement 0002: which of these UATs should be added?
**Options offered:** 1. Which environments? / 2. Consists of the four / 3. LAB is part of it
**A:** 1. Which environments?, 2. Consists of the four, 3. LAB is part of it

### 2026-12-07 · Q3
**Q:** [add-statement · UATs, part 2] Statement 0002: which of these UATs should be added?
**Options offered:** 4. LAB is PRD / 5. A fifth Environment / 6. Only environments
**A:** UATs 1-3 are enough

### 2026-12-07 · Q4
**Q:** [add-statement · approval] Statement 0002 added the class Environment (exactly LAB, DEV, ACC and PRD), the relations consistsOf and partOf, and 3 UATs, all at level 1. All UATs pass offline. Do you approve? For a new wording, other definitions or another level, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
