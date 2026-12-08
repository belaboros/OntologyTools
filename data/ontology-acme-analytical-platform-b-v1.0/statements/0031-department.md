# 0031 · Department

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term Department "An organisational unit of ACME that teams belong to. A Department is either a PlatformDepartment or a ProductDepartment. A Department may create Budgets for its teams and/or engineers to use of the AcmeAnalyticalPlatform."

Given in one message together with statement 0032.

## Refinements

None.

## Conflicts

No contradiction. The ontology has no department or other organisational unit; `:Team` (statement 0004) is reused. Two remarks (own reading):

- The description uses "PlatformDepartment", "ProductDepartment", "Budget" and "engineers", which are not terms of this ontology yet.
- "Engineers" who use the platform do not fit statement 0004 yet: whoever uses the platform is taken to be a ProductTeam. This has no effect while engineers are only a word in the definition. It must be resolved when Engineer becomes a term.

ACME v4.0 has the same term at level 3, with nearly the same definition ("may hold Budgets that pay for its teams' use of the platform") and the same two kinds.

## Alternatives

In all three: a class, label "Department", level 3 as in v4.0, and the user's description as the definition, with "to use of the AcmeAnalyticalPlatform" corrected to "to use the AcmeAnalyticalPlatform". Also in all three, and not in the description: a Department is none of the kinds in the disjointness list of statement 0004 (Team, PlatformResource and so on). All were tried on a copy: they parse, cause no inconsistency and pass all existing UATs.

**A. Only the term.**

```turtle
:Department a owl:Class .
```

Follows: only what it is not. Diagram: one box. Cost: the two kinds and the Budgets are only in the definition text.

**B. With its two kinds (recommended).** Every Department is one of the two, never both.

```turtle
:Department a owl:Class ;
    owl:equivalentClass [ a owl:Class ; owl:unionOf ( :PlatformDepartment :ProductDepartment ) ] .
:PlatformDepartment a owl:Class ; rdfs:subClassOf :Department ; owl:disjointWith :ProductDepartment .
:ProductDepartment a owl:Class ; rdfs:subClassOf :Department .
```

Definitions proposed by Claude, not given by the user: "A kind of Department that PlatformTeams belong to." and "A kind of Department that ProductTeams belong to."

Follows: also, each kind is a Department, and no Department is both. Diagram: three boxes and two subclass arrows. Cost: a third kind of Department later is a breaking change. Budgets are only in the definition text.

**C. B with Budget.** B plus a class and a relation.

```turtle
:Budget a owl:Class .
:createsBudget a owl:ObjectProperty ; rdfs:label "creates"@en ;
    rdfs:domain :Department ; rdfs:range :Budget .
```

Follows: also, whatever creates a Budget is a Department; a Team cannot. "May": no Department has to create one. Diagram: also a Budget box and an arrow "creates". Cost: Budget gets a thin definition taken from this sentence; for whom a Budget is stays in the text.

**Recommended: B.** "Either ... or" is a rule about what a Department is. Budget is a concept of its own and deserves its own definition; it can follow without breaking anything.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run. "–": cannot be said in that alternative.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | Question: What is a Department, and which kinds are there? | – | – | – |
| 2 | One Department can be both a PlatformDepartment and a ProductDepartment. | – | False | False |
| 3 | Every Department is a PlatformDepartment or a ProductDepartment. | – | True | True |
| 4 | Every Department is a ProductDepartment. | – | Unknown | Unknown |
| 5 | A Department can be a Team. | False | False | False |
| 6 | Every Department creates a Budget. | – | – | Unknown |

## Decision

Alternative B with UATs 2 and 5. The user first picked A together with UAT 2, which A cannot express, and then switched to B (Q3). Approved on 2026-12-08; no other reason was given.

## Result

- Added the classes `:Department`, `:PlatformDepartment` and `:ProductDepartment`. Level 3, CONFIRMED.
- Added the rules that every Department is one of the two kinds (`owl:unionOf`) and never both (`owl:disjointWith`).
- Changed the disjointness list of statement 0004: `:Department` joins the eleven kinds that were in it.
- Added [uat-statement-0031-department.yaml](../UAT/uat-statement-0031-department.yaml): `S1-both-kinds-at-once`, `S2-department-is-team`.
- Budgets and engineers, and which teams belong to which kind of Department, are in the definitions only.
- Diagram: three new boxes and two subclass arrows, from level 3. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term Department be modelled? To change a name, a definition, the level (now 3) or the statement itself, type it under Other.
**Options offered:** B. With its two kinds (Recommended) / A. Only the term / C. B plus Budget
**A:** A. Only the term

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which UATs for Department should be added? 1 to 4 need model B or C. For UAT 6 "Every Department creates a Budget" (Unknown), which needs C, or for UAT 4 "Every Department is a ProductDepartment" (Unknown), type the number under Other.
**Options offered:** 1. What is it? / 2. Both kinds at once / 3. No third kind / 5. Is a Team
**A:** 2. Both kinds at once, 5. Is a Team

### 2026-12-08 · Q3
**Q:** [define-term · UAT does not fit the model] You picked model A (only the term Department) and UAT 2 ("One Department can be both a PlatformDepartment and a ProductDepartment", False). UAT 2 needs the two kinds as terms, which A does not have. Which one should give way?
**Options offered:** Keep A, drop UAT 2 / Switch to B, keep UAT 2
**A:** Switch to B, keep UAT 2

### 2026-12-08 · Q4
**Q:** [define-term · approval] Statement 0031 added the concepts Department, PlatformDepartment and ProductDepartment (level 3), the rules that every Department is exactly one of the two kinds and never a Team or another separate kind, and 2 UAT items. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
