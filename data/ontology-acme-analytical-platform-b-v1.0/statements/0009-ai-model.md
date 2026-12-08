# 0009 · AI model

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term "AI model" "An AI model (for example a large language model) used on the platform."

## Refinements

None.

## Conflicts

No contradiction. The ontology has no such term and no synonym. There is an overlap with ML model (statement 0008), by own reading: in general usage a large language model is also a machine learning model, so one thing can fit both descriptions. The descriptions differ in what happens on the platform: an ML model is "trained/served" there, an AI model is "used" there. The alternatives show the ways to handle the overlap.

"The platform" is read as `:AcmeAnalyticalPlatform` (statement 0001). "Used on the platform" does not say by whom, so it is not modelled with `:uses`. The name and description are the same as for `:AIModel` in ACME v4.0, where it is a kind of PlatformResource with no stated link to ML model.

## Alternatives

In all four: IRI `:AIModel`, label "AI model" as typed, the user's description as the definition, level 1. "Used on the platform" and the large language model example are in the definition text only. All were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0008.

**A. A kind of PlatformResource, overlap left open (recommended).** The link to PlatformResource is not in the description; it is proposed because the four kinds of statements 0005–0008 are modelled that way.

```turtle
:AIModel a owl:Class ; rdfs:subClassOf :PlatformResource .
```

Follows: what holds for every PlatformResource holds for AI models; a Team, PlatformService or Environment is never one. Open: whether something can be both an AI model and an ML model. Diagram: an arrow to PlatformResource. Cost: the reasoner does not know how the two kinds of model relate.

**B. A, and every ML model is an AI model.** Claude's addition, from general usage: machine learning is a part of AI. Changes the model of statement 0008.

```turtle
:AIModel a owl:Class ; rdfs:subClassOf :PlatformResource .
:MLModel rdfs:subClassOf :AIModel .
```

Follows: also, rules about AI models hold for every ML model. Diagram: also an arrow from ML model to AI model. Cost: wrong if people at ACME say "AI model" only for models such as large language models, and not for, say, a sales forecast model.

**C. A, and nothing is both an AI model and an ML model.** The separation is Claude's addition.

```turtle
:AIModel a owl:Class ; rdfs:subClassOf :PlatformResource ; owl:disjointWith :MLModel .
```

Follows: also, an AI model is never an ML model. Diagram: as A. Cost: a large language model that a team trains or serves on the platform fits both descriptions, and would be a contradiction.

**D. Only the term, not a PlatformResource.** Takes "used" literally: a model bought from a vendor is used on the platform, but no ProductTeam created it.

```turtle
:AIModel a owl:Class .
```

Follows: nothing beyond the definition. Open: whether it is a PlatformResource, or even a PlatformService. Diagram: a box without arrows. Cost: not connected to anything, and modelled differently from the four other kinds.

**Recommended: A.** It claims the least about ML models while staying connected, and B or C can be added later. PlatformResource means "creates, manages or shares", so a vendor's model still fits if a ProductTeam manages or shares it.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run.

| # | UAT | A | B | C | D |
|---|-----|---|---|---|---|
| 1 | Question: What is an AI model? | – | – | – | – |
| 2 | An AI model is a PlatformResource. | True | True | True | Unknown |
| 3 | Every ML model is an AI model. | Unknown | True | False | Unknown |
| 4 | A PlatformService can be an AI model. | False | False | False | Unknown |

## Decision

Alternative A (a kind of PlatformResource), with UATs 1 and 2. Approved on 2026-12-08, at level 1.

## Result

- Added the class `:AIModel`, a subclass of `:PlatformResource`. Level 1, CONFIRMED.
- Added [uat-statement-0009-ai-model.yaml](../UAT/uat-statement-0009-ai-model.yaml): `Q1-what-is-an-ai-model`, `S1-ai-model-is-a-resource`.
- "Used on the platform" and the large language model example are in the definition only. Whether something can be both an AI model and an ML model (statement 0008) stays open.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term AI model ("An AI model (for example a large language model) used on the platform.") be modelled, given that it overlaps with ML model? To change the name, the description or the level (now 1), type it under Other.
**Options offered:** A. Kind of PlatformResource (Recommended) / B. ML models are AI models / C. Never both / D. Only the term
**A:** A. Kind of PlatformResource (Recommended)

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which UATs for AI model should be added? Each gets the expected answer of the alternative you pick.
**Options offered:** 1. What is it? / 2. Is a PlatformResource / 3. ML model is an AI model / 4. Service is an AI model
**A:** 1. What is it?, 2. Is a PlatformResource

### 2026-12-08 · Q3
**Q:** [define-term · approval] Statement 0009 added the concept AI model (:AIModel) as a kind of PlatformResource, with your description as its definition, at level 1, and 2 UATs. All UATs pass offline. Do you approve? For another name, definition or level, or any other change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
