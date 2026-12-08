# Session: ontology-acme-analytical-platform-b-v1.0-modelling

- Date: 2026-12-08 08:56:32
- Session: `c1f630e5-45ca-4cd8-97d1-ca3a25da5db7`
- Exported: 2026-12-08 09:14:57

## Summary

- **Goal:** define the terms AnalyticalApplication (statement 0007) and ML model (statement 0008) in `data/ontology-acme-analytical-platform-b-v1.0` with `/define-term`.
- **Fit:** neither term nor a synonym existed. "Runs on the platform" cannot be modelled with `:uses`: by statement 0004 the application would become a ProductTeam, and the reasoner finds a contradiction.
- **Decisions:** both are a kind of PlatformResource, like DataProduct and Dashboard, each with a "What is it?" question and an "is a PlatformResource" UAT. Not picked: separations from the other kinds, and "runs on", "trained on" and "served on" as rules.
- **Outcome:** both statements and terms are CONFIRMED at level 1; all 8 UAT sets pass offline.
- **Open:** whether "trained/served" means both or at least one; whether the kinds of PlatformResource can overlap; the question UATs have not been judged in a live run.

## Transcript

### User

`/define-term` "AnalyticalApplication" "An application that runs on the Platform to do analysis and/or trigger activities based on its outcome."

### Claude

The active ontology is `data/ontology-acme-analytical-platform-b-v1.0`. It has no AnalyticalApplication yet, so I'll save the DRAFT and try the alternatives on copies.

**Term:** AnalyticalApplication, "An application that runs on the Platform to do analysis and/or trigger activities based on its outcome."
**Saved as a DRAFT:** [0007-analytical-application.md](data/ontology-acme-analytical-platform-b-v1.0/statements/0007-analytical-application.md)

## Does it fit?
**It fits, so I propose to create it.** The active ontology has no such term, no synonym, and nothing about applications, analyses or activities. I read "the Platform" as the AcmeAnalyticalPlatform, and "its outcome" as the outcome of the *analysis*. ACME v4.0 has almost the same definition ("the outcome" instead of "its outcome").

**One trap:** "runs on the platform" sounds like "uses the platform", but we can't reuse `:uses`. Statement 0004 says whoever uses the platform is a ProductTeam, so a churn-prediction app would become a team. I tried it on a copy, and the reasoner found that no AnalyticalApplication could exist.

## Alternatives
There can be many AnalyticalApplications, such as a churn predictor or a stock-alert app, so the term is a concept (a class), not one named thing. In all three alternatives it is a kind of PlatformResource, with your description as its definition, at level 1. Your description doesn't mention PlatformResource. I propose the link because DataProduct and Dashboard are modelled that way.

**A. A kind of PlatformResource (recommended).** Running, analysing and triggering are explained in the definition text only.
```turtle
:AnalyticalApplication a owl:Class ; rdfs:subClassOf :PlatformResource .
```
- **Follows:** a Team, PlatformService or Environment is never an AnalyticalApplication.
- **Stays open:** whether one can also be a Dashboard or a DataProduct.
- **Cost:** the reasoner knows nothing about running or triggering.

**B. A, and never a Dashboard or a DataProduct.** The separation (disjointness) is my addition.
```turtle
[] a owl:AllDisjointClasses ; owl:members ( :AnalyticalApplication :Dashboard :DataProduct ) .
```
- **Follows:** nothing is two of the three. This also separates Dashboard from DataProduct, which you left open in statement 0006.
- **Cost:** an interactive dashboard that also triggers orders could not count as both.

**C. A, with "runs on" as a rule.** Every AnalyticalApplication runs on the platform (a `hasValue` restriction on a new relation).
```turtle
:runsOn a owl:ObjectProperty .
:AnalyticalApplication rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :runsOn ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] .
```
- **Follows:** the reasoner can confirm that each one runs on the platform.
- **Cost:** one more relation to maintain. You may later prefer to say in *which environment* it runs, for example PRD.

| | A | B | C |
|---|---|---|---|
| New relation | no | no | `:runsOn` |
| Can also be a Dashboard | open | no | open |
| Arrows in the diagram | to PlatformResource | to PlatformResource | to PlatformResource and the platform |

**I recommend A.** It matches the two earlier terms and adds no separation you didn't ask for. "Runs on" can follow with `/define-relation`.

## Proposed UATs
All three alternatives parse, have no contradiction and pass the existing UATs offline.

| # | UAT | A | B | C | Protects |
|---|-----|---|---|---|---|
| 1 | What is an AnalyticalApplication? | – | – | – | The definition (its answer is judged only in a live run) |
| 2 | An AnalyticalApplication is a PlatformResource. | True | True | True | Its place in the model |
| 3 | An AnalyticalApplication can be a Dashboard. | Unknown | False | Unknown | What is left open, or the separation in B |
| 4 | A PlatformService can be an AnalyticalApplication. | False | False | False | Services and the things built with them stay apart |
| 5 | Every AnalyticalApplication runs on the AcmeAnalyticalPlatform. | – | – | True | The rule in C |

