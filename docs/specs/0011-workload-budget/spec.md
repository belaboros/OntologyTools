# Spec 0011 · WorkloadBudget: per-period budget to run PlatformResources in DEV, ACC and PRD (and optionally LAB)

- **Status:** approved
- **Scope:** system (the ACME ontology in `data/ontology-acme-analytical-platform/`, its UAT folder, and repo tooling in `tools/ontology/`; no app code changes)
- **Idea:** [0011-workload-budget](../../ideas/0011-workload-budget.md)
- **Last updated:** 2026-12-04

## Problem
The ACME analytical platform ontology ([acme-analytical-platform-v3.owl.ttl](../../../data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl)) knows one kind of budget, the CollectiveLabBudget, which pays for experiments in LAB (spec 0010). It does not say what pays for running a PlatformResource in DEV, ACC and PRD. In practice every PlatformResource there needs a WorkloadBudget: the ProductDepartment allocates one for each period (typically a quarter), Approval1 validates the requested WorkloadBudget before the resource leaves LAB, and when the budget runs out the resource is stopped. A resource can also use its WorkloadBudget in LAB, for example when it needs more than the CollectiveLabBudget allows. Without these terms the domain-ai-expert cannot explain why a resource needs a WorkloadBudget, who holds and renews it, or what happens when it runs out.

## Goals
- The ontology holds the concept of a WorkloadBudget and its generic rules, so that the domain-ai-expert can explain them.
- The ontology states, as axioms, that every promotion step promotes only PlatformResources that have a WorkloadBudget, and that Approval1 approves a WorkloadBudget.
- The relation between the WorkloadBudget and the CollectiveLabBudget in LAB is unambiguous.
- A UAT set checks the explanations, free in the automated tests and on demand against Claude, as for spec 0010.

## Non-goals
- Enforcing the rules. Stopping a resource, FinOps warnings and labels are policy and automation outside the ontology (idea Q7, Q12).
- Operational data: budget instances, amounts, balances, currencies, real periods. The ontology is not a knowledge graph (as in spec 0010).
- A check of instance data. The rules OWL 2 DL cannot state (same department, at most one budget per resource per period, `validFrom` ≤ `validTo`) stay as `skos:scopeNote` text (Q16).
- A budget adjustment process, or classes for allocations and adjustments (Q11, Q20).
- A `:runsIn` property or any model of where a resource runs at a given time (Q3).
- The technical edge cases of Q12: asking for manual approval to fall back to the CollectiveLabBudget, or removing the PlatformResource label to keep running in LAB.
- A new ontology file version. v3 is edited in place (Q14).
- Changes to any app.

## Users and scenarios
1. As an ontology author, I want the WorkloadBudget in the ontology, so that the platform's terms say what pays for DEV, ACC and PRD.
2. As a ProductTeam member asking the domain-ai-expert, I want to hear why my resource needs a WorkloadBudget before it can move to DEV, who allocates and renews it, how it relates to the CollectiveLabBudget in LAB and what happens when it runs out, with the ontology statements cited.
3. As an ontology author, I want a free automated check of the model and the UAT, so that a hand edit that breaks the model fails `npm test`.
4. As the product owner, I want to run the UAT live against Claude with one command, so that I can accept the change from real answers.

