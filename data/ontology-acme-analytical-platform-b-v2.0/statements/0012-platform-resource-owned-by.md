# 0012 · PlatformResource owned by ProductTeam

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-relation "owned by" "Each PlatformResource is owned by exactly one ProductTeam"

## Refinements

None. Q1 settled that nothing but the ProductTeam owns a PlatformResource.

## Conflicts

None found. The reasoner answered Unknown to the statement before the change.

`:ownedBy` exists (statement 0011), as the inverse of `:owns`, without domain and range, and is reused. It is used by the two rules on `:PlatformService` and by the UATs `S2-owned-by-exactly-one` and `S3-owner-is-a-platform-team` (through `:owns`) of statement 0011. None of them changes. `:PlatformResource` and `:ProductTeam` (statement 0004) are reused too.

A Team that owns both a PlatformResource and a PlatformService is a ProductTeam and a PlatformTeam at once. Nothing forbids that so far.

## Alternatives

**A. A rule on PlatformResource (recommended, the only one offered).** The same pattern as PlatformService in statement 0011. Tried on a copy: it parses, causes no inconsistency and passes the UATs of statements 0001–0011.

```turtle
:PlatformResource rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:allValuesFrom :ProductTeam ] ,
    [ a owl:Restriction ; owl:onProperty :ownedBy ;
      owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductTeam ] .
```

Follows: whoever owns a PlatformResource is a ProductTeam; two different teams cannot own the same one; both hold for every kind of PlatformResource. Open: whether the team that creates a resource owns it, and whether a ProductTeam owns any. Diagram: a new arrow PlatformResource "owned by only" ProductTeam; "exactly one" is not drawn. Cost: an engineer as the owner of a resource, as in ACME v4.0, would need a change of this rule. The reasoner checks the "at most one" half; a resource without a known owner is not an error.

Why no other: without `owl:allValuesFrom`, others could own a resource too, which Q1 rules out. A domain and range on `:owns` would need unions of both kinds of team and both kinds of thing, and would draw wrong arrows such as ProductTeam "owns" PlatformService.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run.

| # | UAT | A |
|---|-----|---|
| 1 | Question: Who owns a PlatformResource? | – |
| 2 | Every PlatformResource is owned by exactly one ProductTeam. | True |
| 3 | Whoever owns a PlatformResource is a ProductTeam. | True |
| 4 | Two different ProductTeams can own the same Dashboard. | False |
| 5 | The ProductTeam that creates a PlatformResource owns it. | Unknown |
| 6 | Every ProductTeam owns a PlatformResource. | Unknown |

## Decision

Alternative A (a rule on PlatformResource), with UATs 1 and 2. Approved on 2026-12-08.

## Result

- Added two rules to `:PlatformResource` (statement 0004): it is owned by exactly one ProductTeam, and only by ProductTeams. No new terms; `:ownedBy` (statement 0011) is unchanged.
- Added [uat-statement-0012-platform-resource-owned-by.yaml](../UAT/uat-statement-0012-platform-resource-owned-by.yaml): `Q1-who-owns-a-resource`, `S1-owned-by-exactly-one`. No UAT checks that nothing but a ProductTeam owns a PlatformResource.
- New arrow in the diagram: PlatformResource "owned by only" ProductTeam.
- Open: whether the team that creates a resource owns it, and whether a Team can be both a ProductTeam and a PlatformTeam.
- Partly changed by [0036](0036-engineer-lab-budget.md): a PlatformResource is owned by exactly one ProductTeam or Engineer; `S1-owned-by-exactly-one` is adapted, and `:resourceOwnedBy` draws the arrow.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-relation · meaning] Each PlatformResource is owned by exactly one ProductTeam. Can something that is not a ProductTeam, such as a single engineer, own the same PlatformResource as well? Example: the Dashboard "Sales overview" is owned by the ProductTeam "Sales Insights".
**Options offered:** No, only the ProductTeam / Yes, others can co-own it / Not decided yet
**A:** No, only the ProductTeam

### 2026-12-08 · Q2
**Q:** [define-relation · modelling alternative] Should I add the rule that each PlatformResource is owned by exactly one ProductTeam and by nothing else, reusing the existing relation "owned by"? To change the statement, for example if the team that creates a resource also owns it, type it under Other.
**Options offered:** A. Add the rule (Recommended) / Withdraw
**A:** A. Add the rule (Recommended)

### 2026-12-08 · Q3
**Q:** [define-relation · UATs, 1 of 2] Which of these UATs about the owner of a PlatformResource should be added?
**Options offered:** 1. Who owns it? / 2. Exactly one ProductTeam / 3. Owner is a ProductTeam / 4. Two owners
**A:** 1. Who owns it?, 2. Exactly one ProductTeam

### 2026-12-08 · Q4
**Q:** [define-relation · UATs, 2 of 2] Which of these UATs about what stays open should be added?
**Options offered:** 5. Creator owns it / 6. Every team owns one / None of these
**A:** None of these

### 2026-12-08 · Q5
**Q:** [define-relation · approval] Statement 0012 added the rule that each PlatformResource is owned by exactly one ProductTeam and by nothing else, and 2 UATs. It reuses the relation "owned by" and adds no new terms. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
