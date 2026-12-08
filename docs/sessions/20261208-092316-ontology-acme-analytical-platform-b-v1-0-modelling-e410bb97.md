# Session: ontology-acme-analytical-platform-b-v1.0-modelling

- Date: 2026-12-08 09:23:16
- Session: `e410bb97-e963-494b-9080-629d10f5f71f`
- Exported: 2026-12-08 11:31:15

## Summary

- Goal: define the term PlatformTeam (statement 0011) and the owner of a PlatformResource (statement 0012) in `data/ontology-acme-analytical-platform-b-v1.0`.
- 0011: after two rewordings, PlatformTeam is a kind of Team that can own a PlatformService, and each PlatformService is owned by exactly one PlatformTeam. `:owns` and `:ownedBy` are general; the rules are on `:PlatformService`.
- 0012: `:ownedBy` is reused. Each PlatformResource is owned by exactly one ProductTeam, and by nothing else.
- Outcome: both approved and CONFIRMED, with 4 and 2 new UATs. All 12 UAT sets pass offline; no live run.
- Open: which team owns which service, whether the team that creates a resource owns it, and whether a Team can be both a PlatformTeam and a ProductTeam.

## Transcript

### User

`/define-term` PlatformTeam "A Team that builds, operates, exposes and owns PlatformServices. The PlatformServices are operated and owned by multiple PlatformTeams"

### Claude

**PlatformTeam** is new to this ontology, so I propose creating it. I saved it as a DRAFT in [0011-platform-team.md](data/ontology-acme-analytical-platform-b-v1.0/statements/0011-platform-team.md). `Team` and `PlatformService` already exist and are reused. Building, operating, exposing and owning have no relations yet.

**Fit:** nothing contradicts. Two things to know:
- **"Multiple" can be read two ways.** Either the services *together* are spread over several teams (team X has PS-A, team Y has PS-B), or *each single* service has several teams (X and Y both own PS-A). C and D below show the difference.
- **A team could be both kinds.** Statement 0004 says whoever uses the platform is a ProductTeam, so a PlatformTeam that uses it is also a ProductTeam. You didn't say the two exclude each other, so I don't separate them.

## Alternatives
All four make PlatformTeam a kind of Team (`rdfs:subClassOf`), at level 1, with your description as its definition.

**A. Kind of Team only.** Building, operating, exposing and owning stay in the definition text.
```turtle
:PlatformTeam a owl:Class ; rdfs:subClassOf :Team .
```
- **Gives:** an arrow to Team.
- **Cost:** the reasoner sees no link between PlatformTeam and PlatformService.

**B. A + four relations.** Whoever builds, operates, exposes or owns something is a PlatformTeam, and that something is a PlatformService. Statement 0004 does the same for "creates".
```turtle
:owns a owl:ObjectProperty ; rdfs:domain :PlatformTeam ; rdfs:range :PlatformService .
# the same for :builds, :operates, :exposes
```
- **Gives:** if X operates PS-A, X is a PlatformTeam. It also draws four arrows to PlatformService.
- **Cost:** "owns" is reserved for services. If you later say "a ProductTeam owns a Dashboard", we must widen it first, otherwise it contradicts.

**C. B + every service has a team (recommended).** Every PlatformService is operated by at least one PlatformTeam and owned by at least one. They need not be the same team.
```turtle
:ownedBy owl:inverseOf :owns .   # the same for :operatedBy
:PlatformService rdfs:subClassOf [ a owl:Restriction ;
    owl:onProperty :ownedBy ; owl:someValuesFrom :PlatformTeam ] .
```
- **Gives:** the rule that no service is without an owner or operator, with two arrows back to PlatformTeam. Several teams per service are allowed, not required.
- **Cost:** as B, plus two reverse relations. That there are several teams overall stays in the text. A service with no known team is not reported as an error.

**D. B + every service has two or more teams.** Like C, but with "at least two" (`owl:minQualifiedCardinality 2`).
- **Gives:** shared ownership of each service as a rule.
- **Cost:** wrong as soon as one service has a single owning team. The diagram doesn't draw the count, and the reasoner only repeats the rule; it doesn't count teams.

I recommend **C** because it covers both your sentences and holds whether a service has one team or several.

## Proposed UATs
I tried all four on copies: they parse, and all existing UATs pass offline. "–" means the alternative lacks a relation the UAT needs.

| # | UAT | Protects | A | B | C | D |
|---|---|---|---|---|---|---|
| 1 | What does a PlatformTeam do? *(question, answer judged only in a live run)* | the term | | | | |
| 2 | A PlatformTeam is a Team. | the kind | True | True | True | True |
| 3 | Whoever operates a PlatformService is a PlatformTeam. | who operates | – | True | True | True |
| 4 | Every PlatformService is owned by at least one PlatformTeam. | no service without an owner | – | – | True | Unknown* |
| 5 | Every PlatformService is owned by at least two PlatformTeams. | the reading of "multiple" | – | – | Unknown | True |
| 6 | Every PlatformTeam is a ProductTeam. | the two kinds are not mixed up | Unknown | Unknown | Unknown | Unknown |

