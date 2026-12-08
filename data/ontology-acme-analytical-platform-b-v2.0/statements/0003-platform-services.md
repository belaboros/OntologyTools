# 0003 · The platform consists of PlatformServices

- **Date:** 2026-12-07
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> The AcmeAnalyticalPlatform consists of PlatformServices: PS-A, PS-B, PS-C.

Given in one message together with statement 0002.

## Refinements

None.

## Conflicts

None found. `:AcmeAnalyticalPlatform` (statement 0001), `:consistsOf` and `:partOf` (statement 0002) are reused. Statement 0002 closed the list of environments, not the list of parts, so PlatformServices can be parts too.

## Alternatives

Labels, definitions, `:level 1` and `:status` are left out of the sketches. All four were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001 and 0002.

**A. Open list.** PS-A, PS-B and PS-C are three different, concrete services. There may be more.

```turtle
:PlatformService a owl:Class .
:PS-A a owl:NamedIndividual , :PlatformService .   # the same for :PS-B, :PS-C
[] a owl:AllDifferent ; owl:distinctMembers ( :PS-A :PS-B :PS-C ) .
:AcmeAnalyticalPlatform :consistsOf :PS-A , :PS-B , :PS-C .
```

Follows: each one is part of the platform. Cost: nothing says that a service is not an environment.

**B. Closed list.** Like A, and these three are all the services there are (the pattern picked for the environments).

```turtle
:PlatformService owl:equivalentClass [ a owl:Class ; owl:oneOf ( :PS-A :PS-B :PS-C ) ] .   # added to A
```

Follows: also, a fourth service is a contradiction. Cost: every new service means changing this list.

**C. Open list, separate from environments (recommended).** Like A, and nothing is both a PlatformService and an Environment.

```turtle
:PlatformService owl:disjointWith :Environment .   # added to A
```

Follows: also, PS-A is not an environment. Cost: one rule the statement does not say in words.

**D. PS-A, PS-B and PS-C are kinds.** There can be several running copies of PS-A, for example one per environment. The platform consists of at least one of each.

```turtle
:PS-A a owl:Class ; rdfs:subClassOf :PlatformService .   # the same for :PS-B, :PS-C
:AcmeAnalyticalPlatform a [ a owl:Restriction ; owl:onProperty :consistsOf ; owl:someValuesFrom :PS-A ] .   # one per kind
```

Follows: every copy of PS-A is a PlatformService. Cost: heavier; no concrete PS-A to link other things to.

**Recommended: C.** Services are likely to be added over time, so the list stays open, and the two kinds of parts cannot be mixed up.

## Proposed UATs

Verdicts from the offline reasoner. UATs 2–4 and 6 are about concrete services, so they would be reworded for D.

| # | UAT | A | B | C | D |
|---|-----|---|---|---|---|
| 1 | Question: Which PlatformServices does the AcmeAnalyticalPlatform consist of? (offline: the terms exist) | pass | pass | pass | pass |
| 2 | The AcmeAnalyticalPlatform consists of PS-A, PS-B and PS-C. | True | True | True | Unknown |
| 3 | PS-A is part of the AcmeAnalyticalPlatform. | True | True | True | Unknown |
| 4 | PS-A is an Environment. | Unknown | Unknown | False | Unknown |
| 5 | There is a fourth PlatformService, different from PS-A, PS-B and PS-C. | Unknown | False | Unknown | Unknown |
| 6 | PS-A is part of LAB. | Unknown | Unknown | Unknown | Unknown |

## Decision

Alternative B (closed list) plus the separation rule of C, with UATs 1, 2, 3 and 4. With B alone, UAT 4 ("PS-A is an Environment") would be Unknown; with the rule it is False. Approved on 2026-12-07, at level 1.

## Result

- Added the class `:PlatformService`, defined as exactly `:PS-A`, `:PS-B` and `:PS-C` and disjoint with `:Environment`; the three individuals, all different. All level 1, CONFIRMED.
- Added the facts `:AcmeAnalyticalPlatform :consistsOf :PS-A , :PS-B , :PS-C`.
- Added [uat-statement-0003-platform-services.yaml](../UAT/uat-statement-0003-platform-services.yaml): `Q1-which-services`, `S1-consists-of-the-three`, `S2-ps-a-is-part-of-the-platform`, `S3-ps-a-is-an-environment`. No UAT checks that the list is closed.

## Q&A log

### 2026-12-07 · Q1
**Q:** [add-statement · modelling alternative] Statement 0003: how should "The AcmeAnalyticalPlatform consists of PlatformServices: PS-A, PS-B, PS-C" be modelled? To change the statement or its level, type it under Other.
**Options offered:** C. Open, separate (Recommended) / A. Open list / B. Closed list / D. They are kinds
**A:** B. Closed list

### 2026-12-07 · Q2
**Q:** [add-statement · UATs] Statement 0003: which of these UATs should be added? (For UAT 5 "There is a fourth PlatformService" or UAT 6 "PS-A is part of LAB", type the number under Other.)
**Options offered:** 1. Which services? / 2. Consists of the three / 3. PS-A is part of it / 4. PS-A is an Environment
**A:** 1. Which services?, 2. Consists of the three, 3. PS-A is part of it, 4. PS-A is an Environment

### 2026-12-07 · Q3
**Q:** [add-statement · UAT does not fit the alternative] Statement 0003: with the closed list alone (B), UAT 4 "PS-A is an Environment" gives Unknown, not False. What should we do?
**Options offered:** Add the separation (Recommended) / Only B, expect Unknown / Only B, without UAT 4
**A:** Add the separation (Recommended)

### 2026-12-07 · Q4
**Q:** [add-statement · approval] Statement 0003 added the class PlatformService (exactly PS-A, PS-B and PS-C, and never an Environment) and 4 UATs, all at level 1. All UATs pass offline. Do you approve? For a new wording, other definitions or another level, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
