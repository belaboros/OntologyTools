# 0036 · EngineerLabBudget

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term EngineerLabBudget "A Budget that an engineer may get from his/her Department for one period, to learn and try new features of the platform in the LAB environment."

Given in one message together with statement 0035, which it builds on.

## Refinements

### 2026-12-08

> An engineer who is member of a PlatformTeam and got an EngineerLabBudget can create PlatformResources in the LAB environment.

Given as the answer to Q4 of [0035](0035-engineer.md), in place of the UATs offered there. Read as an addition to the description, and as a UAT.

## Conflicts

The original description fits: Budget, Department, Engineer and LAB exist, and no term has the same meaning. ACME v4.0 has a similar term, PersonalEngineerBudget.

**The refinement contradicts statements 0004 and 0023.** An Engineer with an EngineerLabBudget "can create PlatformResources", but whoever creates, manages or shares something is a ProductTeam (domain of `:createsManagesShares`), and an Engineer is never a Team (statement 0035). Offline reasoner: an Engineer who creates a PlatformResource is False.

**It touches statement 0012**: "Each PlatformResource is owned by exactly one ProductTeam", and by nothing else (its Q1 names a single engineer as the example). An Engineer can then create a resource but not own it.

Ways out offered, tried on a copy:

1. Engineers can create, a ProductTeam owns: the domain of `:createsManagesShares` becomes ProductTeam or Engineer. Statement 0012 stays. All existing UATs pass. A PlatformTeam that creates a resource is still False. For the resource of an Engineer who is only in a PlatformTeam, some ProductTeam must be the owner; which one is open.
2. Engineers can create and own: also, a PlatformResource is owned by exactly one ProductTeam or Engineer. Breaks the committed UAT `S1-owned-by-exactly-one` of statement 0012 (True becomes Unknown), so it needs a new MAJOR version of the ontology directory.
3. Drop the refinement: the budget is for learning and trying features in LAB; creating PlatformResources stays with ProductTeams. Nothing existing changes.

**Chosen: 2** (Q1), although 1 was recommended.

## Alternatives

In both, because of the chosen way out (new version directory v2.0):

```turtle
# before: :ProductTeam alone in all three places
:createsManagesShares rdfs:domain [ a owl:Class ; owl:unionOf ( :ProductTeam :Engineer ) ] .
:PlatformResource rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:allValuesFrom [ a owl:Class ; owl:unionOf ( :ProductTeam :Engineer ) ] ] ,
    [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:qualifiedCardinality 1 ; owl:onClass [ a owl:Class ; owl:unionOf ( :ProductTeam :Engineer ) ] ] .
```

- Claude's addition: the diagram does not draw an "only" rule with a union, so the arrow PlatformResource "owned by only" ProductTeam would disappear. A relation `:resourceOwnedBy` ("resource owned by", level 1, under `:ownedBy`) draws it instead, the pattern of `:serviceOwnedBy` (statement 0022).
- The definitions of PlatformResource and `:createsManagesShares` say "a ProductTeam or an Engineer" instead of "a ProductTeam".
- `S1-owned-by-exactly-one` of statement 0012 becomes "Every PlatformResource is owned by exactly one ProductTeam or Engineer.", asked at level 3.

**A. The budget and its rules.** Label "EngineerLabBudget", level 3, the description as `skos:definition`.

```turtle
:EngineerLabBudget a owl:Class ;
    rdfs:subClassOf :Budget ,
        [ a owl:Restriction ; owl:onProperty :allocatedBy ; owl:qualifiedCardinality 1 ; owl:onClass :Department ] ,   # and only
        [ a owl:Restriction ; owl:onProperty :allocatedTo ; owl:qualifiedCardinality 1 ; owl:onClass :Engineer ] ,     # and only
        [ a owl:Restriction ; owl:onProperty :paysFor ; owl:hasValue :LAB ; :level 4 ] ,
        [ a owl:Restriction ; owl:onProperty :paysFor ; owl:allValuesFrom [ owl:unionOf ( :PlatformResource [ owl:oneOf ( :LAB ) ] ) ] ; :level 4 ] .
:allocatedTo a owl:ObjectProperty ; :level 3 .
:hasBudget a owl:ObjectProperty ; owl:inverseOf :allocatedTo ; :level 4 .
:EngineerLabBudget owl:disjointWith :WorkloadBudget , :CollectiveLabBudget .
```

Follows: the budget is for one Engineer, comes from one Department of either kind, and pays for no Environment but LAB. An Engineer who creates a PlatformResource is possible, but the sentence "can create" cannot be shown as True. Claude's additions: that LAB is the only Environment it pays for (as for CollectiveLabBudget), and that it is never one of the other two budgets.

**B. A with the permission (recommended).**

```turtle
:canCreateResourcesIn a owl:ObjectProperty ; :level 3 .
[ a owl:Restriction ; owl:onProperty :hasBudget ; owl:someValuesFrom :EngineerLabBudget ]
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :canCreateResourcesIn ; owl:hasValue :LAB ] .
```

Follows: also, whoever has an EngineerLabBudget can create PlatformResources in LAB, whatever the kind of their Teams. Not stated: that an Engineer without one cannot. Cost: one more relation; the rule draws no arrow.