AnalyticalApplication is now in the active ontology as a kind of PlatformResource, at level 1. The term and its statement are both CONFIRMED, and all 7 UAT sets pass offline.

- **Statement:** [0007-analytical-application.md](data/ontology-acme-analytical-platform-b-v1.0/statements/0007-analytical-application.md)
- **UATs:** [uat-statement-0007-analytical-application.yaml](data/ontology-acme-analytical-platform-b-v1.0/UAT/uat-statement-0007-analytical-application.yaml)
- **Saved chat:** [20261208-085632-…-c1f630e5.md](docs/sessions/20261208-085632-ontology-acme-analytical-platform-b-v1-0-modelling-c1f630e5.md)

Nothing is committed.

**Possible next steps:**
- `/define-relation "runs on"` would make "runs on the Platform" a real relation, either to the platform or to an environment such as PRD.
- `/define-term` can add the next kind of PlatformResource. ACME v4.0 also has AIModel and AIApplication. An AIApplication may overlap with AnalyticalApplication, so we would need to settle how the two differ.

### User

`/define-term` "ML model" "A machine learning model trained/served on the platform."

### Claude

**Term:** ML model, "A machine learning model trained/served on the platform."
**Active ontology:** `data/ontology-acme-analytical-platform-b-v1.0`
**Saved as a DRAFT:** [0008-ml-model.md](data/ontology-acme-analytical-platform-b-v1.0/statements/0008-ml-model.md)

## Does it fit?
**It fits, so I propose to create it.** The active ontology has no such term, no synonym, and nothing about models, training or serving. ACME v4.0 has the same name and description.

- **The "/" is ambiguous.** "Trained/served" can mean *both* or *at least one*. Take a fraud-detection model that was trained elsewhere and is only served on your platform: is it an ML model in your sense? A and B leave that open. C says every ML model is both trained and served here.
- **Name:** the label would be "ML model", as you typed it, and the technical name `:MLModel`. Your other classes have one-word labels, such as "DataProduct". If you prefer "MLModel", type it under Other.

## Alternatives
There can be many ML models, so the term is a concept (a class). In all three alternatives it is a kind of PlatformResource, with your description as its definition, at level 1. Your description doesn't mention PlatformResource. I propose the link because DataProduct, Dashboard and AnalyticalApplication are modelled that way.

**A. A kind of PlatformResource (recommended).** Training and serving are explained in the definition text only.
```turtle
:MLModel a owl:Class ; rdfs:subClassOf :PlatformResource .
```
- **Follows:** a Team, PlatformService or Environment is never an ML model.
- **Stays open:** whether an ML model can also be one of the other three kinds.
- **Cost:** the reasoner knows nothing about training or serving.

**B. A, and never a DataProduct, Dashboard or AnalyticalApplication.** The separation (disjointness) is my addition.
```turtle
:MLModel owl:disjointWith :DataProduct , :Dashboard , :AnalyticalApplication .
```
- **Follows:** a fraud-detection model and the application that uses it are always two different things.
- **Cost:** a model offered as a DataProduct, with a contract and an owner, becomes a contradiction.

**C. A, with "trained on" and "served on" as rules.** Every ML model is both trained and served on the platform (two `hasValue` restrictions on new relations).
```turtle
:trainedOn a owl:ObjectProperty . :servedOn a owl:ObjectProperty .
:MLModel rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :trainedOn ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] ,
    [ a owl:Restriction ; owl:onProperty :servedOn ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] .
```
- **Follows:** the reasoner can confirm both for every ML model.
- **Cost:** two more relations. It is also wrong if "/" means "or": the reasoner would conclude that the model trained elsewhere was trained here.

| | A | B | C |
|---|---|---|---|
| New relations | none | none | `:trainedOn`, `:servedOn` |
| "Trained/served" means | open | open | both |
| Can also be an AnalyticalApplication | open | no | open |
| Arrows in the diagram | to PlatformResource | to PlatformResource | to PlatformResource, and two to the platform |

**I recommend A.** It matches the three earlier terms and doesn't force a meaning on "/". Training and serving can follow with `/define-relation`.

## Proposed UATs
All three alternatives parse, have no contradiction and pass the existing UATs offline.

| # | UAT | A | B | C | Protects |
|---|-----|---|---|---|---|
| 1 | What is an ML model? | – | – | – | The definition (its answer is judged only in a live run) |
| 2 | An ML model is a PlatformResource. | True | True | True | Its place in the model |
| 3 | An ML model can be an AnalyticalApplication. | Unknown | False | Unknown | What is left open, or the separation in B |
| 4 | A PlatformService can be an ML model. | False | False | False | Services and the things built with them stay apart |
| 5 | Every ML model is trained on the AcmeAnalyticalPlatform. | – | – | True | The "trained on" rule in C |
