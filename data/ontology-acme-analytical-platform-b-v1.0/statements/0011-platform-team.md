# 0011 · PlatformTeam

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term PlatformTeam "A Team that builds, operates, exposes and owns PlatformServices. The PlatformServices are operated and owned by multiple PlatformTeams"

## Refinements

### 2026-12-08

> Each PlatformService is created, operated, owned and exposed by exactly one PlatformTeam.

Given as the answer to Q1. Read as an addition to the description: it settles "multiple" as "the services together are spread over several teams", each service having exactly one.

### 2026-12-08, second

> /define-term PlatformTeam "A kind of Team (class) that can own a PlatformService. Each PlatformService is owned by exactly one PlatformTeam"

Given in place of an answer to Q4–Q6. Read as a replacement of the whole description: building, operating and exposing are dropped; no reason given. "Can own": a PlatformTeam does not have to own a service.

## Conflicts

No contradiction. The ontology has no such term and no synonym, and no relations for building, operating, exposing or owning. Team (statement 0004) and PlatformService (statement 0003) exist and are reused.

Two points to know, neither a conflict with the description:

- Whoever uses the platform is a ProductTeam (statement 0004). So a PlatformTeam that uses the platform is a ProductTeam too (checked with the reasoner). The description does not say whether a Team can be both, so no alternative separates them.
- "Multiple" has two readings (own reading): the services together are spread over several teams, or each single service has several teams. Alternative D is the second reading.

ACME v4.0 has `:PlatformTeam`, "Team that builds, runs and owns PlatformServices.", a kind of Team that is never a ProductTeam. There every PlatformService is owned by some PlatformTeam.

### With the refinement

**"created" contradicts statement 0004 if it is the existing relation `:creates`.** Statement 0004 (third wording together with the first): "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage and share PlatformResources". In the ontology, whatever is created is a PlatformResource, and nothing is both a PlatformResource and a PlatformService. The reasoner answers False to "a Team creates PS-A".

Ways out offered:

1. "created" means "builds", the word of the original description (recommended). Statement 0004 stays as it is.
2. Widen `:creates` to both kinds of team and both kinds of thing. This changes the model of statement 0004: its domain and range become unions, and only creating a PlatformResource counts as using the platform. No existing UAT breaks (tried on a copy). The diagram would also draw ProductTeam creates PlatformService and PlatformTeam creates PlatformResource.

Choice: none needed. The second refinement no longer says "created".

### With the second refinement

None found. There is no relation for owning yet. The definition of DataProduct (statement 0005) mentions an "owner", so things other than PlatformServices have owners too; alternative G makes that harder to model later.

## Alternatives

A–D were proposed for the original description and not picked. E and F were proposed for the first refinement and not picked. G and H are for the second one.

### G and H: with the second refinement

Both: `:PlatformTeam`, label "PlatformTeam", a kind of Team, level 1, definition "A kind of Team that can own a PlatformService. Each PlatformService is owned by exactly one PlatformTeam.", and the relations `:owns` and `:ownedBy`, also at level 1. Both were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0010.

```turtle
:PlatformTeam a owl:Class ; rdfs:subClassOf :Team .
:ownedBy a owl:ObjectProperty ; owl:inverseOf :owns .
:PlatformService rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :ownedBy ;
    owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :PlatformTeam ] .
```

**G. "owns" is only for PlatformTeams and PlatformServices.**

```turtle
:owns a owl:ObjectProperty ; rdfs:domain :PlatformTeam ; rdfs:range :PlatformService .
```

Follows: whoever owns anything is a PlatformTeam, and what is owned is a PlatformService. Diagram: an arrow PlatformTeam "owns" PlatformService. Cost: a ProductTeam that owns a PlatformResource is a contradiction until domain and range are widened.

**H. "owns" is general, the rule is on PlatformService (recommended).**