\* By OWL logic it follows from "at least two", but this repo's reasoner doesn't conclude it.

Your answer is a new wording, so I'll log it and check the fit again. One word needs care: "created". `:creates` already exists and belongs to ProductTeams and PlatformResources.

I recorded your sentence as a refinement: **"Each PlatformService is created, operated, owned and exposed by exactly one PlatformTeam."** It settles "multiple": there are several teams overall, but each service has exactly one. That rules out D, and C is too loose.

## One clash: the word "created"
- **Your new sentence:** a PlatformTeam *creates* a PlatformService.
- **Statement 0004:** "A ProductTeam uses the AcmeAnalyticalPlatform to **create**, manage and share PlatformResources". In the model, whatever is created is a PlatformResource, and a PlatformResource is never a PlatformService.

So "a Team creates PS-A" is a contradiction today (the reasoner says False). There are two ways out:
1. **"Created" means "builds" (recommended).** That is the word in your first description. Teams *build* services and *create* resources, and statement 0004 stays as it is.
2. **Widen "creates"** to both kinds of team and both kinds of thing. This changes the model of 0004, though no existing UAT breaks. The diagram would also draw misleading arrows, such as "ProductTeam creates PlatformService".

## Alternatives
Both have the four relations, their reverses ("owned by" and so on), and "exactly one" for each:
```turtle
:PlatformService rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :ownedBy ;
    owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :PlatformTeam ] .
# the same for :builtBy, :operatedBy, :exposedBy
```

**E. Exactly one team per activity.** PS-A has one owner and one operator, but team X may own it while team Y operates it.
- **Cost:** one service could have up to four different teams.

**F. One team does all four (recommended).** This is E, plus: whoever builds, operates or exposes a service also owns it. There is only one owner, so it is always the same team.
```turtle
:builds rdfs:subPropertyOf :owns .   # the same for :operates, :exposes
```
- **Cost:** "X owns PS-A, Y operates it" becomes a contradiction.

I recommend **F** because "created, operated, owned and exposed by exactly one PlatformTeam" reads as one team for everything.

**In both:**
- The diagram draws four arrows from PlatformTeam to PlatformService, but not the "exactly one".
- The reasoner catches a second team, but not a missing one.
- "Owns" is still reserved for services, as in B.

**Definition:** I'd reword it so "multiple" can't be misread: *"A Team that builds, operates, exposes and owns PlatformServices. There are multiple PlatformTeams; each PlatformService is built, operated, exposed and owned by exactly one of them."*

## UATs
Both alternatives parse, and all existing UATs pass offline.

| # | UAT | E | F |
|---|---|---|---|
| 1 | What does a PlatformTeam do? *(picked; judged only in a live run)* | | |
| 2 | A PlatformTeam is a Team. *(picked)* | True | True |
| 7 | Every PlatformService is owned by exactly one PlatformTeam. *(yours)* | True | True |
| 8 | Two different PlatformTeams can own the same PlatformService. | False | False |
| 9 | A PlatformService can be operated by another PlatformTeam than the one that owns it. | Unknown | False |

### User

[Request interrupted by user for tool use]

`/define-term` PlatformTeam "A kind of Team (class) that can own a PlatformService. Each PlatformService is owned by exactly one PlatformTeam"

### Claude

The new description is simpler and **fits: nothing contradicts it**. I read it as replacing the earlier one, so building, operating and exposing are no longer modelled. It is recorded in [0011-platform-team.md](data/ontology-acme-analytical-platform-b-v1.0/statements/0011-platform-team.md), still a DRAFT, and the ontology itself is unchanged.

How I read it:
- **"A kind of Team":** PlatformTeam is a subclass of the existing `Team`.
- **"Can own":** a PlatformTeam may own one service, several or none.
- **"Exactly one":** PS-A has one owner, never two.

## Alternatives
Both add PlatformTeam and the relations "owns" and "owned by", all at level 1. The definition would be *"A kind of Team that can own a PlatformService. Each PlatformService is owned by exactly one PlatformTeam."* They share this part:
```turtle
:PlatformTeam a owl:Class ; rdfs:subClassOf :Team .
:ownedBy a owl:ObjectProperty ; owl:inverseOf :owns .
:PlatformService rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :ownedBy ;
    owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :PlatformTeam ] .
```
The difference is **what else "owns" may be used for**.

**G. "Owns" only for PlatformTeams and PlatformServices.** The limit is on the relation itself (domain and range).
```turtle
:owns a owl:ObjectProperty ; rdfs:domain :PlatformTeam ; rdfs:range :PlatformService .
```
- **Diagram:** PlatformTeam —owns→ PlatformService.
- **Cost:** "a ProductTeam owns a Dashboard" would be a contradiction until we widen the relation.

