# 0032 · Team belongs to Department

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-relation Team "belongs to" Department

Given in one message together with statement 0031.

## Refinements

None.

## Conflicts

No contradiction. Q1 to Q4 settle the meaning: every Team belongs to exactly one Department; a PlatformTeam only to a PlatformDepartment and a ProductTeam only to a ProductDepartment; only Teams belong to a Department.

Consequence together with statement 0004 (whoever uses the platform is a ProductTeam) and 0031 (no Department is of both kinds): no Team is both a PlatformTeam and a ProductTeam, so a PlatformTeam never uses the platform itself. This was shown to the user before Q3. The reasoner confirmed it for a PlatformTeam with a known Department; for every PlatformTeam it is our own reading of the rules.

The more general relation `:partOf` (statement 0002) is not reused: it is about the platform and its parts. ACME v4.0 has `:belongsToDepartment` with the same ends, at level 3.

## Alternatives

In both: the relation `:belongsToDepartment`, label "belongs to", definition "Relates a Team to the one Department it belongs to.", level 3 like Department. Both were tried on a copy: they parse, cause no inconsistency and pass all existing UATs.

**A. The relation and its rules.**

```turtle
:belongsToDepartment a owl:ObjectProperty ; rdfs:domain :Team ; rdfs:range :Department .
:Team rdfs:subClassOf [ owl:onProperty :belongsToDepartment ; owl:qualifiedCardinality 1 ; owl:onClass :Department ] .
:PlatformTeam rdfs:subClassOf [ owl:onProperty :belongsToDepartment ; owl:allValuesFrom :PlatformDepartment ] .
:ProductTeam rdfs:subClassOf [ owl:onProperty :belongsToDepartment ; owl:allValuesFrom :ProductDepartment ] .
```

Follows: whatever belongs to a Department is a Team; the Department of a PlatformTeam is a PlatformDepartment, that of a ProductTeam a ProductDepartment. Cost: the reasoner of this repo answers "Unknown" to "a PlatformTeam can be a ProductTeam", because it does not invent the unknown Department.

**B. A, and no Team is of both kinds (recommended).**

```turtle
:PlatformTeam owl:disjointWith :ProductTeam .
```

Follows: the same, and the reasoner sees the consequence for every Team. Cost: one more rule to take back if a PlatformTeam may use the platform later.

Diagram, in both: an arrow "belongs to" from Team to Department, and arrows "belongs to only" from PlatformTeam to PlatformDepartment and from ProductTeam to ProductDepartment, from level 3.

**Recommended: B.** It adds no new meaning to the answers; it makes their consequence visible and testable.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run.

| # | UAT | A | B |
|---|-----|---|---|
| 1 | Question: Which Department does a Team belong to? | – | – |
| 2 | Every Team belongs to exactly one Department. | True | True |
| 3 | A Team can belong to two different Departments. | False | False |
| 4 | A PlatformTeam can belong to a ProductDepartment. | False | False |
| 5 | A PlatformTeam can be a team that uses the AcmeAnalyticalPlatform. | Unknown | False |
| 6 | Every Team that belongs to a PlatformDepartment is a PlatformTeam. | Unknown | Unknown |

## Decision

Alternative B with UATs 2, 3 and 4. Approved on 2026-12-08; no reason was given.

## Result

- Added the relation `:belongsToDepartment` ("belongs to"), with the domain `:Team` and the range `:Department`. Level 3, CONFIRMED.
- Added the rules that every Team belongs to exactly one Department, a PlatformTeam only to a PlatformDepartment and a ProductTeam only to a ProductDepartment.
- Added the rule that no Team is both a PlatformTeam and a ProductTeam (`owl:disjointWith`). With statement 0004, a PlatformTeam never uses the platform itself; no UAT covers this.
- Added [uat-statement-0032-team-belongs-to-department.yaml](../UAT/uat-statement-0032-team-belongs-to-department.yaml): `S1-every-team-exactly-one-department`, `S2-team-in-two-departments`, `S3-platform-team-in-product-department`.
- Diagram: new arrows "belongs to" from Team to Department, and "belongs to only" from PlatformTeam to PlatformDepartment and from ProductTeam to ProductDepartment, from level 3. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-relation · every or can] Does every Team belong to a Department, or can there be a Team without one? Example: a temporary project team that no department has taken in.
**Options offered:** Every Team / A Team can
**A:** Every Team

### 2026-12-08 · Q2
**Q:** [define-relation · how many] Can one Team belong to two Departments at the same time? Example: "Sales Insights" in both Sales and Marketing.
**Options offered:** One at most / Several are possible
**A:** One at most

### 2026-12-08 · Q3
**Q:** [define-relation · which kind] Do PlatformTeams belong only to PlatformDepartments, and ProductTeams only to ProductDepartments? By statement 0004, a PlatformTeam that uses the platform also counts as a ProductTeam, so with strict matching it could not belong to any Department.
**Options offered:** Strict for both / Only PlatformTeams / No rule
**A:** Strict for both

### 2026-12-08 · Q4
**Q:** [define-relation · who else] May something other than a Team "belong to" a Department with this same relation? Example: Anna, an engineer, belongs to Sales.
**Options offered:** Only Teams / Others too, later
**A:** Only Teams

### 2026-12-08 · Q5
**Q:** [define-relation · modelling alternative] How should Team "belongs to" Department be modelled? In both, every Team belongs to exactly one Department, and each kind of Team only to its own kind of Department. To change the name, the level (now 3) or the rules, type it under Other.
**Options offered:** B. Also: no Team is both (Recommended) / A. The relation and its rules
**A:** B. Also: no Team is both (Recommended)

### 2026-12-08 · Q6
**Q:** [define-relation · UATs] Which UATs for Team "belongs to" Department should be added? All four work with both models.
**Options offered:** 1. Which Department? / 2. Every Team, exactly one / 3. Two Departments / 4. Wrong kind
**A:** 2. Every Team, exactly one, 3. Two Departments, 4. Wrong kind

### 2026-12-08 · Q7
**Q:** [define-relation · more UATs] Which of these two UATs for Team "belongs to" Department should be added as well? For none, type it under Other.
**Options offered:** 5. PlatformTeam as a user / 6. Not the other way round
**A:** no other UAT

### 2026-12-08 · Q8
**Q:** [define-relation · approval] Statement 0032 added the relation Team "belongs to" Department (level 3), the rules that every Team belongs to exactly one Department, that PlatformTeams and ProductTeams belong only to their own kind of Department and that no Team is both, and 3 UAT items. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