```turtle
:owns a owl:ObjectProperty .
:PlatformService rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:allValuesFrom :PlatformTeam ] .
```

Follows: whoever owns a PlatformService is a PlatformTeam. Open: who owns other things. Diagram: an arrow PlatformService "owned by only" PlatformTeam, none in the other direction. Cost: one more rule, and "can own" is only in the definition.

In both: the diagram does not draw "exactly one". The reasoner checks the "at most one" half; a service without a known owner is not an error.

**Recommended: H.** It says the same about PlatformServices and leaves "owns" free for other owners, such as the owner of a DataProduct.

### E and F: with the refinement

Both: a kind of Team, level 1, the four relations of B, their reverse relations, and exactly one PlatformTeam per PlatformService for each of the four. Sketched with `:builds`. Both were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0010.

Proposed definition, because "operated and owned by multiple PlatformTeams" could be read as several teams per service: "A Team that builds, operates, exposes and owns PlatformServices. There are multiple PlatformTeams; each PlatformService is built, operated, exposed and owned by exactly one of them."

**E. Exactly one team per activity.** Each service has one builder, one operator, one exposer and one owner. They may be different teams.

```turtle
:PlatformTeam a owl:Class ; rdfs:subClassOf :Team .
:owns a owl:ObjectProperty ; rdfs:domain :PlatformTeam ; rdfs:range :PlatformService .   # the same for :builds, :operates, :exposes
:ownedBy a owl:ObjectProperty ; owl:inverseOf :owns .   # the same for :builtBy, :operatedBy, :exposedBy
:PlatformService rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :ownedBy ;
    owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :PlatformTeam ] .   # the same for the other three
```

Follows: two different teams cannot both own PS-A. Open: whether the operator is the owner. Cost: allows four different teams for one service.

**F. One team does all four (recommended).** E, and whoever builds, operates or exposes a service also owns it. As there is only one owner, it is the same team.

```turtle
# E, and:
:builds rdfs:subPropertyOf :owns .   # the same for :operates, :exposes
```

Follows: also, the operator of PS-A owns it, and no other team can operate it. Cost: one team operating what another owns becomes a contradiction.

In both: the diagram draws the four arrows from PlatformTeam to PlatformService, not the "exactly one". The reasoner checks the "at most one" half; a service without a known team is not an error. "owns" is reserved for PlatformServices, as in B.

**Recommended: F.** "Created, operated, owned and exposed by exactly one PlatformTeam" reads as one team for all four.

### A–D: with the original description

In all four: IRI `:PlatformTeam`, label "PlatformTeam", a kind of Team, the user's description as the definition, level 1. All were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0010.

**A. A kind of Team, the rest in the text only.**

```turtle
:PlatformTeam a owl:Class ; rdfs:subClassOf :Team .
```

Follows: what holds for every Team holds for PlatformTeams. Diagram: an arrow to Team. Cost: the reasoner knows no link between PlatformTeam and PlatformService.

**B. A, and the four relations.** Whoever builds, operates, exposes or owns something is a PlatformTeam, and that something is a PlatformService. The same pattern as creates, manages and shares in statement 0004.

```turtle
# A, and:
:builds a owl:ObjectProperty ; rdfs:domain :PlatformTeam ; rdfs:range :PlatformService .   # the same for :operates, :exposes, :owns
```

Follows: who operates PS-A is a PlatformTeam. Open: whether every service has a team. Diagram: also four arrows to PlatformService. Cost: "owns" is reserved for services. A ProductTeam that owns a PlatformResource would be a contradiction until domain and range are widened.

**C. B, and every PlatformService is operated and owned by at least one PlatformTeam (recommended).** Reads "multiple" as: the services together are spread over several teams. That part stays in the definition text.

```turtle
# B, and:
:operatedBy a owl:ObjectProperty ; owl:inverseOf :operates .
:ownedBy a owl:ObjectProperty ; owl:inverseOf :owns .
:PlatformService rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :operatedBy ; owl:someValuesFrom :PlatformTeam ] ,
    [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:someValuesFrom :PlatformTeam ] .
```

