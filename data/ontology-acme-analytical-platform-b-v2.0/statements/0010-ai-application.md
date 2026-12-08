# 0010 · AI Application

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term "AI Application" "An application built on top of one or more AI models."

## Refinements

None.

## Conflicts

No contradiction. The ontology has no such term and no synonym, and no relation for "built on top of". AI model exists (statement 0009) and is reused.

There is a possible overlap with AnalyticalApplication (statement 0007), by own reading: both are applications, and one that does analysis with an AI model fits both descriptions. Nothing says that every AI Application does analysis. Alternative D makes it a kind of AnalyticalApplication; the others leave the overlap open.

ACME v4.0 has the same description for `:AIApplication`, with the label "AI application". There it is a kind of PlatformResource, and the link to AI model is in the definition text only.

## Alternatives

In all four: IRI `:AIApplication`, label "AI Application" as typed, the user's description as the definition, level 1. All were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0009.

**A. A kind of PlatformResource, the AI models in the text only.** The link to PlatformResource is not in the description; it is proposed because the five kinds of statements 0005–0009 are modelled that way.

```turtle
:AIApplication a owl:Class ; rdfs:subClassOf :PlatformResource .
```

Follows: what holds for every PlatformResource holds for AI Applications. Diagram: an arrow to PlatformResource. Cost: the reasoner knows no link between AI Application and AI model.

**B. A, and every AI Application is built on top of at least one AI model (recommended).** Adds the relation "built on top of", at level 1.

```turtle
:builtOnTopOf a owl:ObjectProperty .
:AIApplication a owl:Class ; rdfs:subClassOf :PlatformResource ,
    [ a owl:Restriction ; owl:onProperty :builtOnTopOf ; owl:someValuesFrom :AIModel ] .
```

Follows: also, the rule itself. "One or more" is the "at least one" of `owl:someValuesFrom`. Open: whether something else built on top of an AI model is an AI Application. Diagram: also an arrow to AI model, "built on top of some". Cost: one more relation. The reasoner keeps the rule as a stated fact: it does not invent an unnamed AI model, and an application without a known model is not an error.

**C. B, and whatever is built on top of an AI model is an AI Application.** Reads the description as a full definition, in both directions.

```turtle
# B, and:
[] a owl:Restriction ; owl:onProperty :builtOnTopOf ; owl:someValuesFrom :AIModel ;
    rdfs:subClassOf :AIApplication .
```

Follows: also, the reasoner recognises AI Applications by what they are built on. Diagram: as B; the extra rule is not drawn. Cost: the rule does not check that the thing is an application. A Dashboard built on top of an AI model becomes an AI Application too.

**D. B, as a kind of AnalyticalApplication.** Claude's addition; the description only says "an application".

```turtle
:AIApplication a owl:Class ; rdfs:subClassOf :AnalyticalApplication ,
    [ a owl:Restriction ; owl:onProperty :builtOnTopOf ; owl:someValuesFrom :AIModel ] .
```

Follows: every AI Application is an AnalyticalApplication, and so a PlatformResource. Diagram: arrows to AnalyticalApplication and AI model. Cost: wrong for an AI Application that does no analysis, for example a chatbot that only writes texts.

**Recommended: B.** The description itself connects the term to AI model, which exists, and B says exactly that and no more. C or D can be added later.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run. "–" in A: the relation does not exist there.

| # | UAT | A | B | C | D |
|---|-----|---|---|---|---|
| 1 | Question: What is an AI Application? | – | – | – | – |
| 2 | An AI Application is a PlatformResource. | True | True | True | True |
| 3 | Every AI Application is built on top of at least one AI model. | – | True | True | True |
| 4 | Everything built on top of an AI model is an AI Application. | – | Unknown | True | Unknown |
| 5 | Every AI Application is an AnalyticalApplication. | Unknown | Unknown | Unknown | True |

## Decision

Alternative A (a kind of PlatformResource, the AI models in the text only), with UATs 1 and 2. Approved on 2026-12-08, at level 1.

## Result

- Added the class `:AIApplication`, a subclass of `:PlatformResource`. Level 1, CONFIRMED.
- Added [uat-statement-0010-ai-application.yaml](../UAT/uat-statement-0010-ai-application.yaml): `Q1-what-is-an-ai-application`, `S1-ai-application-is-a-resource`.
- "Built on top of one or more AI models" is in the definition only; there is no relation to `:AIModel`. Whether an AI Application can also be an AnalyticalApplication (statement 0007) stays open.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term AI Application ("An application built on top of one or more AI models.") be modelled? To change the name, the description or the level (now 1), type it under Other.
**Options offered:** B. Built on AI models (Recommended) / A. Kind of PlatformResource / C. Both directions / D. Kind of AnalyticalApplication
**A:** A. Kind of PlatformResource

### 2026-12-08 · Q2
**Q:** [define-term · UATs, 1 of 2] Which of these UATs for AI Application should be added?
**Options offered:** 1. What is it? / 2. Is a PlatformResource / 3. Built on an AI model
**A:** 1. What is it?, 2. Is a PlatformResource

### 2026-12-08 · Q3
**Q:** [define-term · UATs, 2 of 2] Which of these UATs about the limits of AI Application should be added? Each gets the expected answer of the alternative you pick.
**Options offered:** 4. The rule backwards / 5. Is an AnalyticalApplication / None of these
**A:** None of these

### 2026-12-08 · Q4
**Q:** [define-term · approval] Statement 0010 added the concept AI Application (:AIApplication) as a kind of PlatformResource, with your description as its definition, at level 1, and 2 UATs. All UATs pass offline. Do you approve? For another name, definition or level, or any other change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
