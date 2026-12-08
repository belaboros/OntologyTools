# Session: ontology-acme-analytical-platform-b-v1.0-modelling

- Date: 2026-12-08 07:12:09
- Session: `e2cfc09e-97f2-47d3-9740-3a225f6ff79c`
- Exported: 2026-12-08 08:53:29

## Summary

- Goal: extend `data/ontology-acme-analytical-platform-b-v1.0` with statement 0004 (ProductTeams and the platform) and 0005 (DataProduct), and create two more ontology-building skills.
- Statement 0004: after three rewordings, the user first chose that use of the platform is optional. The diagram then showed no arrow to the platform, so the relation "can use" was added. CONFIRMED with 3 UATs.
- Skills: `/define-term` and `/define-relation` were written as variants of `/add-statement` (idea 0020), and the modelling guide now says what the diagram draws.
- Statement 0005, the first use of `/define-term`: DataProduct is a kind of PlatformResource; contract, owner, metadata and pipelines are only in its definition. CONFIRMED with 3 UATs.
- Outcome: all 15 UATs of the ontology pass offline.
- Open: `/define-relation` has not been used yet; who resources are shared with; whether individuals may use the platform; the question UATs have not been judged in a live run. Nothing was committed.

## Transcript

### User

`/add-statement` "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage, operate and share PlatformResources"

### Claude

The active ontology is `data/ontology-acme-analytical-platform-b-v1.0`. I'll save the statement as a DRAFT, then check how the sister ontology v4.0 handles these terms.

Nothing in statements 0001–0003 uses these terms, so I'm building four candidate models on copies and running the existing and new UATs against each.

All four work. (The FAIL lines are expected: I asked every item as "True" just to read off the real verdict.) I'll record them in the statement's file.

## Statement 0004, in the active ontology `ontology-acme-analytical-platform-b-v1.0`

> "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage, operate and share PlatformResources"

**What it contains**
- **Already there:** the AcmeAnalyticalPlatform (statement 0001).
- **New concepts:** ProductTeam and PlatformResource.
- **New relations:** *uses*, *creates*, *manages*, *operates* and *shares*.
- **The word "to":** the four activities are what the platform is used *for*, so creating a resource should imply using the platform.

**Fit:** it fits; I see no clash with statements 0001–0003. This is my own reading, because almost every term is new and the reasoner has nothing to compare yet.

**What is ambiguous**
- Does *every* ProductTeam use the platform, or *can* it?
- Do *only* ProductTeams do these four things, or may others, such as a single engineer, do them too?

The statement doesn't say who resources are shared with, so I leave that open for a later statement.

### The alternatives

Take a team "Sales Insights" that builds a resource "Revenue Dashboard".

All four alternatives also say that nothing is two of these at once: ProductTeam, PlatformResource, PlatformService, Environment (`owl:AllDisjointClasses`). Your statement doesn't say this, but it follows the separation you chose in 0003. Tell me if you don't want it.

**A. Every team uses it, and only teams do the four things (recommended).** Sales Insights uses the platform simply because it is a ProductTeam. If we only know that "X created the Revenue Dashboard", we conclude that X is a ProductTeam.
```turtle
:ProductTeam rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
:creates rdfs:domain :ProductTeam ; rdfs:range :PlatformResource .   # same for :manages, :operates, :shares
```
- **OWL constructs:** a "has this value" rule on the class, plus a domain (who does it) and a range (what it is done to).
- **Cost:** domain and range *conclude*, they don't *check*. If an engineer creates a resource, the engineer is taken to be a ProductTeam. Allowing engineers later means widening this rule.

**B. A team can use it, and use follows from doing.** A brand-new Sales Insights with no resources may or may not use the platform. Once it creates the dashboard, it does.
```turtle
:ProductTeam a owl:Class .   # no rule on the team itself
:creates rdfs:range :PlatformResource ; rdfs:domain :ProductTeam ,
    [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
```
- **Cost:** "a ProductTeam uses the platform" is no longer a general rule.

