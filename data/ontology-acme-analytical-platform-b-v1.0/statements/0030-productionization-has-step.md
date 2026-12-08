# 0030 · The steps of Productionization

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> Make Productionization a Frame holding the
> LAB_to_DEV, DEV_to_ACC, ACC_to_PRD,
> Approval1, Approval2 and Approval3
> inside.
>
> Use the ":hasStep" approach.

Given in chat, after the options for the frame were compared there. A frame needs a drawn link between Productionization and each shape inside (spec 0019 of the diagram editor). The ":hasStep" approach is a new relation "has step" from Productionization to the six, under "consists of". The frame itself is stored in the layout file, not in the ontology.

## Refinements

None.

## Conflicts

No contradiction. The ontology has no relation "has step"; `:consistsOf` (statement 0002) is more general, and "has step" becomes a kind of it. All ends exist (statements 0024, 0025 and 0027).

**Not aligned** (own reading): the approach was described in chat as "every Productionization has all six steps". In statement 0029 (Q1) the user then said that a promotion can end without a next step, with the example of a Dashboard that stays in DEV. The go-live of that Dashboard has no ACC_to_PRD. The two alternatives are the ways out.

## Alternatives

In both: `:hasStep` (label "has step"), level 2, a kind of `:consistsOf`, so each step is also part of its Productionization. Both were tried on a copy: they parse, cause no inconsistency and pass all existing UATs. In both, six arrows from Productionization, from level 2, which the frame then hides.

**A. Every go-live has all six steps.** As described in chat and as in ACME v4.0.

```turtle
:hasStep a owl:ObjectProperty ; rdfs:subPropertyOf :consistsOf .
:Productionization rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :hasStep ; owl:someValuesFrom :LAB_to_DEV ] .
# the same for the other five
```

Follows: every Productionization has each of the six steps, recorded or not. Stays open: whether something else can be a step, or have one. Arrows: "has step some". Cost: a go-live that stops in DEV is still said to have an ACC_to_PRD. The reasoner does not report that as an error.

**B. A go-live can have these six kinds of steps (recommended).**

```turtle
:hasStep a owl:ObjectProperty ; rdfs:subPropertyOf :consistsOf ;
    rdfs:domain :Productionization ;
    rdfs:range [ a owl:Class ; owl:unionOf ( :LAB_to_DEV :DEV_to_ACC :ACC_to_PRD :Approval1 :Approval2 :Approval3 ) ] .
```

Follows: whatever has a step is a Productionization, and every step is one of the six kinds; a Team as a step is a contradiction. Stays open: which steps a particular go-live has. Arrows: "has step". Cost: another kind of step, or another process with steps, needs a wider range or domain first; "every go-live includes an Approval1" is not said.

**Recommended: B.** It fits the go-live that stops in DEV (statement 0029).

## Proposed UATs

Verdicts from the offline reasoner. UAT 1 is a question, judged only in a live run.

| # | UAT | A | B |
|---|-----|---|---|
| 1 | Question: What are the steps of Productionization? | – | – |
| 2 | Every Productionization has an Approval3 as a step. | True | Unknown |
| 3 | A step of a Productionization is part of it. | True | True |
| 4 | A Team can be a step of a Productionization. | Unknown | False |

## Decision

Alternative B with UAT 1. Approved on 2026-12-08; no reason was given.

## Result

- Added the relation `:hasStep` ("has step"), a subproperty of `:consistsOf`, with the domain `:Productionization` and as range the union of `:LAB_to_DEV`, `:DEV_to_ACC`, `:ACC_to_PRD`, `:Approval1`, `:Approval2` and `:Approval3`. Level 2, CONFIRMED.
- Added [uat-statement-0030-productionization-has-step.yaml](../UAT/uat-statement-0030-productionization-has-step.yaml): `Q1-steps-of-productionization`.
- Diagram: Productionization is a frame around the six, made at level 2 and inherited by levels 3 and 4. It hides the six "has step" arrows. The layout files of levels 2, 3 and 4 were changed: at level 2 the six shapes kept their positions; at levels 3 and 4 the frame and the six were placed below the platform grid, and no other shape moved.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-relation · modelling alternative] Does every Productionization have all six steps (LAB_to_DEV, DEV_to_ACC, ACC_to_PRD, Approval1, Approval2, Approval3), or can it have them? In statement 0029 you said a promotion can end without a next step, such as a Dashboard that stays in DEV. Both options allow the same frame. To change the label "has step", the level (now 2) or the statement, type it under Other.
**Options offered:** B. Can have these steps (Recommended) / A. Every one has all six
**A:** B. Can have these steps (Recommended)

### 2026-12-08 · Q2
**Q:** [define-relation · UATs] Which UATs for "has step" (from Productionization to its promotions and approvals) should be added? 2 and 4 get the expected answer of the model you pick. For none, type it under Other.
**Options offered:** 1. What are the steps? / 2. Always an Approval3 / 3. A step is a part / 4. A Team as a step
**A:** 1. What are the steps?

### 2026-12-08 · Q3
**Q:** [define-relation · approval] Statement 0030 added the relation "has step" (level 2, a kind of "consists of") from Productionization to LAB_to_DEV, DEV_to_ACC, ACC_to_PRD, Approval1, Approval2 and Approval3, 1 UAT question, and the Productionization frame around these six at levels 2, 3 and 4. All UATs pass offline. Do you approve? Reload the diagram editor page to see the frame. For any change, type it under Other.
**Options offered:** Approve / Pick another alternative / Withdraw
**A:** Approve
