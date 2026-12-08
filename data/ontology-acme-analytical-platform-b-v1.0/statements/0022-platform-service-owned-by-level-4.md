# 0022 · PlatformService "owned by" PlatformTeam moves to level 4

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /change-relation PlatforService "owned by" "PlatformTeam" Move it to level-4

## Refinements

None. "PlatforService" is read as PlatformService.

## Conflicts

No contradiction. The level belongs to the relation `:ownedBy`, which is at level 1 and is used by three pairs: PlatformService and PlatformTeam (statement 0011), PlatformResource and ProductTeam (0012), AcmeAnalyticalPlatform and PlatformTeam (0020). The diagram has no level for a single "only" rule: a `:level` on the rule hides its arrow at every level.

Tried on copies:

- **Committed UATs:** all pass offline with A, B and C. The reasoner ignores levels.
- **A:** 2 items are asked at level 1, require `:ownedBy` and name only "owns", so a live run can hide the relation (own reading of the code, not run live): `Q1-who-owns-a-resource` (0012), `Q1-who-owns-the-platform` (0020).
- **B and C:** no impacted item. The rules stay on `:ownedBy`, so the domain expert can still tell at level 1 who owns a PlatformService.
- The definition of `:PlatformTeam`, at level 1, still says that each PlatformService is owned by exactly one PlatformTeam.
- With B and C, PlatformService has no arrow at levels 1 to 3. Spec 0022 of the diagram editor routed that arrow on purpose; its tests do not depend on it.

## Alternatives

**A. All pairs.** `:ownedBy` and, added by Claude, its inverse `:owns`: `:level` 1 → 4. All three "owned by" arrows are shown at level 4 only. The 2 items above are asked at level 4.

**B. Only this pair, with a relation of its own (recommended).** Only this arrow moves to level 4, and no rule is lost. Cost: one more relation, with the label "service owned by". That a Team is the owner does not make it the "service owner" by itself (Unknown).

```turtle
:PlatformService rdfs:subClassOf [ a owl:Restriction ;
    owl:onProperty :ownedBy ; owl:allValuesFrom :PlatformTeam ; :level 4 ] .   # the level hides this arrow

:serviceOwnedBy a owl:ObjectProperty ;
    rdfs:label "service owned by"@en ;
    skos:definition "Relates a PlatformService to the PlatformTeam that owns it."@en ;
    rdfs:subPropertyOf :ownedBy ;
    rdfs:domain :PlatformService ; rdfs:range :PlatformTeam ;
    :level 4 ; :status :DRAFT .
```

**C. Only hide the arrow.** The `:level 4` on the rule, without a new relation. The arrow is shown at no level, not even level 4.

Not offered: moving the rules themselves to the new relation. Then `S2-owned-by-exactly-one` and `S3-owner-is-a-platform-team` (0011) fail, which needs a new MAJOR version.

## Proposed UATs

For B only, both pass on the copy, and both were added with B:

- `S1-service-owner-is-an-owner`: if Snowflake is "service owned by" a Team, that Team is an owner of Snowflake and a PlatformTeam. True
- `S2-resource-has-no-service-owner`: a PlatformResource can be "service owned by" a PlatformTeam. False

## Decision

Alternative B with its two UATs, picked by the user on 2026-12-08. After the change was applied, the user kept it and set `:serviceOwnedBy` to CONFIRMED.

## Result

- `:serviceOwnedBy` is new: label "service owned by", a subproperty of `:ownedBy`, domain `:PlatformService`, range `:PlatformTeam`, level 4. Status: DRAFT → CONFIRMED.
- The rule PlatformService "owned by" only PlatformTeam (statement 0011): no level → `:level 4` on the rule, which hides its arrow. Its meaning and the "exactly one" rule are unchanged.
- `:ownedBy` and `:owns` are unchanged (level 1, CONFIRMED), and so are the other two pairs.
- New items `S1-service-owner-is-an-owner` and `S2-resource-has-no-service-owner` in [uat-statement-0022-platform-service-owned-by-level-4.yaml](../UAT/uat-statement-0022-platform-service-owned-by-level-4.yaml).
- Diagram: the arrow "owned by only" from PlatformService to PlatformTeam is gone at all levels; "service owned by" is drawn at level 4. The layout files were not changed, so the editor reports this until they are saved.

## Q&A log

### 2026-12-08 · Q1
**Q:** [change-relation · approval] How should PlatformService "owned by" PlatformTeam move to level 4? The relation "owned by" is shared with PlatformResource → ProductTeam and ACME analytical platform → PlatformTeam. UAT items changed: 2 with "all three pairs", otherwise 0. For any other wish, such as another name for the new relation, type it under Other.
**Options offered:** Only this pair (Recommended) / All three pairs / Only hide the arrow / Cancel
**A:** "Only this pair (Recommended)"

### 2026-12-08 · Q2
**Q:** [change-relation · validation] Do you want to keep the change to PlatformService "owned by" PlatformTeam? Its arrow is now hidden at levels 1-3, and the new relation "service owned by" (status now: DRAFT, used by this pair only) shows it at level 4. All UATs pass. You can look at the diagram first and answer later; for a change, type it under Other.
**Options offered:** Keep, set to CONFIRMED / Keep, leave as DRAFT / Undo the change
**A:** "Keep, set to CONFIRMED"
