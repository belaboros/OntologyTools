# Spec 0005 · Model promotion of PlatformResources between environments as steps

- **Status:** implemented
- **Scope:** system
- **Idea:** [0005-environment-promotion-steps](../../ideas/0005-environment-promotion-steps.md)
- **Last updated:** 2026-12-01

> **Retired check (2026-12-05):** the automated check of this spec (`tools/ontology/check-promotion-steps.mjs`, its test and the `check:promotion-steps` npm script) was removed by [spec 0015](../0015-ontology-as-directory/spec.md) (FR-13). It read the git-ignored ACME v4 file of the old flat layout, which no longer exists. The ACME ontology now lives in `data/ontology-acme-analytical-platform-v4.0/`.

## Problem
The ACME analytical platform ontology ([acme-analytical-platform-v3.owl.ttl](../../../data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl)) says that every PlatformResource is created in the LAB environment, but not how it reaches the higher environments. In practice a resource is promoted LAB → DEV → ACC → PRD, and every step needs its own review and approval. This process, called productionization, is missing from the ontology, so it can be neither read nor drawn.

## Goals
- The ontology describes productionization as a named process made of three promotion steps, each from one environment to the next and each behind its own review and approval.
- The model reads as a process when the file is opened in the diagram editor at level 2: environments, steps, approvals and the order of the steps (the picture of Option 2 in the [research note](../../research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md)).
- The environments get a proper class, and the wrong label of `:environmentOf` is fixed.

## Non-goals
- Whether a promoted resource stays one individual or has a deployment per environment (idea Q5). Deployments may come later as level-3 detail.
- `:deployedIn` or any statement about which environment a resource is in now (idea Q8).
- Records of real promotions (who approved what, when).
- Drawing the process as a frame around its steps, and the annotation that asks for it. That is idea [0006](../../ideas/0006-draw-containers-from-annotation.md).
- Changes to v1, v2 or v3, or to any app's code.
- Committing `data/ontology-acme-analytical-platform/` to git or registering it as a dataset. The user commits it later (idea Q13).

## Users and scenarios
1. As an ontology author, I want the productionization process in the ontology, so that the platform's terms include how a resource gets to production.
2. As a newcomer reading the diagram at level 2, I want to see the three steps between the environments and the approval each one needs, so that I understand the path to PRD.
3. As an ontology author, I want one command that checks the new file, so that I know the model is complete and nothing from v3 was lost.

## Functional requirements
| ID   | Requirement | Priority (must/should/could) |
|------|-------------|------------------------------|
| FR-1 | A new file `data/ontology-acme-analytical-platform/acme-analytical-platform-v4.owl.ttl` holds the model. It is valid Turtle. v3 stays unchanged. | must |
| FR-2 | v4 keeps every statement of v3, except the label `"part of"@en` of `:environmentOf`. | must |
| FR-3 | A class `:Environment`. `:LAB`, `:DEV`, `:ACC` and `:PRD` are typed with it (their existing types stay). `:environmentOf` is labelled `"environment of"@en`. | must |
| FR-4 | Classes `:PromotionStep` and `:ReviewAndApproval`. Object properties `:fromEnvironment` and `:toEnvironment` (each functional, domain `:PromotionStep`, range `:Environment`) and `:requiresApproval` (domain `:PromotionStep`, range `:ReviewAndApproval`). | must |
| FR-5 | Three promotion steps: `:LAB_to_DEV` (LAB → DEV, needs `:Approval1`), `:DEV_to_ACC` (DEV → ACC, needs `:Approval2`), `:ACC_to_PRD` (ACC → PRD, needs `:Approval3`). Each approval is a `:ReviewAndApproval`. | must |
| FR-6 | A class `:Process` and an individual `:Productionization` of it. An object property `:hasStep`, a sub-property of the existing `:hasPart`, with domain `:Process` and range `:PromotionStep`. `:Productionization` has exactly the three steps of FR-5. | must |
| FR-7 | An object property `:nextStep` (domain and range `:PromotionStep`) with the property chain `:toEnvironment` then the inverse of `:fromEnvironment`. The order is also stated: `:LAB_to_DEV :nextStep :DEV_to_ACC` and `:DEV_to_ACC :nextStep :ACC_to_PRD`, and nothing else. The stated order agrees with what the chain implies. | must |
| FR-8 | *Removed 2026-12-01 (idea Q18): the ontology files are edited by hand, so the labels, definitions, levels and status of the new elements are no longer checked.* | — |
| FR-9 | One command checks v4 against FR-1 to FR-7. It exits 0 when all checks pass. Otherwise it exits non-zero and names each failed check and the missing or wrong statement. | must |

