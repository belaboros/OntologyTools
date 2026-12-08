# 0013 · Creates, manages and shares move to level 4

- **Date:** 2026-12-08
- **Status:** REPLACED by 0023 <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /remove-relation ProductTeam "manages" PlatformResource
> /remove-relation ProductTeam "creates" PlatformResource
> /remove-relation ProductTeam "shares" PlatformResource

## Refinements

### 2026-12-08

> Let's move these relations to level-4:
> - ProductTeam "manages" PlatformResource
> - ProductTeam "creates" PlatformResource
> - ProductTeam "shares" PlatformResource

Given in place of an answer to Q1, after the impact of the removal was shown. Nothing is removed.

## Conflicts

Impact of the removal, as shown before the refinement: the three relations and their three rules (whoever creates, manages or shares something uses the platform) would go, the UAT items `Q1-used-for-what` and `Q2-who-can-share` of statement 0004 would fail, and the definitions of `:ProductTeam` and `:PlatformResource` would need new wording. The ontology would no longer say what a ProductTeam uses the platform for.

Impact of level 4: no logical change, because the reasoner ignores levels. All UATs pass offline. In a live run the expert hides level 4 elements unless the question names them, so the two UAT items, asked at level 1, could miss the relations they require (own reading of the code, not run live).

## Alternatives

None: the user named the change.

## Proposed UATs

None new.

## Decision

Move the three relations to level 4, as the user asked on 2026-12-08. Asking the two UAT items at level 4 was added by Claude, so that they still fit.

## Result

- `:creates`, `:manages` and `:shares` (statement 0004): `:level` 1 → 4. Domain, range, rules, definitions and status are unchanged.
- `Q1-used-for-what` and `Q2-who-can-share` in [uat-statement-0004-product-team-uses-platform.yaml](../UAT/uat-statement-0004-product-team-uses-platform.yaml): `level` 1 → 4.
- Diagram: the three arrows from ProductTeam to PlatformResource are shown at level 4 only.
- The definitions of `:ProductTeam` and `:PlatformResource`, both level 1, still mention creating, managing and sharing.

## Q&A log

### 2026-12-08 · Q1
**Q:** [remove-relation · approval] Remove the relations "creates", "manages" and "shares" from ProductTeam to PlatformResource, together with 2 UAT items ("What does a ProductTeam use the AcmeAnalyticalPlatform for?" and "Who can share a PlatformResource?"), and reword the definitions of ProductTeam and PlatformResource? For any change, such as another definition or keeping one relation, type it under Other.
**Options offered:** Remove / Cancel
**A:** Not answered; the user closed the dialog and gave the refinement above.