## Functional requirements
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-1  | The model is written into `acme-analytical-platform-v3.owl.ttl` in place. The file stays valid Turtle. All other statements are kept, including the user's new labels and definitions of `:Approval1`, `:Approval2` and `:Approval3` (uncommitted on 2026-12-04). | must |
| FR-2  | **WorkloadBudget.** A class `:WorkloadBudget` ⊑ `:Budget`; ⊑ `:budgetOf` exactly 1 `:ProductDepartment` (qualified cardinality); ⊑ `:budgetOf` only `:ProductDepartment` (`owl:allValuesFrom`); ⊑ `:paysForResource` some `:PlatformResource`; and ⊑ `:paysForEnvironment` `owl:hasValue` each of `:LAB`, `:DEV`, `:ACC` and `:PRD` (four restrictions; one budget covers every environment, Q4). There is no individual of `:WorkloadBudget` and no property for an amount, a balance or a currency. | must |
| FR-3  | **Paying for resources.** An object property `:paysForResource` with domain `:WorkloadBudget`, range `:PlatformResource` and `owl:inverseOf :hasWorkloadBudget`. It is not functional and has no upper cardinality: one WorkloadBudget may pay for several PlatformResources (Q10), and a PlatformResource has one WorkloadBudget per period, so several over time. | must |
| FR-4  | **Validity.** `:validFrom` and `:validTo` keep their IRIs, stay functional datatype properties with range `xsd:date`, and their domain widens from `:CollectiveLabBudget` to `:Budget` (Q5). The CollectiveLabBudget's "per quarter" rule stays in its scopeNote. | must |
| FR-5  | **Funded resources.** A class `:FundedPlatformResource` ⊑ `:PlatformResource` and ≡ (`:hasWorkloadBudget` some `:WorkloadBudget`): a PlatformResource that has a WorkloadBudget. This is the same class as `:PlatformResource` ⊓ (`:hasWorkloadBudget` some `:WorkloadBudget`), because `:hasWorkloadBudget` links only PlatformResources (FR-3), and unlike the intersection the domain-ai-expert reasoner can use it (idea Q22). `:LAB_to_DEV`, `:DEV_to_ACC` and `:ACC_to_PRD` are each ⊑ `:promotes` only `:FundedPlatformResource` (Q3, Q18). | must |
| FR-6  | **Approval.** An object property `:approvesWorkloadBudget` with domain `:ReviewAndApproval` and range `:WorkloadBudget`. `:Approval1` ⊑ `:approvesWorkloadBudget` some `:WorkloadBudget`. `:Approval2` and `:Approval3` get no such restriction. | must |
| FR-7  | **Rules as text.** `:WorkloadBudget` has a `skos:scopeNote` that states: the ProductDepartment allocates a new WorkloadBudget for each period, typically a quarter, and may choose a shorter or longer period (Q5); the next period's budget is the department's call, with no new Approval1 unless there are major changes (Q19); when costs change, the owning ProductTeam requests an adjustment (Q20); the PlatformResources it pays for are owned by ProductTeams of the same ProductDepartment (Q8); a PlatformResource has at most one WorkloadBudget per period (Q15); a PlatformResource can run in DEV, ACC or PRD only while it has a WorkloadBudget for the current period; in LAB a PlatformResource that has a WorkloadBudget is paid only from it, not from the CollectiveLabBudget (Q6, Q12); a balance of 0 is a hard stop, enforced by policy and automation in every environment, after FinOps monitoring has warned several times (Q7, Q12). | must |
| FR-8  | **LAB and the CollectiveLabBudget.** The scopeNotes of `:LAB` and `:CollectiveLabBudget` say that the CollectiveLabBudget pays for, and its hard stop applies to, the PlatformResources in LAB that are not paid by a WorkloadBudget. `:Budget`'s definition names both kinds: CollectiveLabBudget and WorkloadBudget. | must |
| FR-9  | **Levels and status.** Every element added or changed by this spec has `:status :CONFIRMED` (Q17). Level 3: WorkloadBudget, paysForResource, hasWorkloadBudget, FundedPlatformResource, approvesWorkloadBudget, every restriction of FR-2, FR-5 and FR-6. The existing levels of Budget, validFrom, validTo, PlatformResource, the promotion steps, LAB and the approvals stay unchanged. | must |
| FR-10 | **Structural check.** A `node:test` suite in `tools/ontology/`, run by `npm test` (and `npm run test:tools`), and a command `npm run check:workload-budget [-- --v3 <file>]`, check v3 against FR-1 to FR-9. They check structure, IRIs, levels, status, and that the scopeNotes exist, not their wording. The spec 0010 check (`check:departments`) is changed where FR-4 widens the domain of `:validFrom` / `:validTo` and where FR-2 adds properties on budgets, and still passes. | must |
| FR-11 | **UAT set.** `data/ontology-acme-analytical-platform/UAT/uat-0011-workload-budget.yaml`, in the golden format, with the `# ontology:` first line, listed in the UAT README. Topics: why a PlatformResource needs a WorkloadBudget to move to DEV; who allocates and renews it, and for how long; how it relates to the CollectiveLabBudget in LAB; what happens when it runs out; what Approval1 checks about it. Statements: "a WorkloadBudget is a Budget" (True); "a WorkloadBudget pays for DEV" (True); "a WorkloadBudget pays for LAB" (True); "a PlatformDepartment can hold a WorkloadBudget" (False); "a PlatformResource promoted from LAB to DEV has a WorkloadBudget" (True). One out-of-scope item: "how much is left on a resource's WorkloadBudget?". | must |
| FR-12 | **UAT, automated and live.** As in spec 0010: a test run by `npm test` parses the UAT file, checks every required IRI exists in v3, and checks each statement's reference hypothesis gives its expected verdict with the domain-ai-expert reasoner, with no network call. The live run uses the existing eval command and `20_run_all_UAT.sh` with a 100 % pass rule. The UAT set of spec 0010 still passes, offline and live. | must |