Follows: also, the two rules themselves. Open: whether one service can have several teams (allowed, not required). Diagram: also two arrows back, "operated by some" and "owned by some". Cost: as B, and two more relations. The reasoner keeps the rules as stated facts: a service without a known team is not an error.

**D. B, and every PlatformService is operated and owned by at least two PlatformTeams.** Reads "multiple" as: each single service has several teams.

```turtle
# as C, but with "at least two":
    [ a owl:Restriction ; owl:onProperty :ownedBy ;
      owl:minQualifiedCardinality "2"^^xsd:nonNegativeInteger ; owl:onClass :PlatformTeam ]   # the same for :operatedBy
```

Follows: also, the two rules themselves, as stated facts only. Diagram: as B; the count rules are not drawn. Cost: as C, and wrong if a service such as PS-A has just one owning team.

**Recommended: C.** It covers both sentences and is true whether a service has one team or several.

## Proposed UATs

### For G and H

Verdicts from the offline reasoner. 1, 2 and 7 were already picked (Q2, Q3) and still fit.

| # | UAT | G | H |
|---|-----|---|---|
| 1 | Question: What does a PlatformTeam do? (picked) | – | – |
| 2 | A PlatformTeam is a Team. (picked) | True | True |
| 7 | Every PlatformService is owned by exactly one PlatformTeam. (picked) | True | True |
| 8 | Two different PlatformTeams can own the same PlatformService. | False | False |
| 10 | Every PlatformTeam owns a PlatformService. | Unknown | Unknown |
| 11 | Whoever owns a PlatformService is a PlatformTeam. (picked) | True | True |
| 12 | A ProductTeam owns a PlatformResource. | False | Unknown |

### For E and F

Verdicts from the offline reasoner. 1, 2 and 7 were already picked (Q2, Q3); 7 is the user's own.

| # | UAT | E | F |
|---|-----|---|---|
| 1 | Question: What does a PlatformTeam do? (picked) | – | – |
| 2 | A PlatformTeam is a Team. (picked) | True | True |
| 7 | Every PlatformService is owned by exactly one PlatformTeam. (picked) | True | True |
| 8 | Two different PlatformTeams can own the same PlatformService. | False | False |
| 9 | A PlatformService can be operated by another PlatformTeam than the one that owns it. | Unknown | False |

### For A–D

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run. "–": a relation it needs does not exist there.

| # | UAT | A | B | C | D |
|---|-----|---|---|---|---|
| 1 | Question: What does a PlatformTeam do? | – | – | – | – |
| 2 | A PlatformTeam is a Team. | True | True | True | True |
| 3 | Whoever operates a PlatformService is a PlatformTeam. | – | True | True | True |
| 4 | Every PlatformService is owned by at least one PlatformTeam. | – | – | True | Unknown |
| 5 | Every PlatformService is owned by at least two PlatformTeams. | – | – | Unknown | True |
| 6 | Every PlatformTeam is a ProductTeam. | Unknown | Unknown | Unknown | Unknown |

UAT 4 in D follows in OWL (own reading: at least two includes at least one), but the reasoner of this repo does not conclude it.

## Decision

Alternative H ("owns" is general, the rule is on PlatformService) for the second refinement, with UATs 1, 2, 7 and 11. Approved on 2026-12-08, at level 1.

## Result