Text only in both: "for one period", "to learn and try new features", and that the Department is the Engineer's own. A rule for the last one (a property chain to `:worksIn`) is not allowed in OWL 2 DL together with "exactly one Department".

**Recommended: B.** Only B can answer the user's own UAT with True.

Both were tried on a copy: they parse, the classes can have members, and the only existing UAT item that fails is `S1-owned-by-exactly-one` of statement 0012.

## Proposed UATs

Verdicts from the offline reasoner.

| # | UAT | A | B |
|---|-----|---|---|
| 1 | An Engineer who is a member of a PlatformTeam and got an EngineerLabBudget can create PlatformResources in the LAB environment. (the user's) | – | True |
| 2 | An EngineerLabBudget pays for PRD. | False | False |
| 3 | One EngineerLabBudget can be allocated to two different Engineers. | False | False |
| 4 | Every Engineer has an EngineerLabBudget. | Unknown | Unknown |
| 5 | A PlatformTeam can own a PlatformResource. | False | False |
| 6 | The EngineerLabBudget of an Engineer is allocated by the Department the Engineer works in. | Unknown | Unknown |

Picked: all six, 1 without a question because it is the user's. Not a UAT: a PlatformResource owned by a ProductTeam and an Engineer at once breaks the rule "exactly one" (Claude's reading), but the reasoner answers Unknown.

## Decision

Alternative B with all six UATs. Engineers can create and own PlatformResources (way out 2), in the new version directory v2.0. Approved on 2026-12-08; no reason was given.

## Result

- New directory `data/ontology-acme-analytical-platform-b-v2.0`, copied from v1.0 after statement 0035, because an already committed UAT item breaks. This record was moved there.
- Added the class `:EngineerLabBudget`, a kind of `:Budget` (level 3), and the relations `:allocatedTo` (level 3), its inverse `:hasBudget` (level 4), `:canCreateResourcesIn` (level 3) and `:resourceOwnedBy` (level 1, under `:ownedBy`, for the diagram). All CONFIRMED.
- Added the rules that an EngineerLabBudget is allocated by exactly one Department and to exactly one Engineer, and by and to nothing else; pays for LAB and otherwise only for PlatformResources; is never a WorkloadBudget or a CollectiveLabBudget; and that whoever has one can create PlatformResources in LAB.
- Changed `:createsManagesShares` (statements 0004 and 0023): its domain is ProductTeam or Engineer (before: ProductTeam). Its definition and that of `:PlatformResource` name the Engineer too.
- Changed the rules of statement 0012: a PlatformResource is owned by exactly one ProductTeam or Engineer, and by nothing else (before: ProductTeam).
- Added [uat-statement-0036-engineer-lab-budget.yaml](../UAT/uat-statement-0036-engineer-lab-budget.yaml): `S1-can-create-in-lab`, `S2-pays-for-prd`, `S3-two-engineers`, `S4-every-engineer-has-one`, `S5-platform-team-owns-resource`, `S6-budget-from-own-department`.
- Changed `S1-owned-by-exactly-one` of statement 0012: "exactly one ProductTeam or Engineer" (before: "exactly one ProductTeam"), level 3 (before: 1).
- "For one period", the purpose, and that the Department is the Engineer's own are in the definition only.
- The layout files were not changed; the saved connection points of the old arrow "owned by only" from PlatformResource to ProductTeam no longer apply.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · conflict] You added that an Engineer in a PlatformTeam who got an EngineerLabBudget can create PlatformResources in LAB. This contradicts statements 0004 and 0023 (only ProductTeams create, manage and share PlatformResources) and raises who owns them (statement 0012: exactly one ProductTeam, nothing else). How should this be resolved? To use your own wording, type it under Other.
**Options offered:** Create, not own (Recommended) / Create and own / Drop the added sentence
**A:** Create and own

### 2026-12-08 · Q2
**Q:** [define-term · modelling alternative] How should EngineerLabBudget be modelled? Both options create the new version directory v2.0, where Engineers can create and own PlatformResources and the UAT of statement 0012 is adapted to "exactly one ProductTeam or Engineer". To change a definition, the level (now 3) or the statement itself, type it under Other.
**Options offered:** B. Budget plus permission (Recommended) / A. Budget and its rules
**A:** B. Budget plus permission (Recommended)

### 2026-12-08 · Q3
**Q:** [define-term · UATs] Which of these UATs for EngineerLabBudget should be added as well? All work with both models.
**Options offered:** 2. Pays for PRD / 3. Two Engineers / 4. Every Engineer has one / 5. PlatformTeam owns a resource
**A:** 2. Pays for PRD, 3. Two Engineers, 4. Every Engineer has one, 5. PlatformTeam owns a resource

### 2026-12-08 · Q4
**Q:** [define-term · UATs] Should UAT 6 be added too: "The EngineerLabBudget of an Engineer is allocated by the Department the Engineer works in", with the answer Unknown?
**Options offered:** No / Yes
**A:** Yes

### 2026-12-08 · Q5
**Q:** [define-term · approval] Statement 0036 added EngineerLabBudget in the new directory v2.0: from exactly one Department, to exactly one Engineer, paying for LAB only, and whoever has one can create PlatformResources in LAB. PlatformResources can now be created and owned by an Engineer too, and the UAT of statement 0012 was adapted. 6 UAT items were added and all UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
