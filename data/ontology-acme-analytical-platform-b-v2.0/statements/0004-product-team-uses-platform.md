# 0004 · A ProductTeam uses the platform for its PlatformResources

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage, operate and share PlatformResources"

## Refinements

### 2026-12-08

> "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage and share PlatformResources"

Given by the user in place of an answer to Q1–Q3. "operate" was dropped; no reason given.

### 2026-12-08, second

> Teams who use the AcmeAnalyticalPlatform are ProductTeams

Given as the answer to Q4. Read as an addition to the wording above, because the UATs picked in the same answer (Q5, Q6) are still about using the platform and sharing PlatformResources. New: the concept Team, and using the platform is what makes a Team a ProductTeam.

### 2026-12-08, third

> The AcmeAnalyticalPlatform can be used by ProductTeams.

Given as the answer to Q7. Read together with the earlier wordings and the UATs picked in Q5, Q6 and Q8: a ProductTeam may use the platform but does not have to; a Team that does use it is a ProductTeam.

## Conflicts

None found (own reading: apart from `:AcmeAnalyticalPlatform`, every term is new, so the reasoner has nothing to compare before modelling). `:AcmeAnalyticalPlatform` (statement 0001) is reused.

## Alternatives

A–D were proposed for the first refinement and not picked. E–G were proposed for the first two refinements together and not picked. H and I were proposed for all three.

### H and I: with the third refinement

Tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0003. E and G cannot pass the picked UAT 8; F says that every ProductTeam uses the platform, which is stricter than "can".

**H. Use is optional (recommended).** A ProductTeam may use the platform. Whoever does use it is a ProductTeam, and whoever creates, manages or shares a PlatformResource uses it.

```turtle
:uses a owl:ObjectProperty .
:Team a owl:Class .
:ProductTeam a owl:Class ; rdfs:subClassOf :Team .
:PlatformResource a owl:Class .
[] a owl:AllDisjointClasses ; owl:members ( :Team :PlatformResource :PlatformService :Environment ) .
[] a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ; rdfs:subClassOf :ProductTeam .
:creates a owl:ObjectProperty ; rdfs:range :PlatformResource ; rdfs:domain :ProductTeam ,
    [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .   # the same for :manages, :shares
```

Follows: a Team that uses the platform is a ProductTeam. Open: whether a given ProductTeam uses it. Cost: "can" is only in the definitions; a single engineer who uses the platform would be taken to be a ProductTeam.

**I. "Can use" as its own relation.** Like H, and every ProductTeam has the possibility to use the platform.

```turtle
:canUse a owl:ObjectProperty .   # added to H
:uses rdfs:subPropertyOf :canUse .
:ProductTeam rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :canUse ; owl:hasValue :AcmeAnalyticalPlatform ] .
```

Follows: also, every ProductTeam can use the platform. Cost: two similar relations to keep apart.

**Recommended: H.** It leaves use optional without a second relation.

### E–G: with the second refinement

Tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0003. All three add the classes `:Team`, `:ProductTeam` (a kind of Team) and `:PlatformResource`, the relations `:uses`, `:creates`, `:manages` and `:shares`, and a separation the statement does not say in words:

```turtle
[] a owl:AllDisjointClasses ; owl:members ( :Team :PlatformResource :PlatformService :Environment ) .
```

**E. Exact definition.** A ProductTeam is a Team that uses the platform. Only ProductTeams create, manage and share.

```turtle
:ProductTeam rdfs:subClassOf :Team , [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] ;
    owl:equivalentClass [ a owl:Class ; owl:intersectionOf ( :Team
        [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] ) ] .
:creates rdfs:domain :ProductTeam ; rdfs:range :PlatformResource .   # the same for :manages, :shares
```

Follows in OWL (own reading): a Team that uses the platform is a ProductTeam. The reasoner of this repo does not use `owl:intersectionOf` and answers Unknown. Cost: no offline UAT can protect the new wording.

**F. Every user is a ProductTeam (recommended).** Whoever uses the platform is a ProductTeam, and so a Team. Only ProductTeams create, manage and share.

```turtle
:ProductTeam rdfs:subClassOf :Team ;
    owl:equivalentClass [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
:creates rdfs:domain :ProductTeam ; rdfs:range :PlatformResource .   # the same for :manages, :shares
```