**C. Every team uses it, and others may do the four things too.** If X created the dashboard, X uses the platform, but X could be a team or an engineer.
```turtle
# :ProductTeam as in A
:creates rdfs:range :PlatformResource ;
    rdfs:domain [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
```
- **Cost:** only the definitions still connect ProductTeam with creating, managing, operating and sharing.

**D. Each activity is a thing of its own.** "The creation of the Revenue Dashboard" becomes a record, done by Sales Insights and concerning the dashboard. It could later carry a date, or who something was shared with.
```turtle
# :ProductTeam as in A
:PlatformActivity rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :doneOn ; owl:hasValue :AcmeAnalyticalPlatform ] .
:Creating rdfs:subClassOf :PlatformActivity .   # same for :Managing, :Operating, :Sharing
:doneBy rdfs:domain :PlatformActivity ; rdfs:range :ProductTeam .
:concerns rdfs:domain :PlatformActivity ; rdfs:range :PlatformResource .
```
- **Cost:** five more concepts for newcomers, and no direct "team creates resource" link.

| | A | B | C | D |
|---|---|---|---|---|
| Does every ProductTeam use the platform? | yes | only once active | yes | yes |
| Who can do the four things? | only ProductTeams | only ProductTeams | anyone, who then uses the platform | only ProductTeams |
| Room for details (date, shared with whom) | no | no | no | yes |
| Complexity | low | low | low | high |

**I recommend A.** It is closest to your words and the simplest to read. Choose C instead if you already know that individuals will create resources too.

### The proposed UATs

The verdicts come from the offline reasoner. All four alternatives are free of contradictions and pass the existing UATs.

| # | UAT | A | B | C | D | What it protects |
|---|---|---|---|---|---|---|
| 1 | *Question:* What does a ProductTeam use the AcmeAnalyticalPlatform for? | – | – | – | – | The main message; the answer is only judged in a live run |
| 2 | Every ProductTeam uses the AcmeAnalyticalPlatform. | True | **Unknown** | True | True | The statement itself |
| 3 | Whoever creates a PlatformResource uses the AcmeAnalyticalPlatform. | True | True | True | True | The word "to" |
| 4 | Whoever shares a PlatformResource is a ProductTeam. | True | True | **Unknown** | True | Only teams do this |
| 5 | A PlatformService can be a PlatformResource. | False | False | False | False | The separation: PS-A is not something a team builds |
| 6 | A ProductTeam that creates a PlatformResource also operates it. | Unknown | Unknown | Unknown | Unknown | Easily assumed, but not said: another team may operate it |

For D, I ran UATs 3, 4 and 6 with an activity record instead of the direct relation.

### User

[Request interrupted by user for tool use]

`/add-statement` "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage and share PlatformResources"

### Claude

## Statement 0004, refined

Active ontology: `ontology-acme-analytical-platform-b-v1.0`

> "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage and share PlatformResources"

**What changed:** the relation *operates* is gone. *uses*, *creates*, *manages* and *shares* stay, as do the concepts ProductTeam and PlatformResource. Nothing will say that teams operate resources, and nothing will forbid it.

**Fit:** it still fits. I see no clash with statements 0001–0003 (my own reading, because the terms are new).

### The alternatives

The choice is the same as before, now with three activities. The example is again a team "Sales Insights" with a "Revenue Dashboard".

| | Idea | What we can conclude | Cost |
|---|---|---|---|
| **A. Every team, only teams (recommended)** | Every ProductTeam uses the platform, and only ProductTeams create, manage or share resources | Sales Insights uses the platform. Whoever created the dashboard is a ProductTeam | An engineer who creates something is taken to be a ProductTeam, until we widen the rule |
| **B. Use follows from doing** | A team *can* use the platform, and does so once it creates, manages or shares something | Sales Insights uses the platform once it has created the dashboard; before that it is unknown | "A ProductTeam uses the platform" is no longer a general rule |
| **C. Others may do it too** | Every ProductTeam uses the platform, but an engineer may also create, manage or share | Whoever created the dashboard uses the platform, but may not be a ProductTeam | Only the definitions connect ProductTeam with the three activities |
| **D. Activities as things** | "The creation of the Revenue Dashboard" is a record of its own | The same as A, with room for a date or who it was shared with | Four more concepts, and no direct "team creates resource" link |

