# 0007 · AnalyticalApplication

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term "AnalyticalApplication" "An application that runs on the Platform to do analysis and/or trigger activities based on its outcome."

## Refinements

None.

## Conflicts

None found (own reading: the ontology has no such term, no synonym, and no term for an application, an analysis or an activity). "The Platform" is read as `:AcmeAnalyticalPlatform` (statement 0001), "its outcome" as the outcome of the analysis. ACME v4.0 has the same term as a kind of PlatformResource, with "the outcome" instead of "its outcome" and the label "Analytical application".

"Runs on" must not be modelled with the existing `:uses`: by statement 0004 whoever uses the platform is a ProductTeam, and a Team is never a PlatformResource. Tried on a copy: no AnalyticalApplication could exist.

## Alternatives

In all three: label "AnalyticalApplication", the user's description as the definition, level 1, and a kind of PlatformResource. That link is not in the description; it is proposed because a ProductTeam creates and manages such applications by using the platform (as for DataProduct and Dashboard). All were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0006.

**A. A kind of PlatformResource (recommended).** Every AnalyticalApplication is a PlatformResource. "Runs on", "analysis" and "trigger activities" are in the definition text only.

```turtle
:AnalyticalApplication a owl:Class ; rdfs:subClassOf :PlatformResource .
```

Follows: what holds for every PlatformResource holds for AnalyticalApplications; a Team, PlatformService or Environment is never one. Open: whether one can also be a Dashboard or a DataProduct. Diagram: an arrow to PlatformResource. Cost: the reasoner knows nothing about running or triggering.

**B. A, and never a Dashboard or a DataProduct.** The separation is Claude's addition; the description does not say it.

```turtle
:AnalyticalApplication a owl:Class ; rdfs:subClassOf :PlatformResource .
[] a owl:AllDisjointClasses ; owl:members ( :AnalyticalApplication :Dashboard :DataProduct ) .
```

Follows: also, nothing is two of the three. This also separates Dashboard from DataProduct, which statement 0006 left open. Diagram: as A. Cost: an interactive Dashboard that triggers activities cannot be counted as both.

**C. A, with "runs on" as a rule.** Every AnalyticalApplication runs on the ACME analytical platform.

```turtle
:runsOn a owl:ObjectProperty .
:AnalyticalApplication a owl:Class ; rdfs:subClassOf :PlatformResource ,
    [ a owl:Restriction ; owl:onProperty :runsOn ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] .
```

Follows: also, every AnalyticalApplication runs on the platform. Diagram: also an arrow "runs on value" to the platform. Cost: one more relation, and later it may be more useful to say in which Environment an application runs.

**Recommended: A.** It is modelled like DataProduct and Dashboard (statements 0005 and 0006); "runs on" can follow with `/define-relation`.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | Question: What is an AnalyticalApplication? | – | – | – |
| 2 | An AnalyticalApplication is a PlatformResource. | True | True | True |
| 3 | An AnalyticalApplication can be a Dashboard. | Unknown | False | Unknown |
| 4 | A PlatformService can be an AnalyticalApplication. | False | False | False |
| 5 | Every AnalyticalApplication runs on the AcmeAnalyticalPlatform. | – | – | True |

## Decision

Alternative A (a kind of PlatformResource), with UATs 1 and 2. Approved on 2026-12-08, at level 1.

## Result

- Added the class `:AnalyticalApplication`, a subclass of `:PlatformResource`. Level 1, CONFIRMED.
- Added [uat-statement-0007-analytical-application.yaml](../UAT/uat-statement-0007-analytical-application.yaml): `Q1-what-is-an-analytical-application`, `S1-analytical-application-is-a-resource`.
- "Runs on the Platform", analysis and triggering activities are in the definition only. Whether an AnalyticalApplication can also be a Dashboard or a DataProduct stays open.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term AnalyticalApplication ("An application that runs on the Platform to do analysis and/or trigger activities based on its outcome.") be modelled? To change the name, the description or the level (now 1), type it under Other.
**Options offered:** A. Kind of PlatformResource (Recommended) / B. Never a Dashboard/DataProduct / C. With "runs on" as a rule
**A:** A. Kind of PlatformResource (Recommended)

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which UATs for AnalyticalApplication should be added? (For UAT 5 "Every AnalyticalApplication runs on the AcmeAnalyticalPlatform", which only works with C, type 5 under Other.)
**Options offered:** 1. What is it? / 2. Is a PlatformResource / 3. Can be a Dashboard / 4. Service is an application
**A:** 1. What is it?, 2. Is a PlatformResource

### 2026-12-08 · Q3
**Q:** [define-term · approval] Statement 0007 added the concept AnalyticalApplication as a kind of PlatformResource, with your description as its definition, at level 1, and 2 UATs. All UATs pass offline. Do you approve? For another name, definition or level, or any other change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