Follows: a Team that uses the platform is a ProductTeam, and every ProductTeam uses it. Cost: says slightly more than the words; a single engineer who uses the platform would be taken to be a ProductTeam.

**G. Exact definition, others may create too.** `:ProductTeam` as in E; whoever creates, manages or shares is only known to use the platform.

```turtle
:creates rdfs:range :PlatformResource ; rdfs:domain
    [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .   # the same for :manages, :shares
```

Follows: whoever shares a resource uses the platform. Open: whether it is a ProductTeam. Cost: as E, and "who can share?" has no clear answer.

**Recommended: F.** The only form in which the new wording is checked by the reasoner; no statement so far mentions a user that is not a team.

### A–D: with the first refinement only

For the refined wording; the first wording had the same four alternatives with `:operates` (D: `:Operating`) as well.

Labels, definitions, `:level 1` and `:status` are left out of the sketches. All four were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0003.

All four add the classes `:ProductTeam` and `:PlatformResource`, the relation `:uses`, and a separation the statement does not say in words: nothing is two of ProductTeam, PlatformResource, PlatformService and Environment.

```turtle
:uses a owl:ObjectProperty .
:PlatformResource a owl:Class .
[] a owl:AllDisjointClasses ; owl:members ( :ProductTeam :PlatformResource :PlatformService :Environment ) .
```

**A. Every team uses it; only teams do the three things (recommended).**

```turtle
:ProductTeam a owl:Class ; rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
:creates a owl:ObjectProperty ; rdfs:domain :ProductTeam ; rdfs:range :PlatformResource .   # the same for :manages, :shares
```

Follows: every ProductTeam uses the platform; whoever creates, manages or shares something is a ProductTeam, and that something is a PlatformResource. Cost: if single engineers may create resources later, the domain must be widened.

**B. A team can use it; use follows from doing.** Like A, but a team uses the platform only once it does one of the three things.

```turtle
:ProductTeam a owl:Class .
:creates a owl:ObjectProperty ; rdfs:range :PlatformResource ; rdfs:domain :ProductTeam ,
    [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .   # the same for the other two
```

Follows: a team that creates a resource uses the platform. Open: whether a team without any resource uses it. Cost: "a ProductTeam uses the platform" is no longer a general rule.

**C. Every team uses it; others may do the three things too.** Like A, but the doer is only known to use the platform, not to be a ProductTeam.

```turtle
:creates a owl:ObjectProperty ; rdfs:range :PlatformResource ; rdfs:domain
    [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .   # the same for the other two; :ProductTeam as in A
```

Follows: whoever creates a resource uses the platform. Open: whether it is a ProductTeam. Cost: the model no longer links ProductTeam to the three relations, only the definitions do.

**D. Each activity is a thing of its own.** A creating, managing or sharing is recorded with who did it and on which resource. `:ProductTeam` as in A.

```turtle
:PlatformActivity a owl:Class ; rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :doneOn ; owl:hasValue :AcmeAnalyticalPlatform ] .
:Creating a owl:Class ; rdfs:subClassOf :PlatformActivity .   # the same for :Managing, :Sharing
:doneOn a owl:ObjectProperty .
:doneBy a owl:ObjectProperty ; rdfs:domain :PlatformActivity ; rdfs:range :ProductTeam .
:concerns a owl:ObjectProperty ; rdfs:domain :PlatformActivity ; rdfs:range :PlatformResource .
```

Follows: whoever does an activity is a ProductTeam and uses the platform. Gain: room for a date, or for whom something is shared with. Cost: four more concepts, and no direct "team creates resource" link.

**Recommended: A.** It is closest to the words and the simplest to read.

## Proposed UATs

### For H and I

Verdicts from the offline reasoner. 1, 7 and 8 were already picked (Q5, Q6, Q8).

| # | UAT | H | I |
|---|-----|---|---|
| 1 | Question: What does a ProductTeam use the AcmeAnalyticalPlatform for? (picked) | – | – |
| 7 | Question: Who can share a PlatformResource? (picked) | – | – |
| 8 | A Team that uses the AcmeAnalyticalPlatform is a ProductTeam. (picked) | True | True |
| 12 | Every ProductTeam uses the AcmeAnalyticalPlatform. | Unknown | Unknown |
| 13 | Every ProductTeam can use the AcmeAnalyticalPlatform. | – | True |