In OWL, A looks like this:
```turtle
:ProductTeam rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
:creates rdfs:domain :ProductTeam ; rdfs:range :PlatformResource .   # same for :manages, :shares
[] a owl:AllDisjointClasses ; owl:members ( :ProductTeam :PlatformResource :PlatformService :Environment ) .
```
- **First line:** every ProductTeam has the platform as a value of *uses* (`owl:hasValue`).
- **Second line:** who does it (domain) and what it is done to (range).
- **Third line:** nothing is two of these four at once. It is in all four alternatives, although your statement doesn't say it. Tell me if you don't want it.

How the others differ from A:
- **B** moves the `:uses` rule from `:ProductTeam` to the domain of the three relations.
- **C** keeps the rule on `:ProductTeam`, and the domain becomes "anything that uses the platform".
- **D** replaces the three relations with the classes `:Creating`, `:Managing` and `:Sharing` under `:PlatformActivity`, linked by `:doneBy`, `:concerns` and `:doneOn`.

The full Turtle of each is in [the statement's file](data/ontology-acme-analytical-platform-b-v1.0/statements/0004-product-team-uses-platform.md).

**I still recommend A:** it is closest to your words and the simplest to read. Choose C if you already know that individuals will create resources too.

### The proposed UATs

I reran everything with the offline reasoner. All four alternatives are free of contradictions and pass the existing UATs.

| # | UAT | A | B | C | D | What it protects |
|---|---|---|---|---|---|---|
| 1 | *Question:* What does a ProductTeam use the AcmeAnalyticalPlatform for? | – | – | – | – | The main message; the answer is only judged in a live run |
| 2 | Every ProductTeam uses the AcmeAnalyticalPlatform. | True | **Unknown** | True | True | The statement itself |
| 3 | Whoever creates a PlatformResource uses the AcmeAnalyticalPlatform. | True | True | True | True | The word "to" |
| 4 | Whoever shares a PlatformResource is a ProductTeam. | True | True | **Unknown** | True | Only teams do this |
| 5 | A PlatformService can be a PlatformResource. | False | False | False | False | The separation: PS-A is not something a team builds |
| 6 | A ProductTeam that creates a PlatformResource also shares it. | Unknown | Unknown | Unknown | Unknown | Easily assumed, but not said: a team may keep a resource to itself |

For D, I ran UATs 3, 4 and 6 with activity records instead of the direct relations.

The definition can be modelled, but the choice of form matters for our reasoner. I'll add the new alternatives to the statement's file.

## Statement 0004, with your second wording

> "A ProductTeam uses the AcmeAnalyticalPlatform to create, manage and share PlatformResources"
>
> "Teams who use the AcmeAnalyticalPlatform are ProductTeams"

I read the second sentence as an **addition** to the first, because the UATs you picked are still about using and sharing. If it should *replace* the first, type that under Other.

**What it adds**
- **A new concept, Team.** A ProductTeam is a kind of Team.
- **A definition.** Before, being a ProductTeam told us that a team uses the platform. Now it also works the other way: if the team "Sales Insights" uses the platform, that *makes* it a ProductTeam.
- **Other teams stay possible.** A legal team that never touches the platform is a Team, but not a ProductTeam.

**Fit:** the two sentences go together, and I see no clash with statements 0001–0003 (my own reading). The model copies ran without contradictions.

### The alternatives

I continue with E, F and G, so they don't get mixed up with A–D. In all three, nothing is two of these at once: Team, PlatformResource, PlatformService, Environment. That is still my addition.

**E. Exact definition.** A ProductTeam is *a Team* that *uses the platform*; both conditions must hold. Only ProductTeams create, manage and share.
```turtle
:ProductTeam owl:equivalentClass [ owl:intersectionOf ( :Team
    [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] ) ] .
:creates rdfs:domain :ProductTeam ; rdfs:range :PlatformResource .   # same for :manages, :shares
```
- **Gain:** it says exactly what you wrote.
- **Cost:** this repo's reasoner doesn't use "both conditions" definitions (`owl:intersectionOf`). It answers Unknown to your own sentence, so no offline UAT can protect it.

**F. Every user is a ProductTeam (recommended).** Using the platform is enough: whoever uses it is a ProductTeam, and therefore a Team. Only ProductTeams create, manage and share.
```turtle
:ProductTeam rdfs:subClassOf :Team ;
    owl:equivalentClass [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
:creates rdfs:domain :ProductTeam ; rdfs:range :PlatformResource .   # same for :manages, :shares
```
- **Gain:** the reasoner confirms your sentence in both directions.
- **Cost:** it says slightly more than you did. If we later state that the engineer Anna uses the platform, Anna is taken to be a ProductTeam. We would have to loosen the rule then.

**G. Exact definition, and others may create too.** ProductTeam is defined as in E, but an engineer may also create, manage or share.
```turtle
# :ProductTeam as in E
:creates rdfs:range :PlatformResource ;
    rdfs:domain [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .   # same for :manages, :shares
```
- **Gain:** there is room for individual users.
- **Cost:** the same as E, and your question "Who can share a PlatformResource?" only gets the answer "someone who uses the platform".

| | E | F | G |
|---|---|---|---|
| A Team that uses the platform is a ProductTeam | in OWL yes, not checked here | yes, checked | in OWL yes, not checked here |
| Can a single engineer use the platform without counting as a ProductTeam? | yes, but not create, manage or share | no | yes |
| Who can share a PlatformResource? | ProductTeams | ProductTeams | whoever uses the platform |

**I recommend F.** It is the only one where your new sentence is really checked, and no statement so far mentions a user that isn't a team. If you already know that individuals will use the platform, choose G.

### The UATs

You already picked two, and they work with all three alternatives. Both are questions: offline we only check that their terms exist, and the answers are judged in a live run.
- **1.** What does a ProductTeam use the AcmeAnalyticalPlatform for?
- **7.** Who can share a PlatformResource? *(yours)*

Your new sentence brings four more candidates (verdicts from the offline reasoner):

| # | UAT | E | F | G | What it protects |
|---|---|---|---|---|---|
| 8 | A Team that uses the AcmeAnalyticalPlatform is a ProductTeam. | Unknown | **True** | Unknown | Your new sentence |
| 9 | Every Team is a ProductTeam. | Unknown | Unknown | Unknown | Easily assumed, but not said: the legal team |
| 10 | Whoever uses the AcmeAnalyticalPlatform is a ProductTeam. | Unknown | **True** | Unknown | The extra that F claims |
| 11 | A Team can be a PlatformResource. | False | False | False | The separation |

I recommend adding 8 and 9. I'd leave out 10, because it would make loosening F later a breaking change.

## Statement 0004, with your third wording

> "The AcmeAnalyticalPlatform can be used by ProductTeams."

Here is how I now read your three sentences together. Please correct me if one of these lines is wrong:

1. A ProductTeam is a kind of Team.
2. A ProductTeam **can** use the platform, but doesn't have to.
3. A Team that **does** use the platform is a ProductTeam (your UAT 8).
4. Creating, managing or sharing a PlatformResource is done by ProductTeams, and is a way of using the platform.

**Fit:** your first sentence, "A ProductTeam uses the platform", could be read as "every ProductTeam does". I now read it as "this is what ProductTeams use it for". I see no clash with statements 0001–0003.

This rules out the earlier options: F says every ProductTeam uses the platform, and E and G can't pass your UAT 8. Two models remain.

**H. Use is optional (recommended).** Suppose "Sales Insights" was founded yesterday as a ProductTeam. Whether it uses the platform is unknown. Once it creates the "Revenue Dashboard", we know that it does.
```turtle
:ProductTeam rdfs:subClassOf :Team .
# whoever uses the platform is a ProductTeam
[] a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ; rdfs:subClassOf :ProductTeam .
# whoever creates something is a ProductTeam and uses the platform; same for :manages, :shares
:creates rdfs:range :PlatformResource ; rdfs:domain :ProductTeam ,
    [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ] .
```
- **In OWL terms:** the rule runs in one direction only (`rdfs:subClassOf`), from using to being a ProductTeam. In F it ran both ways (`owl:equivalentClass`).
- **Cost:** the word "can" is only in the definitions. OWL has no built-in "can"; we express it by *not* making a rule.

**I. "Can use" as its own relation.** This is H, plus a statement that every ProductTeam has the possibility to use the platform. Sales Insights *can use* it from day one, and *uses* it once it creates something.
```turtle
# added to H
:uses rdfs:subPropertyOf :canUse .   # whoever uses it can use it
:ProductTeam rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :canUse ; owl:hasValue :AcmeAnalyticalPlatform ] .
```
- **Cost:** newcomers have to keep two similar relations apart. It pays off if access or permission becomes a topic of its own.

Two things hold for both:
- A single engineer who uses the platform would be taken to be a ProductTeam.
- Nothing is two of Team, PlatformResource, PlatformService and Environment at once (my addition).

### The UATs

Verdicts are from the offline reasoner. Both models are free of contradictions and pass the existing UATs.

| # | UAT | H | I | |
|---|---|---|---|---|
| 1 | *Question:* What does a ProductTeam use the AcmeAnalyticalPlatform for? | – | – | already picked |
| 7 | *Question:* Who can share a PlatformResource? | – | – | already picked |
| 8 | A Team that uses the AcmeAnalyticalPlatform is a ProductTeam. | True | True | already picked |
| 12 | Every ProductTeam uses the AcmeAnalyticalPlatform. | Unknown | Unknown | new: protects "can, but doesn't have to" |
| 13 | Every ProductTeam can use the AcmeAnalyticalPlatform. | – | True | new: only exists with I |

**I recommend H with UAT 12 added.** It leaves use optional without a second relation, and I's `:canUse` can be added later without breaking anything.

H with your three UATs. I'll back up the current files, then apply it.

Statement 0004 is **CONFIRMED** and in the ontology. All 12 UATs pass offline, and nothing is committed yet.

- **Statement:** [0004-product-team-uses-platform.md](data/ontology-acme-analytical-platform-b-v1.0/statements/0004-product-team-uses-platform.md) has your original words, the three later wordings, all alternatives and the Q&A log.
- **Ontology:** the new terms are at the end of [ontology.owl.ttl](data/ontology-acme-analytical-platform-b-v1.0/ontology.owl.ttl).
- **UATs:** your three are in [uat-statement-0004-product-team-uses-platform.yaml](data/ontology-acme-analytical-platform-b-v1.0/UAT/uat-statement-0004-product-team-uses-platform.yaml).
- **Chat:** saved, with a summary, in [docs/sessions/](docs/sessions/20261208-071209-ontology-acme-analytical-platform-b-v1-0-modelling-e2cfc09e.md).

The statement leaves some questions open that could become your next `/add-statement`. The wordings below are only examples:
- **Who are resources shared with?** "A ProductTeam shares PlatformResources with other ProductTeams."
- **What do the services do here?** "PlatformResources are created with PlatformServices."
- **What kinds of resources are there?** "Dashboards and DataProducts are PlatformResources."
- **Can individuals use the platform?** If so, say it soon: right now, any engineer who uses it is taken to be a ProductTeam.

### User

I would like to see the "ProductTeam uses AcmeAnalyticalPlatform" as an arrow on the diagram
from ProductTeam to AcmeanalyticalPlatform.
Check why it is not visible.

### Claude

I'll check how the diagram decides which arrows to draw.

The editor only draws some kinds of rules. I'll confirm that in the code, then test possible fixes on copies.

The arrow is missing because of how I modelled the rule, not because of a layout or level setting. I haven't changed anything yet, because drawing it means a small decision about what it says.

## Why *uses* isn't visible

The diagram editor draws an arrow to one concrete thing, such as the AcmeAnalyticalPlatform, only from a rule that says "**every ProductTeam** → uses → the platform", and only if that rule has its own `:level` (spec 0004 of the editor).

In alternative H, you chose "can use, but doesn't have to". So the ontology only has the reverse rule: "**whoever uses the platform** is a ProductTeam". That rule starts from an unnamed group ("whoever uses…"), so the editor has no box to start the arrow from.

I should have told you this when I offered H.

## A second problem: *creates*, *manages* and *shares* are missing too

This one is my mistake. I gave these relations two "who does it" values (`rdfs:domain`): ProductTeam, and the unnamed "whoever uses the platform". One unnamed value is enough for the editor to skip the whole relation. At level 1, the only arrow at ProductTeam is the one to Team.

This can be fixed without changing the meaning: keep only ProductTeam as the domain, and state "creating is a way of using" separately where it's still needed. Both options below that change the ontology include this fix.

## Ways to get the arrow

| | Arrow | What it says about "Sales Insights", a new ProductTeam without resources | Cost |
|---|---|---|---|
| **1. Every ProductTeam uses it (recommended)** | ProductTeam —*uses value*→ AcmeAnalyticalPlatform | It uses the platform | "Can, but doesn't have to" is given up |
| **2. Add "can use"** | ProductTeam —*can use value*→ AcmeAnalyticalPlatform | It can use the platform; whether it does is open | A second relation next to *uses*, and the arrow doesn't say "uses" |
| **3. Change the editor** | Depends on the design | Nothing changes | Needs its own idea and spec; no arrow today, and *creates*, *manages* and *shares* still need the fix above |

The editor adds the word "value" to arrows of this kind.

For option 1, the OWL is:
```turtle
:ProductTeam rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] .
```

**I recommend 1.** It gives exactly the arrow you asked for and matches your first sentence, "A ProductTeam uses the AcmeAnalyticalPlatform". Together with "teams who use the platform are ProductTeams", being a ProductTeam and using the platform then always go together.

I tried 1 and 2 on copies: the editor's reader produces the arrows at level 1, including *creates*, *manages* and *shares*, and all 12 UATs pass offline. I haven't looked at the picture in the browser yet.

Option 2 it is. I'll apply it, then look at the real picture using a copy, so your saved layout isn't touched.

The rules, the UATs and the 128 tool tests all check out. Next I'll open the picture itself, on a copy.

The arrow is there. I'll update the saved chat, then sum up.

The diagram now shows an arrow from ProductTeam to the AcmeAnalyticalPlatform, labelled **"can use value"**. I checked it at level 1 in the editor, on a copy with your saved layout. *creates*, *manages* and *shares* now also appear, from ProductTeam to PlatformResource.

**What changed in [ontology.owl.ttl](data/ontology-acme-analytical-platform-b-v1.0/ontology.owl.ttl)**
- **New relation "can use":** every ProductTeam can use the platform. This rule has its own `:level 1`, which is what makes the editor draw it.
- ***uses* is now a kind of *can use*:** whoever uses the platform can use it. Whether a given ProductTeam really uses it stays open, as you wanted.
- ***creates*, *manages* and *shares*:** their "who does it" is now only ProductTeam, so the editor can draw them. They still imply using the platform, through separate rules.

*uses* itself still has no arrow, because use is optional.

All 12 UATs pass offline, and so do the repo's tool tests. No UAT checks the new "can use" rule; you could add "Every ProductTeam can use the AcmeAnalyticalPlatform" (expected True).

I marked "can use" as CONFIRMED because you picked it. Its definition is mine: "Relates a possible user to what it can use, whether or not it does." Tell me if you want other words.

**When you open the diagram**
- The editor places the new boxes itself and shows "8 new, 0 removed".
- The labels of *creates*, *manages* and *shares* overlap, because the three arrows run close together. Drag the boxes or labels apart, then press **Save** to keep the layout.

The [statement's file](data/ontology-acme-analytical-platform-b-v1.0/statements/0004-product-team-uses-platform.md) and the [saved chat](docs/sessions/20261208-071209-ontology-acme-analytical-platform-b-v1-0-modelling-e2cfc09e.md) are up to date. Nothing is committed.

### User

Create a new "/define-term <name of the term> [Description of the term]" which
- defines a new term, class, named individual, thing or group of things

Intended usage:
- the user calls the define-term skill
- the skill checks existing terms, classes, things, ... and proposes creating or modifying a term, concept, class, thing, named individual, ... 
- the skill proposes modelling alternatives how to modell the term: as a class, as a thing, named individual, union of ..., 
- the skill shows the change
- the user approves it or may request additional modifications

Create a new "/define-relation <name of the relation> [description of the relation] which
connects one or some of the existing terms, concepts, classes, individuals, ... in the ontology

Intended usage:
- the user calls the define-relation skill
- the skill checks the existing relations, and proposes creating or modifying a relation
- the skill asks clarification questions: any, every, 
- the skill proposes the modelling alternatives
- the skill shows the change
- the user approves it or may request additional modifications

### Claude

This is repo tooling, so your spec-first rules may apply. I'll check how the two existing ontology skills were specified.

My scratch filter hid arrows between two individuals, so I'll check those separately. Then I'll write the skills.

Both skills are written. The layout file `ontology.owl.ttl.L1.json` also shows as changed. That isn't from me, so I take it you saved the diagram. Now the checks.

`/define-term` and `/define-relation` are ready to use, and Claude Code already lists both. The pre-commit checks pass, but I haven't run either skill on a real term or relation yet. Nothing is committed.

**[/define-term](.claude/skills/define-term/SKILL.md) `<name> [description]`**
1. It looks for the same term, a synonym, or the same word with another meaning. Then it proposes creating, modifying, renaming, adding a synonym, or leaving things as they are.
2. It shows 2 to 4 ways to model the term, such as a class, a named individual, a subclass, a fixed list, a union of existing kinds, or only another word for something.
3. You pick, it shows the change, and you approve it or ask for more changes.

**[/define-relation](.claude/skills/define-relation/SKILL.md) `<name> [description]`**
1. It looks for the same relation, its reverse, or a more general one, and proposes creating, reusing or modifying. If one of the terms doesn't exist yet, it offers to define that first.
2. It asks what you mean, with examples from your domain: every or can, any or only certain ones, how many, and who else may have the relation.
3. It shows the alternatives that remain. Each one says **which arrow you will see in the diagram**, so today's surprise with *uses* shouldn't happen again.
4. You pick, it shows the change, and you approve it or ask for more changes.

**Choices I made**
- **Same process as `/add-statement`:** both skills reuse its steps, so they also propose UATs, which you didn't ask for. Each call is recorded as a numbered file in `statements/`.
- **No separate spec:** I wrote them directly from your message, as with the first two skills. Your words are in [idea 0020](docs/ideas/0020-ontology-building-skills.md).
- **Modelling guide:** it has a new section, [What the diagram draws](.claude/skills/add-statement/modelling-guide.md), which `/add-statement` uses too. I tested most of its rules against the editor's code.
- **Other docs:** I added the new commands to `/set-active-ontology`, [CLAUDE.md](CLAUDE.md) and the two READMEs about statements.

**To try them**, you could use the open points from statement 0004:
- `/define-term Engineer A person who works in a ProductTeam`
- `/define-relation "shared with" A PlatformResource can be shared with other ProductTeams`

### User

`/define-term` "DataProduct" "A trustable data with contract, owner, metadata, built by automated (ingestion and/or processing) data pipeline(s)."

### Claude

DataProduct is new here, and three models hold up. I'll save the draft with the alternatives and UATs.

## Term 0005: DataProduct

Active ontology: `ontology-acme-analytical-platform-b-v1.0`

> "A trustable data with contract, owner, metadata, built by automated (ingestion and/or processing) data pipeline(s)."

**What exists:** this ontology has no DataProduct, no synonym for it, and no terms for contract, owner, metadata or pipeline. So I propose **creating** it. ACME v4.0 has the term with the same description, as a kind of PlatformResource.

**Fit:** I see no clash with statements 0001–0004 (my own reading, because the term is new).

### The alternatives

The example is a DataProduct called "Customer Orders", built every night by a pipeline. There can be many DataProducts, so each alternative makes it a **class** (a kind of thing), not a single named thing. All three use the label "DataProduct", your description as the definition, and level 1.

**A. A concept of its own.** Customer Orders is a DataProduct, and that is all we know.
```turtle
:DataProduct a owl:Class .
```
- **Diagram:** a box without arrows.
- **Cost:** it isn't connected to anything. Nothing even rules out that a Team is a DataProduct.

**B. A kind of PlatformResource (recommended).** Customer Orders is also a PlatformResource, so it is one of the things ProductTeams create, manage and share.
```turtle
:DataProduct a owl:Class ; rdfs:subClassOf :PlatformResource .
```
- **What follows:** whatever we say about all PlatformResources also holds for DataProducts. A Team, a PlatformService or an Environment can never be one.
- **Diagram:** an arrow from DataProduct to PlatformResource.
- **Cost:** contract, owner, metadata and pipelines are only text for people to read. The link to PlatformResource is my addition, taken from v4.0.

**C. B, with its parts as rules.** Customer Orders also has at least one contract, some metadata and an owner, and is built by at least one pipeline.
```turtle
# B, and:
:DataProduct rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :hasContract ; owl:someValuesFrom :DataContract ] ,
    [ a owl:Restriction ; owl:onProperty :hasMetadata ; owl:someValuesFrom :Metadata ] ,
    [ a owl:Restriction ; owl:onProperty :builtBy ; owl:someValuesFrom :DataPipeline ] ,
    [ a owl:Restriction ; owl:onProperty :hasOwner ; owl:someValuesFrom owl:Thing ; :level 1 ] .   # who the owner is stays open
```
- **What follows:** "every DataProduct has a contract" becomes a rule (`owl:someValuesFrom`, "at least one"). It is not a check: if we don't know the contract of Customer Orders, that counts as unknown, not as an error.
- **Diagram:** also arrows to DataContract, Metadata and DataPipeline, but none for the owner.
- **Cost:** three more concepts and four relations at once, and I would have to write their definitions.

| | A | B | C |
|---|---|---|---|
| Connected to what ProductTeams do | no | yes | yes |
| Contract, owner, metadata and pipelines | text only | text only | rules |
| New terms | 1 | 1 | 8 |

**I recommend B.** It puts the term in the right place now. You can then add the contract, owner, metadata and pipelines one at a time with `/define-term` and `/define-relation`, and decide for each what it means, for example whether the owner is always a ProductTeam.

### The proposed UATs

Verdicts are from the offline reasoner. All three alternatives are free of contradictions and pass the existing 12 UATs.

| # | UAT | A | B | C | What it protects |
|---|---|---|---|---|---|
| 1 | *Question:* What is a DataProduct? | – | – | – | The definition; the answer is only judged in a live run |
| 2 | A DataProduct is a PlatformResource. | Unknown | **True** | **True** | Its place in the ontology |
| 3 | A Team can be a DataProduct. | Unknown | **False** | **False** | Teams and what they build stay separate |
| 4 | Every PlatformResource is a DataProduct. | Unknown | Unknown | Unknown | Room for other kinds, such as dashboards |
| 5 | Every DataProduct has a contract. | – | – | **True** | The contract rule; only exists with C |
