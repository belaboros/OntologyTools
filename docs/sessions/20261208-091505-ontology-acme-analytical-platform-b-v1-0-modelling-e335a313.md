# Session: ontology-acme-analytical-platform-b-v1.0-modelling

- Date: 2026-12-08 09:15:05
- Session: `e335a313-5346-41f8-9f66-e87cd055e910`
- Exported: 2026-12-08 09:23:07

## Summary

- **Goal:** define the terms "AI model" (statement 0009) and "AI Application" (statement 0010) in the ACME "b" v1.0 ontology with `/define-term`.
- **AI model:** a kind of PlatformResource. It overlaps with ML model (statement 0008); the overlap is left open.
- **AI Application:** a kind of PlatformResource. Claude recommended a rule "built on top of at least one AI model"; the user chose to keep that in the definition text only.
- **Outcome:** `:AIModel` and `:AIApplication` added at level 1 and CONFIRMED, with 2 UATs each. All 10 UAT sets pass offline.
- **Open:** whether something can be both an AI model and an ML model, and both an AI Application and an AnalyticalApplication. There is no relation between AI Application and AI model.

## Transcript

### User

`/define-term` "AI model" "An AI model (for example a large language model) used on the platform."

### Claude

The active ontology is **ACME analytical platform "b" v1.0**. I read your input as name "AI model" and the rest as its description. I'll save it as a DRAFT, then try the possible models on copies.

## AI model: what I found

**The term is new, and nothing contradicts it.** The ontology has no "AI model" and no synonym for it. ACME v4.0 has the same name and description, as a kind of PlatformResource.

**It overlaps with ML model (statement 0008).** This is my own reading, not a reasoner result. A large language model is usually also seen as a machine learning model. Your descriptions differ in what happens on the platform: an ML model is *trained/served* there, an AI model is *used* there. If a team serves its own language model on the platform, is that an AI model, an ML model or both? The alternatives answer this differently.

## Alternatives

All four use the label "AI model", your description as the definition, and level 1. "Used on the platform" stays in the definition text, because it does not say who uses the model.

**A. A kind of PlatformResource, overlap left open (recommended).** Every AI model is a PlatformResource, like DataProduct, Dashboard, AnalyticalApplication and ML model. Your description doesn't say this; I propose it to match those four.
```turtle
:AIModel a owl:Class ; rdfs:subClassOf :PlatformResource .
```
- **Follows:** a Team, PlatformService or Environment is never an AI model.
- **Cost:** the reasoner does not know how AI models and ML models relate.

**B. A, and every ML model is an AI model.** This is my addition, from the general view that machine learning is part of AI. It also changes ML model.
```turtle
:AIModel a owl:Class ; rdfs:subClassOf :PlatformResource .
:MLModel rdfs:subClassOf :AIModel .
```
- **Follows:** every rule about AI models also holds for ML models.
- **Cost:** it is wrong if ACME people would not call a sales forecast model an "AI model".

**C. A, and nothing is both.** The separation (disjointness) is my addition.
```turtle
:AIModel a owl:Class ; rdfs:subClassOf :PlatformResource ; owl:disjointWith :MLModel .
```
- **Follows:** an AI model is never an ML model.
- **Cost:** the team's own language model from the example above could not be both, although it fits both descriptions.

**D. Only the term, not a PlatformResource.** This takes "used" literally: a vendor's model is used on the platform, but no ProductTeam created it.
```turtle
:AIModel a owl:Class .
```
- **Follows:** nothing beyond the definition.
- **Cost:** it is not connected to anything, and could even be a PlatformService.

In the diagram, A and C draw an arrow to PlatformResource. B also draws one from ML model to AI model. D is a box without arrows.

**I recommend A.** It matches the other four kinds and claims nothing about ML models that you didn't say. You can add B or C later. A vendor's model still fits if a ProductTeam manages or shares it, because a PlatformResource is something a team "creates, manages **or** shares".

## Proposed UATs

I tried each alternative on a copy. All four parse, cause no inconsistency and pass the existing UATs offline.

| # | UAT | Protects | A | B | C | D |
|---|-----|----------|---|---|---|---|
| 1 | What is an AI model? | The definition (answer judged only in a live run) | – | – | – | – |
| 2 | An AI model is a PlatformResource. | The link to PlatformResource | True | True | True | Unknown |
| 3 | Every ML model is an AI model. | The choice about the overlap | Unknown | True | False | Unknown |
| 4 | A PlatformService can be an AI model. | The separation from services | False | False | False | Unknown |

"Unknown" means the ontology leaves it open. A picked UAT gets the expected answer of the alternative you pick.

**AI model is now in the ACME "b" v1.0 ontology** as a kind of PlatformResource, at level 1. Statement 0009 and the term are both CONFIRMED, and all 9 UAT sets pass offline. Nothing is committed.

