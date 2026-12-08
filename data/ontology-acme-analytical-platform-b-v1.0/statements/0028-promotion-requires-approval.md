# 0028 · Each promotion requires an approval

- **Date:** 2026-12-08
- **Status:** CONFIRMED <!-- DRAFT | CONFIRMED | REPLACED by NNNN | WITHDRAWN -->

## Original statement

> /define-relation LAB_to_DEV "requires approval" Approval1
>
> /define-relation  DEV_to_ACC "requires approval" Approval2
>
> /define-relation  ACC_to_PRD "requires approval" Approval3

Given in one message. Kept together: one relation, "requires approval", used by the three promotions of statement 0025 with the three approvals of statement 0027.

## Refinements

None.

## Conflicts

None found. The ontology has no relation "requires approval", in either direction, and no more general one. All ends exist (statements 0025 and 0027). The definition of `:Productionization` (statement 0024), "reviewed, approved and promoted step-by-step", fits.

"Requires" answers "every or can": every promotion of the kind. Q1 and Q2 settled "only this kind" and "exactly one".

## Alternatives

**A. Exactly one, and only of its own kind (the only one offered).** The same pattern as for the owner of a PlatformResource (statement 0012). Level 2.

```turtle
:requiresApproval a owl:ObjectProperty .   # label "requires approval"
:LAB_to_DEV rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :requiresApproval ; owl:allValuesFrom :Approval1 ] ,
    [ a owl:Restriction ; owl:onProperty :requiresApproval ;
      owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :Approval1 ] .
# the same for :DEV_to_ACC with :Approval2 and :ACC_to_PRD with :Approval3
```

Follows: what a LAB_to_DEV requires is an Approval1, and two approvals required by one LAB_to_DEV are the same one. Stays open: whether several promotions share an approval, whether the approval was given, and whether other things require approvals. Diagram: three arrows, labelled "requires approval only", from level 2. Cost: none of the existing UATs break. The "at least one" half is a stated fact; the reasoner does not invent an unnamed approval.

It was tried on a copy: it parses, causes no inconsistency and passes all existing UATs.

Not offered, because the answers leave only details that were not asked for:

- At most one approval for everything that ever requires one (`owl:FunctionalProperty`). Tried on a copy: a Productionization that requires an Approval1 and an Approval2 is then a contradiction.
- Only the three promotions may require approvals (a domain). Left open, as for "from" and "to" (statement 0026).

## Proposed UATs

Verdicts from the offline reasoner.

| # | UAT | A |
|---|-----|---|
| 1 | Every LAB_to_DEV requires exactly one Approval1; the same for DEV_to_ACC with Approval2 and ACC_to_PRD with Approval3 (three items). | True |
| 2 | A DEV_to_ACC can require an Approval3. | False |
| 3 | One LAB_to_DEV can require two different Approval1 reviews. | False |
| 4 | Two different LAB_to_DEV promotions can require the same Approval1. | Unknown |

## Decision

Model A with UAT 1. Approved on 2026-12-08; no reason was given.

## Result

- Added the relation `:requiresApproval` ("requires approval"), without domain and range. Level 2, CONFIRMED.
- Added two rules each ("only" and "exactly one") to `:LAB_to_DEV` (Approval1), `:DEV_to_ACC` (Approval2) and `:ACC_to_PRD` (Approval3).
- Added [uat-statement-0028-promotion-requires-approval.yaml](../UAT/uat-statement-0028-promotion-requires-approval.yaml): `S1-lab-to-dev-requires-approval`, `S2-dev-to-acc-requires-approval`, `S3-acc-to-prd-requires-approval`.
- Diagram: three new arrows "requires approval only" from the promotions to their approvals, from level 2. The layout files were not changed.

## Q&A log

### 2026-12-08 · Q1
**Q:** [define-relation · only or also others] Every DEV_to_ACC promotion requires an Approval2. Can the same promotion also require another kind of approval, such as an Approval3 or an extra security approval? The answer applies to LAB_to_DEV with Approval1 and ACC_to_PRD with Approval3 in the same way.
**Options offered:** Only this kind / Others are possible
**A:** Only this kind

### 2026-12-08 · Q2
**Q:** [define-relation · how many] How many approvals of its kind does one promotion require? Example: one sales Dashboard goes from LAB to DEV. Is that one Approval1, or could it be two Approval1 reviews by different reviewers?
**Options offered:** Exactly one / At least one
**A:** Exactly one

### 2026-12-08 · Q3
**Q:** [define-relation · UATs] Which UATs should be added for "requires approval" (every LAB_to_DEV requires exactly one Approval1, DEV_to_ACC one Approval2, ACC_to_PRD one Approval3, and no other kind)? There is one model, which I apply after this answer and show you for approval. To change the model, the label or the level (now 2), or for no UATs, type it under Other.
**Options offered:** 1. The three connections / 2. Another kind / 3. Two approvals / 4. Shared approval
**A:** 1. The three connections

### 2026-12-08 · Q4
**Q:** [define-relation · approval] Statement 0028 added the relation "requires approval" (level 2), the rules that every LAB_to_DEV requires exactly one Approval1, every DEV_to_ACC exactly one Approval2 and every ACC_to_PRD exactly one Approval3, and no other kind, three arrows labelled "requires approval only", and 3 UAT items. All UATs pass offline. Do you approve? For any change, type it under Other.
**Options offered:** Approve / Withdraw
**A:** Approve
