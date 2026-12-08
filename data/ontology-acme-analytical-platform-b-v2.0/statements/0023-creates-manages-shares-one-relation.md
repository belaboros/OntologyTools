# 0023 · One relation for creates, manages and shares

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> Let's replace 3 relations with one single:
> ProductTeam -> creates, manages, shares -> PlatformResource
> level-4

## Refinements

None.

## Conflicts

No logical contradiction. The statement replaces part of the model of statement 0004 ("create, manage and share PlatformResources") and of statement 0013 (the three relations at level 4). `:creates`, `:manages` and `:shares` have the same domain, range, level and rule today; only their names differ.

Tried on copies. With A, two committed UAT items of statement 0004 fail, because the old relations are gone: `Q1-used-for-what` and `Q2-who-can-share`. By `data/README.md` that is a breaking change. With B, all committed UATs pass.

Not affected: `:createdIn` (statement 0018), and the definitions of `:ProductTeam` and `:PlatformResource`, which describe the three activities in words.

## Alternatives

Both draw one arrow "creates, manages, shares" from ProductTeam to PlatformResource at level 4, in place of three. The relation holds if a team does at least one of the three. Name and definition are proposed by Claude.

```turtle
:createsManagesShares a owl:ObjectProperty ;
    rdfs:label "creates, manages, shares"@en ;
    skos:definition "Relates a ProductTeam to a PlatformResource that it creates, manages or shares by using the ACME analytical platform."@en ;
    rdfs:domain :ProductTeam ; rdfs:range :PlatformResource ;
    :level 4 ; :status :DRAFT .
[] a owl:Restriction ; owl:onProperty :createsManagesShares ; owl:someValuesFrom owl:Thing ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
```

**A. One relation, the three are removed.** One relation and one rule in place of three each. Cost: the ontology can no longer say that a team shares something but did not create it; two committed UAT items must change. Either in v1.0, as an exception to the version rule, or in a new version v2.0.

**B. One relation above the three.** `:creates`, `:manages` and `:shares` stay as subproperties without domain and range, so they are not drawn. All committed UATs pass. Cost: four relations instead of three, so it simplifies the diagram and not the ontology.

## Proposed UATs

All pass with A and B on the copies.

1. **Picked.** `S1-doing-it-is-using-the-platform`: a Team that creates, manages or shares something uses the platform and is a ProductTeam. True
2. `S2-not-a-platform-service`: a ProductTeam can create, manage or share a PlatformService. False
3. `S3-owner-does-it`: the ProductTeam that owns a Dashboard also creates, manages or shares it. Unknown

With A, the two items of statement 0004 change: `Q1-used-for-what` requires the new relation in place of the three; `Q2-who-can-share` requires the new relation in place of `:shares`. Their questions stay the same.

## Decision

Alternative A in v1.0, with UAT 1. The user chose this exception to the version rule in `data/README.md`, as in statement 0014; no reason was given. Approved on 2026-12-08.

## Result

- Added `:createsManagesShares`, label "creates, manages, shares", domain `:ProductTeam`, range `:PlatformResource`, level 4, CONFIRMED, and the rule that whoever creates, manages or shares something uses the platform.
- Removed `:creates`, `:manages` and `:shares` (statements 0004 and 0013) with their three rules. The ontology no longer says which of the three a team does.
- Added `S1-doing-it-is-using-the-platform` in [uat-statement-0023-creates-manages-shares-one-relation.yaml](../UAT/uat-statement-0023-creates-manages-shares-one-relation.yaml).
- `Q1-used-for-what` and `Q2-who-can-share` in [uat-statement-0004-product-team-uses-platform.yaml](../UAT/uat-statement-0004-product-team-uses-platform.yaml) require `:createsManagesShares` in place of the old relations. The questions are unchanged.
- Statement 0013 is replaced; statement 0004 is partly changed.
- Diagram: one arrow in place of three at level 4. The level 4 layout file was saved in the editor and has the new arrow.
- Partly changed by [0036](0036-engineer-lab-budget.md): the domain of `:createsManagesShares` is ProductTeam or Engineer.

## Q&A log

### 2026-12-08 · Q1
**Q:** [add-statement · modelling alternative] Statement 0023: how should "creates", "manages" and "shares" (ProductTeam → PlatformResource) become one relation "creates, manages, shares" at level 4? Removing the three changes 2 committed UAT items, which by the repo's rule means a new version v2.0. To change the statement or the name, type it under Other.
**Options offered:** A in new v2.0 (Recommended) / A in v1.0 / B, the three stay hidden
**A:** "A in v1.0"

### 2026-12-08 · Q2
**Q:** [add-statement · UATs] Statement 0023: which of these new UATs should be added?
**Options offered:** 1. Doing it is using / 2. Not a PlatformService / 3. Owner does it
**A:** "1. Doing it is using"

### 2026-12-08 · Q3
**Q:** [add-statement · approval] Statement 0023: "creates", "manages" and "shares" are now one relation "creates, manages, shares" (ProductTeam → PlatformResource, level 4) in ACME B v1.0. 2 existing UAT items were adapted, 1 is new, and all UATs pass offline. Do you approve? To change the statement, name or definition, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** "Approve"
