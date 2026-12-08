# 0020 · AcmeAnalyticalPlatform owned by PlatformTeams

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

Given in the chat, not with a command:

> I would like to see an arrow from PlatformTeam (class) to AcmeAnalyticalPlatform (Thing) called "owned by".
>
> to represent that the PlatformServices (and the whole AcmeAnalyticalPlatform) are owned by PlatformTeams.
>
> What are the options?

## Refinements

2026-12-08, after the options were shown (Q1):

> Let's implement option A.

Option A: the platform is owned by one or more PlatformTeams, and by nothing else. The arrow runs from AcmeAnalyticalPlatform to PlatformTeam, because "owned by" in the other direction would say that the platform owns the team.

## Conflicts

None found. The reasoner answered Unknown to the statement before the change.

`:ownedBy` and `:owns` (statement 0011) are reused unchanged. They are used by the rules on `:PlatformService` (0011) and `:PlatformResource` (0012) and by the UATs of both statements. That each PlatformService is owned by exactly one PlatformTeam is already there (0011).

## Alternatives

A and B were tried on a copy: they parse, cause no inconsistency, pass the existing UATs and draw the arrow at level 1.

**A. The platform is owned by PlatformTeams (recommended).** The same pattern as PlatformService and PlatformResource, but with "at least one" in place of "exactly one".

```turtle
:AcmeAnalyticalPlatform a
    [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:allValuesFrom :PlatformTeam ] ,
    [ a owl:Restriction ; owl:onProperty :ownedBy ;
      owl:minQualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :PlatformTeam ] .
```

Follows: whoever owns the platform is a PlatformTeam. Open: whether a particular PlatformTeam is one of the owners. Arrow: AcmeAnalyticalPlatform → PlatformTeam "owned by only"; "at least one" is not drawn. The reasoner uses "at least one" as a stated fact only.

**B. Every PlatformTeam owns the platform.** `:PlatformTeam rdfs:subClassOf [ :owns value :AcmeAnalyticalPlatform ]`, with a level on the restriction. Follows: each PlatformTeam owns the whole platform, even one that owns no service. Open: whether others own it too. Arrow: PlatformTeam → AcmeAnalyticalPlatform "owns value".

**C. Both A and B.** The owners are exactly the PlatformTeams. Cost: two arrows for one idea. Not tried.

**D. Whoever owns a PlatformService co-owns the platform.** Needs a separate relation, because OWL 2 DL does not allow a derived `:owns` together with the "exactly one" rules. The rule draws no arrow. Not tried.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run.

| # | UAT | Before | A |
|---|-----|--------|---|
| 1 | Question: Who owns the ACME analytical platform? | – | – |
| 2 | The ACME analytical platform is owned by at least one PlatformTeam. | Unknown | True |
| 3 | Whoever owns the ACME analytical platform is a PlatformTeam. | Unknown | True |
| 4 | Every PlatformTeam owns the ACME analytical platform. | Unknown | Unknown |

## Decision

Alternative A (the platform is owned by PlatformTeams), with UATs 1, 2 and 3. Approved on 2026-12-08; no reason was given.

## Result

- Added two rules to `:AcmeAnalyticalPlatform` (statement 0001): it is owned by at least one PlatformTeam, and only by PlatformTeams. No new terms; `:ownedBy` (statement 0011) is unchanged.
- Added [uat-statement-0020-platform-owned-by-platform-teams.yaml](../UAT/uat-statement-0020-platform-owned-by-platform-teams.yaml): `Q1-who-owns-the-platform`, `S1-owned-by-at-least-one`, `S2-owner-is-a-platform-team`.
- Diagram: new arrow "owned by only" from AcmeAnalyticalPlatform to PlatformTeam, from level 1. The layout files were not changed.
- Open: which PlatformTeams own the platform, and whether owning a PlatformService makes a team one of them.

## Q&A log

### 2026-12-08 · Q1
**Q:** [Claude] Is every PlatformTeam automatically a co-owner of the whole platform (B or C), or is the platform just owned by one or more PlatformTeams (A)?
**Options offered:** A (recommended) / B / C / D, as described under Alternatives
**A:** Let's implement option A.

### 2026-12-08 · Q2
**Q:** [define-relation · UATs] Which of these UATs for "the ACME analytical platform is owned by one or more PlatformTeams, and by nothing else" should be added?
**Options offered:** 1. Who owns it? / 2. At least one owner / 3. Owner is a PlatformTeam / 4. Every team owns it
**A:** 1. Who owns it?, 2. At least one owner, 3. Owner is a PlatformTeam

### 2026-12-08 · Q3
**Q:** [define-relation · approval] Statement 0020 added the rule that the ACME analytical platform is owned by one or more PlatformTeams and by nothing else, and 3 UATs. It reuses the relation "owned by" and adds no new terms. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