### For E–G

Verdicts from the offline reasoner. Questions are judged only in a live run. 1 and 7 were already picked in Q5 and Q6; 7 is the user's own.

| # | UAT | E | F | G |
|---|-----|---|---|---|
| 1 | Question: What does a ProductTeam use the AcmeAnalyticalPlatform for? (picked) | – | – | – |
| 7 | Question: Who can share a PlatformResource? (picked) | – | – | – |
| 8 | A Team that uses the AcmeAnalyticalPlatform is a ProductTeam. | Unknown | True | Unknown |
| 9 | Every Team is a ProductTeam. | Unknown | Unknown | Unknown |
| 10 | Whoever uses the AcmeAnalyticalPlatform is a ProductTeam. | Unknown | True | Unknown |
| 11 | A Team can be a PlatformResource. | False | False | False |

### For A–D

Verdicts from the offline reasoner. For D, UATs 3, 4 and 6 were run with an activity instead of the direct relation. UAT 1 is a question, judged only in a live run.

| # | UAT | A | B | C | D |
|---|-----|---|---|---|---|
| 1 | Question: What does a ProductTeam use the AcmeAnalyticalPlatform for? | – | – | – | – |
| 2 | Every ProductTeam uses the AcmeAnalyticalPlatform. | True | Unknown | True | True |
| 3 | Whoever creates a PlatformResource uses the AcmeAnalyticalPlatform. | True | True | True | True |
| 4 | Whoever shares a PlatformResource is a ProductTeam. | True | True | Unknown | True |
| 5 | A PlatformService can be a PlatformResource. | False | False | False | False |
| 6 | A ProductTeam that creates a PlatformResource also shares it. | Unknown | Unknown | Unknown | Unknown |

## Decision

Alternative H (use is optional), with UATs 1, 7 and 8 ("None, the three are enough"). Approved on 2026-12-08, at level 1.

Changed on 2026-12-08, after the approval: alternative I (H with `:canUse`), because the diagram can draw "every ProductTeam can use the platform" as an arrow, but not the optional `:uses` (Q12). The UATs stay the same.

## Result

- Added the classes `:Team`, `:ProductTeam` (a kind of Team) and `:PlatformResource`, and the relations `:canUse`, `:uses` (a kind of `:canUse`), `:creates`, `:manages` and `:shares`. All level 1, CONFIRMED.
- Added the rules: every ProductTeam can use the platform (drawn as an arrow at level 1); whoever uses the platform is a ProductTeam; whoever creates, manages or shares something is a ProductTeam and uses the platform; what is created, managed or shared is a PlatformResource; nothing is two of Team, PlatformResource, PlatformService and Environment.
- Added [uat-statement-0004-product-team-uses-platform.yaml](../UAT/uat-statement-0004-product-team-uses-platform.yaml): `Q1-used-for-what`, `Q2-who-can-share`, `S1-team-that-uses-the-platform`. No UAT checks that every ProductTeam can use the platform, that use is optional, or the separation.
- `:creates`, `:manages` and `:shares` have only `:ProductTeam` as their domain, so that the diagram draws them. That they are ways of using the platform is stated in separate rules, unlike in the sketch of H; the meaning is the same.
- Changed by [0013](0013-creates-manages-shares-level-4.md): `:creates`, `:manages` and `:shares` are level 4, and `Q1-used-for-what` and `Q2-who-can-share` are asked at level 4.
- Partly changed by [0023](0023-creates-manages-shares-one-relation.md): the single relation `:createsManagesShares` replaces `:creates`, `:manages` and `:shares` and their three rules; the two UAT items require it.
- Partly changed by [0035](0035-engineer.md): whoever uses the platform is a ProductTeam or an Engineer. A Team that uses it is still a ProductTeam.
- Partly changed by [0036](0036-engineer-lab-budget.md): an Engineer can create, manage and share PlatformResources too.

## Q&A log

### 2026-12-08 · Q1
**Q:** [add-statement · modelling alternative] Statement 0004: how should "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage, operate and share PlatformResources" be modelled? To change the statement or its level (now 1), type it under Other.
**Options offered:** A. Every team, only teams (Recommended) / B. Use follows from doing / C. Others may do it too / D. Activities as things
**A:** Not answered; the user closed the dialog and gave the refined wording.