**H. "Owns" is general, with the rule on PlatformService (recommended).** Anything may have an owner, but a PlatformService is owned only by a PlatformTeam.
```turtle
:owns a owl:ObjectProperty .
:PlatformService rdfs:subClassOf [ a owl:Restriction ;
    owl:onProperty :ownedBy ; owl:allValuesFrom :PlatformTeam ] .
```
- **Diagram:** PlatformService —owned by only→ PlatformTeam. There is no "owns" arrow the other way.
- **Cost:** one more rule, and "can own" is only in the definition text.

I recommend **H** because your DataProduct definition already mentions an "owner", so you will probably need "owns" for other things too. Choose G if the "owns" arrow from PlatformTeam matters more to you.

In both, the diagram doesn't draw "exactly one". The reasoner catches a second owner, but doesn't report a missing one.

## UATs
Both alternatives parse, and all existing UATs pass offline. I kept your three earlier picks because they still fit.

| # | UAT | Protects | G | H |
|---|---|---|---|---|
| 1 | What does a PlatformTeam do? *(picked; judged only in a live run)* | the term | | |
| 2 | A PlatformTeam is a Team. *(picked)* | the kind | True | True |
| 7 | Every PlatformService is owned by exactly one PlatformTeam. *(yours)* | the main rule | True | True |
| 8 | Two different PlatformTeams can own the same PlatformService. | no shared ownership | False | False |
| 10 | Every PlatformTeam owns a PlatformService. | "can", not "must" | Unknown | Unknown |
| 11 | Whoever owns a PlatformService is a PlatformTeam. | no other owners | True | True |
| 12 | A ProductTeam owns a PlatformResource. | what else "owns" may mean | False | Unknown |

**PlatformTeam** is now in the ontology: [statement 0011](data/ontology-acme-analytical-platform-b-v1.0/statements/0011-platform-team.md) and its three new terms (`:PlatformTeam`, `:owns`, `:ownedBy`) are CONFIRMED. All 11 UAT sets pass offline after the approval. The answer to "What does a PlatformTeam do?" is only judged in a live run, which I didn't start.

- **UATs:** [uat-statement-0011-platform-team.yaml](data/ontology-acme-analytical-platform-b-v1.0/UAT/uat-statement-0011-platform-team.yaml)
- **Saved chat:** [session file](docs/sessions/20261208-092316-ontology-acme-analytical-platform-b-v1-0-modelling-e410bb97.md), with a summary. It ends just before this message.

Nothing is committed.

Possible next steps, if they match your domain:
- **Other owners:** `/define-relation owns "Each PlatformResource is owned by exactly one ProductTeam"`. ACME v4.0 also lets an Engineer own a resource, so check whether you want that here.
- **Keep the two kinds of team apart:** `/add-statement A Team is never both a PlatformTeam and a ProductTeam`. With today's rules, a PlatformTeam that uses the platform would then be a contradiction, because statement 0004 makes every user of the platform a ProductTeam.

### User

`/define-relation` "owned by" "Each PlatformResource is owned by exactly one ProductTeam"

### Claude

Active ontology: `data/ontology-acme-analytical-platform-b-v1.0`. The name is **owned by**, and the rest is its description. I'll save the draft and check what today's ontology already says.

So the relation says: **each PlatformResource is owned by exactly one ProductTeam, and by nothing else. A ProductTeam can own several PlatformResources or none.**

## The model
Your answer leaves one sensible model: **a rule on PlatformResource**, the same pattern as PlatformService and PlatformTeam. "Owned by" itself doesn't change.
```turtle
:PlatformResource rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :ownedBy ; owl:allValuesFrom :ProductTeam ] ,       # only ProductTeams
    [ a owl:Restriction ; owl:onProperty :ownedBy ;
      owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductTeam ] .    # exactly one
```
- **What follows:** if X owns the Dashboard "Sales overview", X is a ProductTeam. A second, different team can't own it. This holds for every kind of PlatformResource.
- **Diagram:** one new arrow, PlatformResource —owned by only→ ProductTeam. "Exactly one" isn't drawn.
- **Cost:** if an engineer should own a resource later, as in ACME v4.0, this rule must change.
- **Limits:** a resource with no known owner isn't reported as an error. A Team that owns both a service and a resource counts as both kinds of team, which nothing forbids so far.

I didn't put the limits on "owns" itself (domain and range), because it would then have to cover both kinds of team and both kinds of thing. The diagram would show wrong arrows, such as "ProductTeam owns PlatformService".

## UATs
I tried the model on a copy: it parses, and all existing UATs pass offline.

| # | UAT | Protects | Expected |
|---|---|---|---|
| 1 | Who owns a PlatformResource? *(question, judged only in a live run)* | the relation | |
| 2 | Every PlatformResource is owned by exactly one ProductTeam. | your sentence | True |
| 3 | Whoever owns a PlatformResource is a ProductTeam. | no other owners | True |
| 4 | Two different ProductTeams can own the same Dashboard. | no shared ownership, also for the kinds | False |
| 5 | The ProductTeam that creates a PlatformResource owns it. | creating is not owning | Unknown |
| 6 | Every ProductTeam owns a PlatformResource. | "can", not "must" | Unknown |

UAT 5 is easy to assume but you haven't said it. If it should be true, tell me under Other.
