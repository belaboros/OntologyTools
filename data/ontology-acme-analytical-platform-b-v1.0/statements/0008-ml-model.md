# 0008 · ML model

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term "ML model" "A machine learning model trained/served on the platform."

## Refinements

None.

## Conflicts

None found (own reading: the ontology has no such term, no synonym, and no term for a model, training or serving). "The platform" is read as `:AcmeAnalyticalPlatform` (statement 0001). "Trained/served" can mean "and" or "or"; alternatives A and B leave that open, C reads it as "and". The name and description are the same as for `:MLModel` in ACME v4.0, where it is a kind of PlatformResource.

## Alternatives

In all three: IRI `:MLModel`, label "ML model" as typed (the labels of the other classes are written as one word), the user's description as the definition, level 1, and a kind of PlatformResource. That link is not in the description; it is proposed because DataProduct, Dashboard and AnalyticalApplication are modelled that way. All were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0007.

**A. A kind of PlatformResource (recommended).** Every ML model is a PlatformResource. "Trained/served" is in the definition text only.

```turtle
:MLModel a owl:Class ; rdfs:subClassOf :PlatformResource .
```

Follows: what holds for every PlatformResource holds for ML models; a Team, PlatformService or Environment is never one. Open: whether one can also be a DataProduct, Dashboard or AnalyticalApplication. Diagram: an arrow to PlatformResource. Cost: the reasoner knows nothing about training or serving.

**B. A, and never one of the other three kinds.** The separation is Claude's addition; the description does not say it.

```turtle
:MLModel a owl:Class ; rdfs:subClassOf :PlatformResource ;
    owl:disjointWith :DataProduct , :Dashboard , :AnalyticalApplication .
```

Follows: also, an ML model is never a DataProduct, Dashboard or AnalyticalApplication. Diagram: as A. Cost: a model that is offered as a DataProduct, with contract and owner, becomes a contradiction. Whether the other three exclude each other stays open.

**C. A, with "trained on" and "served on" as rules.** Every ML model is both trained and served on the ACME analytical platform.

```turtle
:trainedOn a owl:ObjectProperty . :servedOn a owl:ObjectProperty .
:MLModel a owl:Class ; rdfs:subClassOf :PlatformResource ,
    [ a owl:Restriction ; owl:onProperty :trainedOn ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] ,
    [ a owl:Restriction ; owl:onProperty :servedOn ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] .
```

Follows: also, every ML model is trained on the platform and served on it. Diagram: also two arrows to the platform. Cost: two more relations, and wrong if "/" means "or": for a model trained elsewhere and only served here, the reasoner would conclude that it was trained here.

**Recommended: A.** It is modelled like the three other kinds (statements 0005–0007) and does not decide what "/" means.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | Question: What is an ML model? | – | – | – |
| 2 | An ML model is a PlatformResource. | True | True | True |
| 3 | An ML model can be an AnalyticalApplication. | Unknown | False | Unknown |
| 4 | A PlatformService can be an ML model. | False | False | False |
| 5 | Every ML model is trained on the AcmeAnalyticalPlatform. | – | – | True |

## Decision

Alternative A (a kind of PlatformResource), with UATs 1 and 2. Approved on 2026-12-08, at level 1.

## Result

- Added the class `:MLModel`, a subclass of `:PlatformResource`. Level 1, CONFIRMED.
- Added [uat-statement-0008-ml-model.yaml](../UAT/uat-statement-0008-ml-model.yaml): `Q1-what-is-an-ml-model`, `S1-ml-model-is-a-resource`.
- "Trained/served on the platform" is in the definition only; whether "/" means both or at least one stays open. So does whether an ML model can also be a DataProduct, Dashboard or AnalyticalApplication.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term ML model ("A machine learning model trained/served on the platform.") be modelled? To change the name, the description or the level (now 1), type it under Other.
**Options offered:** A. Kind of PlatformResource (Recommended) / B. Never one of the other kinds / C. Trained and served as rules
**A:** A. Kind of PlatformResource (Recommended)

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which UATs for ML model should be added? (For UAT 5 "Every ML model is trained on the AcmeAnalyticalPlatform", which only works with C, type 5 under Other.)
**Options offered:** 1. What is it? / 2. Is a PlatformResource / 3. Can be an application / 4. Service is an ML model
**A:** 1. What is it?, 2. Is a PlatformResource

### 2026-12-08 · Q3
**Q:** [define-term · approval] Statement 0008 added the concept ML model (:MLModel) as a kind of PlatformResource, with your description as its definition, at level 1, and 2 UATs. All UATs pass offline. Do you approve? For another name, definition or level, or any other change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