### 2026-12-08 · Q2
**Q:** [add-statement · UATs, part 1] Statement 0004: which of these UATs about using the platform should be added?
**Options offered:** 1. Used for what? / 2. Every team uses it / 3. Creator uses it
**A:** Not answered (see Q1).

### 2026-12-08 · Q3
**Q:** [add-statement · UATs, part 2] Statement 0004: which of these UATs about teams and resources should be added?
**Options offered:** 4. Sharer is a team / 5. Service is a resource / 6. Creator also operates
**A:** Not answered (see Q1).

### 2026-12-08 · Q4
**Q:** [add-statement · modelling alternative] Statement 0004: how should "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage and share PlatformResources" be modelled? To change the statement or its level (now 1), type it under Other.
**Options offered:** A. Every team, only teams (Recommended) / B. Use follows from doing / C. Others may do it too / D. Activities as things
**A:** Teams who use the AcmeAnalyticalPlatform are ProductTeams

### 2026-12-08 · Q5
**Q:** [add-statement · UATs, part 1] Statement 0004: which of these UATs about using the platform should be added?
**Options offered:** 1. Used for what? / 2. Every team uses it / 3. Creator uses it
**A:** 1. Used for what?

### 2026-12-08 · Q6
**Q:** [add-statement · UATs, part 2] Statement 0004: which of these UATs about teams and resources should be added?
**Options offered:** 4. Sharer is a team / 5. Service is a resource / 6. Creator also shares
**A:** Who can share a PlatformResource?

### 2026-12-08 · Q7
**Q:** [add-statement · modelling alternative] Statement 0004, now with "Teams who use the AcmeAnalyticalPlatform are ProductTeams" added: how should it be modelled? To change the wording, or if the new sentence should replace the first one, type it under Other.
**Options offered:** F. Every user is one (Recommended) / E. Exact definition / G. Exact, others may create
**A:** The AcmeAnalyticalPlatform can be used by ProductTeams.

### 2026-12-08 · Q8
**Q:** [add-statement · UATs] Statement 0004: which UATs should be added besides your two questions ("What does a ProductTeam use the AcmeAnalyticalPlatform for?" and "Who can share a PlatformResource?")? If those two are enough, type that under Other.
**Options offered:** 8. Team that uses it / 9. Every Team / 10. Whoever uses it / 11. Team is a resource
**A:** 8. Team that uses it

### 2026-12-08 · Q9
**Q:** [add-statement · modelling alternative] Statement 0004: a ProductTeam can use the AcmeAnalyticalPlatform but doesn't have to, and a Team that does use it is a ProductTeam. How should this be modelled? If I read your sentences wrongly, type the correction under Other.
**Options offered:** H. Use is optional (Recommended) / I. Own relation "can use"
**A:** H. Use is optional (Recommended)

### 2026-12-08 · Q10
**Q:** [add-statement · UATs] Statement 0004: you already picked "What does a ProductTeam use the platform for?", "Who can share a PlatformResource?" and "A Team that uses the platform is a ProductTeam". Which others should be added?
**Options offered:** None, the three are enough / 12. Every ProductTeam uses it / 13. Every ProductTeam can use it
**A:** None, the three are enough

### 2026-12-08 · Q11
**Q:** [add-statement · approval] Statement 0004 added the concepts Team, ProductTeam and PlatformResource, the relations uses, creates, manages and shares, five rules and 3 UATs, all at level 1. All UATs pass offline. Do you approve? For a new wording, other definitions or another level, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve

### 2026-12-08 · Q12
The user asked: "I would like to see the "ProductTeam uses AcmeAnalyticalPlatform" as an arrow on the diagram from ProductTeam to AcmeanalyticalPlatform. Check why it is not visible." Answer: the editor draws an arrow to an individual only from a `owl:hasValue` rule on a named class with its own `:level`; H only had the reverse rule. `:creates`, `:manages` and `:shares` were not drawn either, because one of their domains was unnamed.

**Q:** [add-statement · change after approval] Statement 0004: the diagram can't draw "ProductTeam uses AcmeAnalyticalPlatform" while use is optional. How should we get the arrow? Options 1 and 2 also make the missing creates, manages and shares arrows visible.
**Options offered:** 1. Every ProductTeam uses it (Recommended) / 2. Add "can use" / 3. Change the editor
**A:** 2. Add "can use"