**Note (2026-12-04) on FR-5 and FR-8:** extended by spec [0013](../0013-personal-engineer-budget/spec.md). `:FundedPlatformResource` is now also a sub-class of `:TeamPlatformResource`, so only team resources are promoted (FR-3); the CollectiveLabBudget does not pay for PersonalPlatformResources (FR-7); `:Budget`'s definition names three kinds.

**Note (2026-12-04) on FR-11:** the UAT item `S4-platform-department-workload-budget` no longer requires `:hasBudget`. Claude refutes the statement correctly through `:budgetOf`, the inverse of `:hasBudget`, as often as through `:hasBudget`, and the live item failed on the missing citation, not the verdict (idea 0013 Q31, Q32).

## Apps and shared data affected
- **Data:** `data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl` is edited; a UAT file and a README row are added in `UAT/` (committed, not a registered dataset; ADR-1022).
- **Repo tooling:** a new check in `tools/ontology/` and a `check:workload-budget` script in the root `package.json`; the spec 0010 check is adapted (FR-10).
- **Spec 0010:** FR-4 here changes what 0010's FR-7 says about the domain of `:validFrom` / `:validTo`. `/plan` records that 0010's FR-7 is superseded on that point.
- **Not affected:** the apps (domain-ai-expert is only used through its existing eval command), libraries, contracts and base environment variables.

## Non-functional requirements
- The new axioms stay within OWL 2 DL. The domain-ai-expert reasoner (OWL 2 RL rules) infers `:FundedPlatformResource` from a stated `:hasWorkloadBudget` to a `:WorkloadBudget` (rules cls-svf1 and scm-eqc1; it has no intersection rules, idea Q22), and a `:WorkloadBudget` from a stated `:paysForResource` (domain). It cannot infer a budget from a promotion; that direction is open-world and the UAT answers must not claim it.
- The automated checks run offline, cost nothing and take a few seconds. The live UAT costs money and runs only when the user starts it.