- Added the class `:PlatformTeam`, a subclass of `:Team`, and the relations `:owns` and `:ownedBy` (its inverse), without domain and range. All level 1, CONFIRMED.
- Added two rules to `:PlatformService` (statement 0003): it is owned by exactly one PlatformTeam, and only by PlatformTeams.
- Added [uat-statement-0011-platform-team.yaml](../UAT/uat-statement-0011-platform-team.yaml): `Q1-what-does-a-platform-team-do`, `S1-platform-team-is-a-team`, `S2-owned-by-exactly-one`, `S3-owner-is-a-platform-team`.
- "Can own" is in the definition only. Open: which team owns which service, who owns other things, and whether a Team can be both a PlatformTeam and a ProductTeam.
- Partly changed by 0022: the arrow of the "only" rule is hidden; `:serviceOwnedBy` draws the ownership at level 4. The rules still hold.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term PlatformTeam (a Team that builds, operates, exposes and owns PlatformServices) be modelled? To change the name, the description or the level (now 1), type it under Other.
**Options offered:** C. Every service has a team (Recommended) / D. Two or more per service / B. Four relations / A. Kind of Team only
**A:** Each PlatformService is created, operated, owned and exposed by exactly one PlatformTeam.

### 2026-12-08 · Q2
**Q:** [define-term · UATs, 1 of 2] Which of these UATs about what a PlatformTeam is and does should be added?
**Options offered:** 1. What does it do? / 2. Is a Team / 3. Operator is a PlatformTeam
**A:** 1. What does it do?, 2. Is a Team

### 2026-12-08 · Q3
**Q:** [define-term · UATs, 2 of 2] Which of these UATs about the number of teams and the limits of PlatformTeam should be added? Each gets the expected answer of the alternative you pick.
**Options offered:** 4. At least one owner / 5. At least two owners / 6. Is a ProductTeam / None of these
**A:** Every PlatformService is owned by exactly one PlatformTeam

### 2026-12-08 · Q4
**Q:** [define-term · conflict] "Created" in your new sentence clashes with statement 0004, where only ProductTeams create, and only PlatformResources. What should "a PlatformService is created by a PlatformTeam" become?
**Options offered:** 1. It means "builds" (Recommended) / 2. Widen "creates"
**A:** Not answered; the user closed the dialog and gave the second refinement.

### 2026-12-08 · Q5
**Q:** [define-term · modelling alternative] Each PlatformService has exactly one PlatformTeam that builds, operates, exposes and owns it. Must it be the same team for all four? To change the wording, the proposed definition or the level (now 1), type it under Other.
**Options offered:** F. One team does all four (Recommended) / E. One team per activity
**A:** Not answered (see Q4).

### 2026-12-08 · Q6
**Q:** [define-term · UATs] You already have "What does a PlatformTeam do?", "A PlatformTeam is a Team" and "Every PlatformService is owned by exactly one PlatformTeam". Which others should be added?
**Options offered:** None, the three are enough / 8. Two owners / 9. Operator is not the owner
**A:** Not answered (see Q4).

### 2026-12-08 · Q7
**Q:** [define-term · modelling alternative] PlatformTeam becomes a kind of Team, and each PlatformService is owned by exactly one PlatformTeam. May "owns" later be used for other things too, such as a ProductTeam owning a Dashboard? To change the description or the level (now 1), type it under Other.
**Options offered:** H. "Owns" is general (Recommended) / G. "Owns" only for services
**A:** H. "Owns" is general (Recommended)

### 2026-12-08 · Q8
**Q:** [define-term · UATs] These three are already picked: "What does a PlatformTeam do?", "A PlatformTeam is a Team" and "Every PlatformService is owned by exactly one PlatformTeam". Which others should be added? If the three are enough, type that under Other.
**Options offered:** 8. Two owners / 10. Every team owns one / 11. Owner is a PlatformTeam / 12. ProductTeam owns a resource
**A:** 11. Owner is a PlatformTeam

### 2026-12-08 · Q9
**Q:** [define-term · approval] Statement 0011 added the concept PlatformTeam (a kind of Team), the relations "owns" and "owned by", the rule that each PlatformService is owned by exactly one PlatformTeam and by nothing else, and 4 UATs, all at level 1. All UATs pass offline. Do you approve? For another definition or level, or any other change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
