# Session: ontology-acme-analytical-platform-b-v1.0-modelling

- Date: 2026-12-08 08:53:40
- Session: `e863c718-cc23-484f-a648-32ab3284758a`
- Exported: 2026-12-08 08:56:18

## Summary

- **Goal:** define the term Dashboard ("A visual report of data, built on the platform.") in the ACME "b" v1.0 ontology with `/define-term`.
- **Alternatives:** a kind of PlatformResource (A), A and never a DataProduct (B), A with "built on" as a rule (C).
- **Decision:** A, with one UAT: "A Dashboard is a PlatformResource."
- **Outcome:** statement 0006 and `:Dashboard` are CONFIRMED at level 1; all UATs pass offline.
- **Open:** whether a Dashboard can also be a DataProduct; "built on" as a relation for all PlatformResources. Nothing was committed.

## Transcript

### User

`/define-term` "Dashboard" "A visual report of data, built on the platform."

### Claude

Active ontology: **ACME analytical platform "b" v1.0**. I'm saving the term as DRAFT 0006, then trying the possible models on copies.

**Dashboard is new.** The ontology has no such term, no synonym and no term for a report, so I propose to create it. I found no conflict with statements 0001–0005 (my own reading). I read "the platform" as the AcmeAnalyticalPlatform. Your description is the same as the definition in ACME v4.0.

There are many Dashboards and new ones can appear, so it is a concept (an OWL *class*), not one named thing. "Built on the platform" also matches what a PlatformResource is, so all three alternatives make it a kind of PlatformResource. They share:
- **Label:** Dashboard
- **Definition:** "A visual report of data, built on the platform."
- **Level:** 1

### Alternatives

**A. A kind of PlatformResource (recommended).** Every Dashboard is a PlatformResource, just like DataProduct. The rest of your description stays as text.
```turtle
:Dashboard a owl:Class ; rdfs:subClassOf :PlatformResource .
```
- **Follows:** a sales dashboard is something ProductTeams can create, manage and share. A Team, PlatformService or Environment is never a Dashboard.
- **Stays open:** whether a Dashboard can also be a DataProduct.
- **Cost:** the reasoner knows nothing about "visual" or "built on".

**B. A, and never a DataProduct.** This separation (*disjointness*) is **my addition**; your description doesn't say it.
```turtle
:Dashboard a owl:Class ; rdfs:subClassOf :PlatformResource ; owl:disjointWith :DataProduct .
```
- **Follows:** nothing is both a Dashboard and a DataProduct.
- **Cost:** if a team offers its sales dashboard as a DataProduct, with a contract and an owner, that is a contradiction.

**C. A, with "built on" as a rule.** Every Dashboard is linked to the platform by a new relation (a *hasValue restriction*).
```turtle
:builtOn a owl:ObjectProperty .
:Dashboard a owl:Class ; rdfs:subClassOf :PlatformResource ,
    [ a owl:Restriction ; owl:onProperty :builtOn ; owl:hasValue :AcmeAnalyticalPlatform ; :level 1 ] .
```
- **Follows:** every Dashboard is built on the AcmeAnalyticalPlatform.
- **Cost:** one more relation, stated only for Dashboards, although it probably holds for every PlatformResource.

All three draw an arrow from Dashboard to PlatformResource in the diagram. C also draws one to the platform.

**I recommend A:** it adds no rule you didn't state, and it treats Dashboard the same way as DataProduct. "Built on" fits better later, as a `/define-relation` for all PlatformResources.

### Proposed UATs

I tried each alternative on a copy: no contradictions, and all existing UATs pass offline. These are the reasoner's answers:

| # | UAT | A | B | C | Protects |
|---|-----|---|---|---|----------|
| 1 | *What is a Dashboard?* | – | – | – | The term can be explained (the answer is judged only in a live run) |
| 2 | A Dashboard is a PlatformResource. | True | True | True | Its place in the model |
| 3 | A Dashboard can be a DataProduct. | Unknown | **False** | Unknown | Whether the two are kept apart |
| 4 | A PlatformService can be a Dashboard. | False | False | False | The tool is not confused with what is built with it |
| 5 | Every Dashboard is built on the AcmeAnalyticalPlatform. | – | – | **True** | The "built on" rule (only with C) |

"Unknown" means that the ontology neither confirms nor excludes it.
