# 0006 · Dashboard

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term "Dashboard" "A visual report of data, built on the platform."

## Refinements

None.

## Conflicts

None found (own reading: the ontology has no such term, no synonym, and no term for a report). "The platform" is read as `:AcmeAnalyticalPlatform` (statement 0001). The description is the same as the definition of `:Dashboard` in ACME v4.0, where it is a kind of PlatformResource.

## Alternatives

In all three: label "Dashboard", the user's description as the definition, level 1, and a kind of PlatformResource, because "built on the platform" matches what a PlatformResource is (statement 0004). All were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0005.

**A. A kind of PlatformResource (recommended).** Every Dashboard is a PlatformResource. "Visual report of data" and "built on the platform" are in the definition text only.

```turtle
:Dashboard a owl:Class ; rdfs:subClassOf :PlatformResource .
```

Follows: what holds for every PlatformResource holds for Dashboards; a Team, PlatformService or Environment is never a Dashboard. Open: whether a Dashboard can also be a DataProduct. Diagram: an arrow to PlatformResource. Cost: the reasoner knows nothing about "visual" or "built on".

**B. A, and never a DataProduct.** The separation is Claude's addition; the description does not say it.

```turtle
:Dashboard a owl:Class ; rdfs:subClassOf :PlatformResource ; owl:disjointWith :DataProduct .
```

Follows: also, nothing is both a Dashboard and a DataProduct. Diagram: as A. Cost: a Dashboard that is offered as a DataProduct, with contract and owner, becomes a contradiction.

**C. A, with "built on" as a rule.** Every Dashboard is built on the ACME analytical platform.

```turtle
:builtOn a owl:ObjectProperty .
:Dashboard a owl:Class ; rdfs:subClassOf :PlatformResource ,
    [ a owl:Restriction ; owl:onProperty :builtOn ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] .
```

Follows: also, every Dashboard is built on the platform. Diagram: also an arrow "built on value" to the platform. Cost: one more relation, stated for Dashboards only, although it probably holds for every PlatformResource.

**Recommended: A.** It says what the description says and is modelled like DataProduct (statement 0005).

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | Question: What is a Dashboard? | – | – | – |
| 2 | A Dashboard is a PlatformResource. | True | True | True |
| 3 | A Dashboard can be a DataProduct. | Unknown | False | Unknown |
| 4 | A PlatformService can be a Dashboard. | False | False | False |
| 5 | Every Dashboard is built on the AcmeAnalyticalPlatform. | – | – | True |

## Decision

Alternative A (a kind of PlatformResource), with UAT 2. Approved on 2026-12-08, at level 1.

## Result

- Added the class `:Dashboard`, a subclass of `:PlatformResource`. Level 1, CONFIRMED.
- Added [uat-statement-0006-dashboard.yaml](../UAT/uat-statement-0006-dashboard.yaml): `S1-dashboard-is-a-resource`.
- "Visual report of data" and "built on the platform" are in the definition only. Whether a Dashboard can also be a DataProduct stays open.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term Dashboard ("A visual report of data, built on the platform.") be modelled? To change the name, the description or the level (now 1), type it under Other.
**Options offered:** A. Kind of PlatformResource (Recommended) / B. Never a DataProduct / C. With "built on" as a rule
**A:** A. Kind of PlatformResource (Recommended)

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which UATs for Dashboard should be added? (For UAT 5 "Every Dashboard is built on the AcmeAnalyticalPlatform", which only works with C, type 5 under Other.)
**Options offered:** 1. What is it? / 2. Is a PlatformResource / 3. Can be a DataProduct / 4. Service is a Dashboard
**A:** 2. Is a PlatformResource

### 2026-12-08 · Q3
**Q:** [define-term · approval] Statement 0006 added the concept Dashboard as a kind of PlatformResource, with your description as its definition, at level 1, and 1 UAT. All UATs pass offline. Do you approve? For another name, definition or level, or any other change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
