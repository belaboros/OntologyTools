# 0035 · Engineer

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term Engineer "An employee at ACME. Engineers may use the AcmeAnalyticalPlatform. An Engineer works in exactly one Department and is a member of one or more Teams, of any kind."

Given in one message together with statement 0036.

## Refinements

None.

## Conflicts

**Contradicts statement 0004**, if an Engineer is a person and not a Team (Claude's addition, not in the description).

- New: "Engineers may use the AcmeAnalyticalPlatform."
- Statement 0004: "Teams who use the AcmeAnalyticalPlatform are ProductTeams". Its rule is wider than its words: whoever uses the platform, Team or not, is a ProductTeam.

Tried on a copy with the offline reasoner: "an Engineer can use the platform" is True, but "an Engineer uses the platform" is False. Statement 0031 announced this conflict.

Ways out offered:

1. Widen the rule of statement 0004: whoever uses the platform is a ProductTeam or an Engineer. Tried on a copy: an Engineer who uses it is possible, a Team that uses it is still a ProductTeam, a PlatformTeam that uses it is still False, and all existing UATs pass.
2. Refine the new statement: Engineers use the platform only through their ProductTeam. Statement 0004 stays.
3. Withdraw the new statement.

In way 1, an Engineer still cannot create, manage or share a PlatformResource on their own (statements 0004 and 0023), nor own one (statement 0012). The description does not ask for it.

**Chosen: 1** (Q1). The wording of the new statement and of statement 0004 stays.

## Alternatives

In all three: a class, label "Engineer", level 3 as Department, the user's description word for word as `skos:definition`, the widened rule of statement 0004, and the rule that every Engineer can use the platform (the pattern of ProductTeam; "may" means allowed, not that they do). Proposed by Claude, not given by the user: an Engineer is none of the kinds in the disjointness list of statement 0004 (Team, Department, Budget and so on).

All were tried on a copy: they parse, Engineer can have members, and all existing UATs pass.

**A. The term and its use of the platform.**

```turtle
:Engineer a owl:Class ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :canUse ; owl:hasValue :AcmeAnalyticalPlatform ; :level 3 ] .
[ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ]
    rdfs:subClassOf [ a owl:Class ; owl:unionOf ( :ProductTeam :Engineer ) ] .
```

Diagram: a box and the arrow "can use value" to the platform. Cost: Department and Teams are text only.

**B. A with the relations to Department and Team (recommended).**

```turtle
:worksIn a owl:ObjectProperty ; rdfs:domain :Engineer ; rdfs:range :Department ; :level 3 .
:memberOf a owl:ObjectProperty ; rdfs:domain :Engineer ; rdfs:range :Team ; :level 3 .
:Engineer rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :worksIn ; owl:qualifiedCardinality 1 ; owl:onClass :Department ] ,
    [ a owl:Restriction ; owl:onProperty :memberOf ; owl:minQualifiedCardinality 1 ; owl:onClass :Team ] .
```

Follows: also, an Engineer cannot work in two Departments, and whoever is a member of a Team is an Engineer. Diagram: also the arrows "works in" and "member of". Cost: two relations; other people in a Team (a product owner) would be taken to be Engineers until the domain is widened.

**C. B with a general term Employee.**

```turtle
:Employee a owl:Class ; :level 3 .
:Engineer rdfs:subClassOf :Employee .
# in the disjointness list of statement 0004, :Employee instead of :Engineer
```

Follows: also, every Engineer is an Employee. Diagram: also the box Employee. Cost: a term with only one kind and no rules of its own.

Not stated in any of them: that the Teams of an Engineer belong to the Engineer's own Department. The description does not say it.

**Recommended: B.** It holds everything the description says as a rule. Employee can be added when a second kind of employee appears.

## Proposed UATs

Verdicts from the offline reasoner. In A, 3 to 6 use relations that do not exist.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | An Engineer can use the AcmeAnalyticalPlatform. | True | True | True |
| 2 | An Engineer can be a Team. | False | False | False |
| 3 | An Engineer can work in two different Departments. | – | False | False |
| 4 | Every Engineer is a member of at least one Team. | – | True | True |
| 5 | An Engineer who is a member of a PlatformTeam uses the AcmeAnalyticalPlatform. | – | Unknown | Unknown |
| 6 | An Engineer works in the Department that their Team belongs to. | – | Unknown | Unknown |

Picked: 1, 2, 3 and 4. In place of 5 and 6 the user typed a UAT about EngineerLabBudget; it is handled in [0036](../../ontology-acme-analytical-platform-b-v2.0/statements/0036-engineer-lab-budget.md), because that term does not exist yet.

## Decision

Alternative B with UATs 1, 2, 3 and 4, and the widened rule of statement 0004. Approved on 2026-12-08; no reason was given.

## Result

- Added the class `:Engineer` and the relations `:worksIn` ("works in", Engineer to Department) and `:memberOf` ("member of", Engineer to Team), all at level 3 and CONFIRMED.
- Added the rules that every Engineer can use the platform, works in exactly one Department and is a member of at least one Team.
- Changed the rule of statement 0004: whoever uses the platform is a ProductTeam **or an Engineer** (before: a ProductTeam). A Team that uses it is still a ProductTeam.
- Changed the disjointness list of statement 0004: added `:Engineer`.
- Added [uat-statement-0035-engineer.yaml](../UAT/uat-statement-0035-engineer.yaml): `S1-can-use-platform`, `S2-engineer-is-team`, `S3-two-departments`, `S4-at-least-one-team`.
- Diagram: new box Engineer, with the arrows "can use value" to the platform, "works in" to Department and "member of" to Team, from level 3. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · conflict] "Engineers may use the AcmeAnalyticalPlatform" contradicts the rule of statement 0004 that whoever uses the platform is a ProductTeam: an Engineer is a person, not a Team. How should this be resolved? To use your own wording, type it under Other.
**Options offered:** Widen the old rule (Recommended) / Reword the new statement / Withdraw Engineer
**A:** Widen the old rule (Recommended)

### 2026-12-08 · Q2
**Q:** [define-term · modelling alternative] How should the new term Engineer be modelled? To change the definition, the level (now 3), a relation name or the statement itself, type it under Other.
**Options offered:** B. With Department and Team (Recommended) / A. Only use of the platform / C. B plus general Employee
**A:** B. With Department and Team (Recommended)

### 2026-12-08 · Q3
**Q:** [define-term · UATs] Which UATs for Engineer should be added? 3 and 4 need model B or C.
**Options offered:** 1. Can use the platform / 2. Is a Team / 3. Two Departments / 4. At least one Team
**A:** 1. Can use the platform, 2. Is a Team, 3. Two Departments, 4. At least one Team

### 2026-12-08 · Q4
**Q:** [define-term · UATs] And which of these UATs for Engineer? Both need model B or C. For none, type it under Other.
**Options offered:** 5. PlatformTeam member uses it / 6. Same Department as Team
**A:** An engineer who is member of a PlatformTeam and got an EngineerLabBudget can create PlatformResources in the LAB environment.

### 2026-12-08 · Q5
**Q:** [define-term · approval] Statement 0035 added Engineer (level 3), the relations "works in" (exactly one Department) and "member of" (one or more Teams), and 4 UAT items. It also widened the rule of statement 0004: whoever uses the platform is a ProductTeam or an Engineer. All UATs pass offline. Your UAT about creating PlatformResources with an EngineerLabBudget follows with statement 0036. Do you approve Engineer? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