## Acceptance criteria
- [ ] AC-1 (FR-1): Given v3, when it is parsed with N3.js, then there is no error; every named subject of v3 at commit `5ac9568` is still a subject; and `:Approval1`, `:Approval2`, `:Approval3`, `:LAB`, `:DEV`, `:ACC` and `:PRD` each have exactly one `rdfs:label` and one `skos:definition`, and no definition is the old placeholder (the text of `:Approval1`–`:Approval3` at commit `5ac9568`; "The <X> environment of the AcmeAnalyticalPlatform." for the environments). The wording is not pinned, so it can be edited by hand (idea Q23). *(FR-10 check)*
- [ ] AC-2 (FR-2): `:WorkloadBudget` is an `owl:Class` with the seven super-classes of FR-2 (Budget; cardinality 1 on ProductDepartment; allValuesFrom ProductDepartment; someValuesFrom PlatformResource on paysForResource; hasValue LAB, DEV, ACC, PRD on paysForEnvironment). No subject is typed `:WorkloadBudget`. No property with domain `:Budget`, `:CollectiveLabBudget` or `:WorkloadBudget` exists besides paysForEnvironment, paysForResource, validFrom and validTo. *(FR-10 check)*
- [ ] AC-3 (FR-3): `:paysForResource` is an `owl:ObjectProperty`, not functional, with domain `:WorkloadBudget`, range `:PlatformResource` and `owl:inverseOf :hasWorkloadBudget`. No cardinality restriction with an upper bound is on either property. *(FR-10 check)*
- [ ] AC-4 (FR-4): `:validFrom` and `:validTo` are functional datatype properties with exactly one domain, `:Budget`, and range `xsd:date`. *(FR-10 check)*
- [ ] AC-5 (FR-5): `:FundedPlatformResource` is an `owl:Class`, `rdfs:subClassOf :PlatformResource`, and has exactly one `owl:equivalentClass`: a restriction on `:hasWorkloadBudget` with `owl:someValuesFrom :WorkloadBudget`. Each of the three promotion steps has a restriction on `:promotes` with `owl:allValuesFrom :FundedPlatformResource`. *(FR-10 check)* With the reasoner, a test individual stated as a PlatformResource with a WorkloadBudget is inferred to be a FundedPlatformResource. *(UAT statement or unit test)*
- [ ] AC-6 (FR-6): `:approvesWorkloadBudget` has domain `:ReviewAndApproval` and range `:WorkloadBudget`. `:Approval1` has a restriction on it with `owl:someValuesFrom :WorkloadBudget`; `:Approval2` and `:Approval3` have none. *(FR-10 check)*
- [ ] AC-7 (FR-7, FR-8): `:WorkloadBudget`, `:LAB` and `:CollectiveLabBudget` each have at least one `skos:scopeNote`. `:Budget`'s `skos:definition` mentions both "CollectiveLabBudget" and "WorkloadBudget". *(FR-10 check; the content is covered by the UAT, AC-10)*
- [ ] AC-8 (FR-9): Every IRI and restriction listed in FR-9 has `:level 3` and `:status :CONFIRMED`. *(FR-10 check)*
- [ ] AC-9 (FR-10): `npm run test:tools` and `npm run check:workload-budget` pass on v3, and `npm run check:departments` still passes. A test runs the new checks on altered copies of v3, and each makes a check fail with a message that names the failed AC: one without the `hasValue :DEV` restriction on `:WorkloadBudget` (AC-2), one with `:paysForResource` made functional (AC-3), and one without the restriction on `:ACC_to_PRD` (AC-5).
- [ ] AC-10 (FR-11): The UAT file exists, parses with the golden schema, has an item for each topic and statement of FR-11 plus the out-of-scope item, and is listed in the UAT README.
- [ ] AC-11 (FR-12): `npm test` runs the UAT test for 0011 and it passes on v3 with no network call; the 0010 UAT test still passes. On an altered v3 where `:WorkloadBudget` has no `allValuesFrom :ProductDepartment` restriction, "a PlatformDepartment can hold a WorkloadBudget" no longer gives False, and the test fails and names that item. *(The live run of both UAT sets is the user's acceptance step.)*

## Edge cases and failure modes
- **A WorkloadBudget stated to be held by a PlatformDepartment:** the `allValuesFrom` restriction makes the department a ProductDepartment, which clashes with PlatformDepartment (disjoint). A UAT statement covers it.
- **A resource promoted with no WorkloadBudget stated:** under the open world this is not an error; the reasoner infers, through the `allValuesFrom` on the step, that the resource is a FundedPlatformResource, but it does not invent the budget. The ontology states the rule; runtime enforcement is outside it.
- **A WorkloadBudget held by a different department than the owning team's, or two budgets for one resource in one period, or `validFrom` after `validTo`:** OWL cannot flag them and nothing checks them (Q16); the scopeNote states the rule.
- **A resource in LAB with a WorkloadBudget when the CollectiveLabBudget is at 0:** it keeps running, because it is paid only from its WorkloadBudget (FR-8). When the WorkloadBudget hits 0, it stops.
- **Diagram editor:** the new restriction blank nodes are drawn or listed as the editor does for the existing restrictions; no editor change.
- **A question about amounts, balances or adjustments:** the domain-ai-expert answers that the ontology does not cover it.
- **Live UAT answers vary:** an item that fails once is re-run with `--only <id>` before the model is changed. The pass rule stays at 100 %.

## Open questions
- None for the user. `/plan` decides the exact wording of labels, definitions and scopeNotes, the item ids of the UAT set, and how 0010's FR-7 is marked as superseded on the domain of `:validFrom` / `:validTo`.