## Apps and shared data affected
No app changes. The diagram editor opens v4 as it opens any `.ttl` today.

Data: a new file in `data/ontology-acme-analytical-platform/`. This folder is not a registered dataset, has no contract and no owning app, and nothing reads it automatically. No library, base environment variable or contract is touched.

The check (FR-9) is a new js-ts script that uses N3.js, already installed for the editor. `/plan` decides where it lives and how it is run.

## Non-functional requirements
- The new axioms stay within OWL 2 DL. `:nextStep` is defined by a property chain, so it must not be declared functional, inverse-functional, irreflexive, asymmetric or disjoint, nor used in a cardinality restriction.
- The check script runs offline on the local, uncommitted files, in a few seconds.

## Acceptance criteria
All are checked by the FR-9 command unless noted.
- [ ] AC-1 (FR-1): Given v4, when it is parsed with N3.js, then there is no error. Given v3 before and after the change, then its bytes are identical (its SHA-256 stays `442556fbb4e5033665991aa25504495b10d8fd84eedd0951d907259bd420193f`, taken 2026-11-30 when this spec was written).
- [ ] AC-2 (FR-2): Given v3 and v4, then every v3 triple without a blank node is in v4, except `:environmentOf rdfs:label "part of"@en`. The number of v3 triples with a blank node equals the number in v4 that come from v3, so the existing restrictions and `owl:AllDifferent` lists are kept.
- [ ] AC-3 (FR-3): v4 has `:Environment a owl:Class`, `:X a :Environment` for X in LAB, DEV, ACC and PRD, and `:environmentOf rdfs:label "environment of"@en`, and no other label on `:environmentOf`.
- [ ] AC-4 (FR-4): v4 has the two classes and three object properties of FR-4 with those domains and ranges, and `owl:FunctionalProperty` on `:fromEnvironment` and `:toEnvironment`.
- [ ] AC-5 (FR-5): Each of the three steps is a `:PromotionStep` with exactly one `:fromEnvironment`, one `:toEnvironment` and one `:requiresApproval`, with the values in FR-5. Each approval is a `:ReviewAndApproval`. No two steps share an approval.
- [ ] AC-6 (FR-6): v4 has `:Process a owl:Class`, `:Productionization a :Process`, `:hasStep rdfs:subPropertyOf :hasPart` with domain `:Process` and range `:PromotionStep`, and `:Productionization :hasStep` exactly the three steps.
- [ ] AC-7 (FR-7, NFR): `:nextStep` has domain and range `:PromotionStep` and a chain list of exactly two items, `:toEnvironment` then a blank node `owl:inverseOf :fromEnvironment`. The stated `:nextStep` triples are exactly the two in FR-7, and they equal the pairs (s1, s2) where s1's `:toEnvironment` is s2's `:fromEnvironment`. `:nextStep` has none of the characteristics forbidden in the NFR and is not used in a cardinality restriction.
- AC-8 (FR-8): *Removed 2026-12-01 (idea Q18).*
- [ ] AC-9 (FR-9): The command exits 0 on v4. A test runs it on altered copies of v4 (one with a step's `:requiresApproval` removed and one with an extra `:nextStep` triple): each exits non-zero and its output names the failed check.

## Edge cases and failure modes
- At level 1 the editor shows none of the new elements, and the environments' new `a :Environment` edges are hidden because `:Environment` is at level 2. The level-1 diagram stays as it is in v3.
- The chain axiom is a blank-node list. The editor doesn't draw it and shows it in `:nextStep`'s details. Only the stated `:nextStep` triples are drawn.
- `:hasPart` is transitive. Making `:hasStep` a sub-property means `:Productionization` is also part-of-related to the steps through `:hasPart`, which is intended. The existing `:AcmeAnalyticalPlatform :hasPart :LAB , …` is not changed.
- If the v4 file is missing or does not parse, the check names the file and the parse error with its line, and exits non-zero.

## Open questions
- None. The wording of labels and definitions is left to `/plan`. Suggested labels for the approvals are "review and approval 1 (LAB → DEV)" and so on.