- **Statement:** [0009-ai-model.md](data/ontology-acme-analytical-platform-b-v1.0/statements/0009-ai-model.md)
- **UATs:** [uat-statement-0009-ai-model.yaml](data/ontology-acme-analytical-platform-b-v1.0/UAT/uat-statement-0009-ai-model.yaml)
- **Saved chat:** [20261208-091505-…-e335a313.md](docs/sessions/20261208-091505-ontology-acme-analytical-platform-b-v1-0-modelling-e335a313.md)

**Still open:** whether something can be both an AI model and an ML model. Once you know how ACME uses the two words, you can settle it with `/add-statement`, for example "Every ML model is an AI model" or "Nothing is both an AI model and an ML model".

**Possible next term:** of the kinds of PlatformResource next to AI model in ACME v4.0, only AI application is still missing here: `/define-term "AI application" "An application built on top of one or more AI models."` Its description connects it to AI model, so a relation between the two may come up there.

### User

`/define-term` "AI Application" "An application built on top of one or more AI models."

### Claude

The active ontology is still **ACME analytical platform "b" v1.0**. I read the name as "AI Application" and the rest as its description. I'll save it as a DRAFT and try the possible models on copies.

The secret guard refused the command because I used a recursive search, which a single file doesn't need. I'll rerun it with a plain search of that one file.

## AI Application: what I found

**The term is new, and nothing contradicts it.** There is no "AI Application", no synonym for it and no relation for "built on top of". AI model exists since statement 0009, so I reuse it.

**Two things to decide:**
- **The link to AI model.** Your description connects this term to another term in the ontology. That link can stay in the text or become a rule.
- **The overlap with AnalyticalApplication (statement 0007).** This is my own reading. Both are applications, and one that does analysis with an AI model fits both descriptions. But a chatbot that only writes texts does no analysis.

## Alternatives

All four use the label "AI Application" as you typed it, your description as the definition, and level 1. "AI model" and "ML model" have a small second word, so type "AI application" under Other if you want the same style.

**A. A kind of PlatformResource, with the AI models only in the text.** The link to PlatformResource is my proposal, to match the five other kinds. ACME v4.0 does it this way.
```turtle
:AIApplication a owl:Class ; rdfs:subClassOf :PlatformResource .
```
- **Follows:** what holds for every PlatformResource holds for AI Applications.
- **Cost:** the reasoner sees no link between AI Application and AI model.

**B. A, and every AI Application is built on top of at least one AI model (recommended).** This adds the relation "built on top of". "One or more" becomes "at least one" (`owl:someValuesFrom`).
```turtle
:builtOnTopOf a owl:ObjectProperty .
:AIApplication a owl:Class ; rdfs:subClassOf :PlatformResource ,
    [ a owl:Restriction ; owl:onProperty :builtOnTopOf ; owl:someValuesFrom :AIModel ] .
```
- **Follows:** the rule itself. If no AI model is known for some application, that is missing information, not an error.
- **Cost:** one more relation.

**C. B, and whatever is built on top of an AI model is an AI Application.** This reads your description in both directions.
```turtle
# B, and:
[] a owl:Restriction ; owl:onProperty :builtOnTopOf ; owl:someValuesFrom :AIModel ;
    rdfs:subClassOf :AIApplication .
```
- **Follows:** the reasoner recognises an AI Application by what it is built on.
- **Cost:** it does not check that the thing is an application. A Dashboard built on top of an AI model would become an AI Application too.

**D. B, but as a kind of AnalyticalApplication.** This is my addition; you only said "an application".
```turtle
:AIApplication a owl:Class ; rdfs:subClassOf :AnalyticalApplication ,
    [ a owl:Restriction ; owl:onProperty :builtOnTopOf ; owl:someValuesFrom :AIModel ] .
```
- **Follows:** every AI Application is an AnalyticalApplication, and so a PlatformResource.
- **Cost:** it is wrong for the chatbot above.

In the diagram, A draws an arrow to PlatformResource. B and C also draw "built on top of some" to AI model. D draws that arrow too, and one to AnalyticalApplication instead of PlatformResource.

**I recommend B.** It says what your description says and no more, apart from the PlatformResource link that all the other kinds have. You can add C or D later.

## Proposed UATs

I tried each alternative on a copy. All four parse, cause no inconsistency and pass the 9 existing UAT sets offline.

| # | UAT | Protects | A | B | C | D |
|---|-----|----------|---|---|---|---|
| 1 | What is an AI Application? | The definition (answer judged only in a live run) | – | – | – | – |
| 2 | An AI Application is a PlatformResource. | The link to PlatformResource | True | True | True | True |
| 3 | Every AI Application is built on top of at least one AI model. | The rule from your description | – | True | True | True |
| 4 | Everything built on top of an AI model is an AI Application. | Whether the rule also works backwards | – | Unknown | True | Unknown |
| 5 | Every AI Application is an AnalyticalApplication. | The choice about the overlap | Unknown | Unknown | Unknown | True |

UATs 3 and 4 don't work with A, because the relation doesn't exist there. "Unknown" means the ontology leaves it open.
