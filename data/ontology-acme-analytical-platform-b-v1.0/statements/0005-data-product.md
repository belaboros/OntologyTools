# 0005 · DataProduct

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term "DataProduct" "A trustable data with contract, owner, metadata, built by automated (ingestion and/or processing) data pipeline(s)."

## Refinements

None.

## Conflicts

None found (own reading: the ontology has no such term, no synonym, and no term for contract, owner, metadata or pipeline). The description is the same as the definition of `:DataProduct` in ACME v4.0, where it is a kind of PlatformResource.

## Alternatives

In all three: label "DataProduct", the user's description as the definition, level 1. All were tried on a copy: they parse, cause no inconsistency and pass the UATs of statements 0001–0004.

**A. A concept of its own.** There are many DataProducts; how they relate to the rest is not said.

```turtle
:DataProduct a owl:Class .
```

Follows: nothing yet. Diagram: a box without arrows. Cost: not connected; nothing even excludes that a Team is a DataProduct.

**B. A kind of PlatformResource (recommended).** Every DataProduct is a PlatformResource. Contract, owner, metadata and pipelines are in the definition text only.

```turtle
:DataProduct a owl:Class ; rdfs:subClassOf :PlatformResource .
```

Follows: what holds for every PlatformResource holds for DataProducts; a Team, PlatformService or Environment is never a DataProduct. Diagram: an arrow to PlatformResource. Cost: the link to PlatformResource is not in the description; the reasoner knows nothing about contracts or pipelines.

**C. B with its parts as rules.** Every DataProduct also has at least one contract, owner and metadata, and is built by at least one pipeline.

```turtle
:DataProduct a owl:Class ; rdfs:subClassOf :PlatformResource ,   # as in B
    [ a owl:Restriction ; owl:onProperty :hasContract ; owl:someValuesFrom :DataContract ] ,
    [ a owl:Restriction ; owl:onProperty :hasMetadata ; owl:someValuesFrom :Metadata ] ,
    [ a owl:Restriction ; owl:onProperty :builtBy ; owl:someValuesFrom :DataPipeline ] ,
    [ a owl:Restriction ; owl:onProperty :hasOwner ; owl:someValuesFrom owl:Thing ; :level 1 ] .   # who the owner is stays open
:DataContract a owl:Class . :Metadata a owl:Class . :DataPipeline a owl:Class .
:hasContract a owl:ObjectProperty . :hasMetadata a owl:ObjectProperty . :builtBy a owl:ObjectProperty . :hasOwner a owl:ObjectProperty .
```

Follows: also, the four rules as stated facts. A DataProduct without a known contract is not an error. Diagram: also arrows to DataContract, Metadata and DataPipeline; none for the owner. Cost: three more concepts and four relations at once, whose definitions the description does not give.

**Recommended: B.** It places the term where ProductTeams already create, manage and share things; contract, owner, metadata and pipelines can follow one by one.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run.

| # | UAT | A | B | C |
|---|-----|---|---|---|
| 1 | Question: What is a DataProduct? | – | – | – |
| 2 | A DataProduct is a PlatformResource. | Unknown | True | True |
| 3 | A Team can be a DataProduct. | Unknown | False | False |
| 4 | Every PlatformResource is a DataProduct. | Unknown | Unknown | Unknown |
| 5 | Every DataProduct has a contract. | – | – | True |

## Decision

Alternative B (a kind of PlatformResource), with UATs 1, 2 and 4. Approved on 2026-12-08, at level 1.

## Result

- Added the class `:DataProduct`, a subclass of `:PlatformResource`. Level 1, CONFIRMED.
- Added [uat-statement-0005-data-product.yaml](../UAT/uat-statement-0005-data-product.yaml): `Q1-what-is-a-data-product`, `S1-data-product-is-a-resource`, `S2-every-resource-is-a-data-product`.
- Contract, owner, metadata and pipelines are in the definition only.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should the new term DataProduct ("A trustable data with contract, owner, metadata, built by automated (ingestion and/or processing) data pipeline(s).") be modelled? To change the name, the description or the level (now 1), type it under Other.
**Options offered:** B. Kind of PlatformResource (Recommended) / A. A concept of its own / C. With its parts as rules
**A:** B. Kind of PlatformResource (Recommended)

### 2026-12-08 · Q2
**Q:** [define-term · UATs] Which UATs for DataProduct should be added? (For UAT 5 "Every DataProduct has a contract", which only works with C, type 5 under Other.)
**Options offered:** 1. What is it? / 2. Is a PlatformResource / 3. Team is a DataProduct / 4. Every PlatformResource
**A:** 1. What is it?, 2. Is a PlatformResource, 4. Every PlatformResource

### 2026-12-08 · Q3
**Q:** [define-term · approval] Statement 0005 added the concept DataProduct as a kind of PlatformResource, with your description as its definition, at level 1, and 3 UATs. All UATs pass offline. Do you approve? For another name, definition or level, or any other change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
