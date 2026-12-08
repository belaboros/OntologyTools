# 0027 · Approval1, Approval2 and Approval3

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-term Approval1 "The review and workload approval validates the business value, architectural fitness, engineering (like cost- and performance-efficiency), security aspects and requested WorkloadBudget of an an initiative. A WorkloadBudget is neccessary to deploy any PlatformResource to upper environments: DEV, ACC and PRD. Re-approval is neccessary if case of major changes in those areas."
>
> /define-term Approval2 "During the second review the ProductTeam has to proof that their application complies with the architectural, engineering and security policies designated during the first approval round."
>
> /define-term Approval3 "During the final review, the ProductTeam proofs that their PlatformResource is ready for the production-like load based on the score-cards, operational dashboards, excution logs, performace-, load-, capacity-tests, ..."

Given in one message. Kept together: three rounds of one review process; the second refers to the first.

## Refinements

None.

## Conflicts

None found. The ontology has no approval or review term; the definition of `:Productionization` (statement 0024) says that a PlatformResource is "reviewed, approved and promoted", which fits. Two remarks (own reading):

- The description of Approval1 uses "WorkloadBudget" and "initiative", which are not terms of this ontology. They stay plain words in the definition.
- The description of Approval2 says "their application", the one of Approval3 "their PlatformResource". Read literally, Approval2 would not cover a Dashboard or a DataProduct. The wording is kept.

ACME v4.0 has the same three terms with the same descriptions, at level 2, as kinds of a class ReviewAndApproval.

## Alternatives

In both: classes, because each initiative goes through its own reviews and an approval can be repeated; the names as labels; the descriptions as definitions, with or without spelling corrections (Q2); level 2. Also in both, and not in the descriptions: the three exclude each other, and none of them is one of the eight kinds in the disjointness list of statement 0004 (Team, PlatformResource, PlatformService, Environment, Productionization and the three promotions). Both were tried on a copy: they parse, cause no inconsistency and pass all existing UATs.

Spelling corrections: "an an initiative" → "an initiative", "neccessary" → "necessary" (twice), "if case of" → "in case of", "has to proof" → "has to prove", "proofs" → "proves", "excution" → "execution", "performace" → "performance".

**A. Only the terms (recommended).** Three separate classes, added to the disjointness list of statement 0004.

```turtle
:Approval1 a owl:Class .   # the same for :Approval2 and :Approval3
```

Follows: only what they are not. Diagram: three boxes without arrows. Cost: a rule for all approvals has to be written three times.

**B. Three kinds of ReviewAndApproval.** A shared class above the three.

```turtle
:ReviewAndApproval a owl:Class .
:Approval1 a owl:Class ; rdfs:subClassOf :ReviewAndApproval .   # the same for :Approval2 and :Approval3
```

Follows: also, each of the three is a ReviewAndApproval. Other kinds stay possible. Diagram: four boxes and three subclass arrows. Cost: one concept more, with a name and a definition that the user did not give.

**Recommended: A.** It is the same choice as for the promotions (statement 0025), and nothing in the descriptions needs the shared class yet. It can be added above the three later without breaking anything.

Not offered: three named individuals. There would be one Approval1 for all initiatives, so a re-approval could not be told apart from the first one. Who reviews what, and which promotion needs which approval, belong to `/define-relation`.

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run. "–": cannot be said in that alternative.

| # | UAT | A | B |
|---|-----|---|---|
| 1 | Question: What is checked in Approval1, Approval2 and Approval3? | – | – |
| 2 | One review can be both an Approval1 and an Approval3. | False | False |
| 3 | An Approval1 is a LAB_to_DEV. | False | False |
| 4 | An Approval2 is a ReviewAndApproval. | – | True |

No UAT for something that stays open (Unknown): what people may assume, such as "Approval2 needs Approval1", needs relations that do not exist yet.

## Decision

Alternative A with the spelling corrected in the definitions, and UATs 1 and 3. Approved on 2026-12-08; no reason was given.

## Result

- Added the classes `:Approval1`, `:Approval2` and `:Approval3`. Level 2, CONFIRMED.
- Changed the disjointness list of statement 0004: the three join the eight kinds that were in it.
- Added [uat-statement-0027-approvals.yaml](../UAT/uat-statement-0027-approvals.yaml): `Q1-what-the-approvals-check`, `S1-approval-is-promotion`.
- What each review checks, who takes part and the WorkloadBudget are in the definitions only.
- Diagram: three new boxes without arrows, from level 2. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-term · modelling alternative] How should Approval1, Approval2 and Approval3 (the three review rounds before go-live) be modelled? To change a name, the level (now 2) or the statement itself, type it under Other.
**Options offered:** A. Only the terms (Recommended) / B. Kinds of ReviewAndApproval
**A:** A. Only the terms (Recommended)

### 2026-12-08 · Q2
**Q:** [define-term · definition text] Should the definitions of Approval1, Approval2 and Approval3 use your descriptions with the spelling corrected (for example "neccessary" to "necessary", "has to proof" to "has to prove")? Approval2 says "their application"; if you mean "their PlatformResource", type it under Other.
**Options offered:** Correct the spelling (Recommended) / Keep exactly as typed
**A:** Correct the spelling (Recommended)

### 2026-12-08 · Q3
**Q:** [define-term · UATs] Which UATs for Approval1, Approval2 and Approval3 should be added? 4 needs model B. For none, type it under Other.
**Options offered:** 1. What is checked? / 2. Two at once / 3. Is a promotion / 4. Is a ReviewAndApproval
**A:** 1. What is checked?, 3. Is a promotion

### 2026-12-08 · Q4
**Q:** [define-term · approval] Statement 0027 added the concepts Approval1, Approval2 and Approval3 (level 2, your descriptions with the spelling corrected, no arrows), the rule that they exclude each other and the eight existing kinds, and 2 UAT items. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
