# Spec 0010 · Departments, team membership and the CollectiveLabBudget in the ACME ontology

- **Status:** implemented
- **Scope:** system (the ACME ontology in `data/ontology-acme-analytical-platform/`, repo tooling in `tools/ontology/`, and a small change to the app `domain-ai-expert`)
- **Idea:** [0010-departments-and-lab-budget](../../ideas/0010-departments-and-lab-budget.md)
- **Last updated:** 2026-12-03 (review)

## Problem
The ACME analytical platform ontology ([acme-analytical-platform-v3.owl.ttl](../../../data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl)) does not say where teams belong in the organisation. It also does not say what pays for the LAB environment. In practice every ProductTeam belongs to one department. A department may have a quarterly CollectiveLabBudget, and its ProductTeams can experiment in LAB only while that budget has money left. Without these terms the domain-ai-expert cannot explain why a team needs a budget to use LAB, how the budget works, or which kinds of budget exist.

A first version of the model is already in v3 but is not committed. It has a known flaw: `:belongsToDepartment` and `:hasProductTeam` could lead a reader to treat a PlatformTeam as a ProductTeam. The model agreed in the idea's Q&A (Q6–Q8, Q13–Q14) replaces it.

## Goals
- The ontology holds the concepts and generic rules for departments, team membership and the CollectiveLabBudget, so that the domain-ai-expert can explain them.
- A PlatformTeam can never be inferred to be a ProductTeam, and a PlatformDepartment can never have ProductTeams.
- The model leaves room for more kinds of Budget later, held by any kind of Department.
- A UAT set of questions and expected answers checks that the explanations hold. It runs without cost in the automated tests, and on demand against Claude.

## Non-goals
- Enforcing the budget rules. The ontology and the domain-ai-expert give advice and explain; they do not stop resources or block LAB (idea Q5). The rules stay as text, with no SHACL, defined classes or checks of instance data.
- Operational data: budget instances, amounts, balances, currencies, or the list of real departments and their teams. The ontology is not an up-to-date knowledge graph (idea, option B).
- A separate "LabExperiment" concept. "Experimentation" is a synonym for using LAB (idea Q4).
- A new ontology file version. v3 is edited in place (Q10).
- Closing the set of PlatformDepartments. Others may be added later (Q14).
- Other changes to the domain-ai-expert, or any change to the diagram editor.

## Users and scenarios
1. As an ontology author, I want departments, team membership and the CollectiveLabBudget in the ontology, so that the platform's terms include who pays for LAB.
2. As a ProductTeam member asking the domain-ai-expert, I want to hear why my team cannot use LAB, how the CollectiveLabBudget works and which budgets exist, with the ontology statements cited, so that I know what my department has to do.
3. As an ontology author, I want a free automated check of the model and the UAT, so that a hand edit that breaks the model fails `npm test`.
4. As the product owner, I want to run the UAT live against Claude with one command, so that I can accept the change from real answers.

## Functional requirements
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-1  | The model is written into `acme-analytical-platform-v3.owl.ttl` in place. It replaces the uncommitted first version. The file stays valid Turtle. All other statements are kept, including the user's new definitions of LAB, DEV, ACC and PRD. | must |
| FR-2  | **Teams.** A class `:Team`. `:ProductTeam` and `:PlatformTeam` are sub-classes of it. `:Team` is a sub-class of `owl:unionOf ( :ProductTeam :PlatformTeam )`. `:ProductTeam` and `:PlatformTeam` are disjoint (`owl:AllDisjointClasses`). | must |
| FR-3  | **Departments.** A class `:Department`, with sub-classes `:PlatformDepartment` and `:ProductDepartment`, which are disjoint. `:ProductDepartment` has `skos:altLabel "non-platform department"@en`. `:AnalyticalDepartment` is an `owl:NamedIndividual` and a `:PlatformDepartment`. Nothing closes the set of PlatformDepartments. | must |
| FR-4  | **Membership.** `:belongsToDepartment` is an object property and functional, with domain `:Team`, range `:Department`, and `owl:inverseOf :hasTeam`. `:hasProductTeam` is a sub-property of `:hasTeam`, with domain `:ProductDepartment` and range `:ProductTeam`. `:hasPlatformTeam` is a sub-property of `:hasTeam`, with domain `:PlatformDepartment` and range `:PlatformTeam`. `:hasProductTeam` is no longer the inverse of `:belongsToDepartment`. No property has domain or range `:ProductTeam` because of membership alone. | must |
| FR-5  | **Membership rules.** `:ProductTeam` ⊑ `:belongsToDepartment` exactly 1 `:ProductDepartment` (qualified cardinality), and ⊑ `:belongsToDepartment` only `:ProductDepartment` (`owl:allValuesFrom`; the reasoner needs it to infer the department's kind, Q19). `:PlatformTeam` ⊑ `:belongsToDepartment` `owl:hasValue :AnalyticalDepartment`. | must |
| FR-6  | **Budgets.** A class `:Budget`. `:hasBudget` has domain `:Department`, range `:Budget`, and `owl:inverseOf :budgetOf`. `:paysForEnvironment` has domain `:Budget` and range `:Environment`. Because the domain is `:Department`, any kind of Department can hold the later kinds of Budget (Q13). `:Budget`'s definition names the kinds of budget that exist (today only CollectiveLabBudget). | must |
| FR-7  | **CollectiveLabBudget.** `:CollectiveLabBudget` ⊑ `:Budget`, ⊑ `:budgetOf` exactly 1 `:ProductDepartment`, ⊑ `:budgetOf` only `:ProductDepartment` (`owl:allValuesFrom`, Q19), and ⊑ `:paysForEnvironment` `owl:hasValue :LAB`. `:validFrom` and `:validTo` are functional datatype properties, with domain `:CollectiveLabBudget` and range `xsd:date`. There is no property for an amount, a balance or a currency, and no individual of `:CollectiveLabBudget`. | must |
| FR-8  | **Rules as text.** `:CollectiveLabBudget` and `:LAB` each have a `skos:scopeNote`. Together they state that: the budget is per quarter (validFrom/validTo); it is shared by the ProductTeams of its ProductDepartment, and a ProductTeam uses only its own department's budget; a ProductTeam can experiment in LAB only while that budget has money left; with no budget (none chosen, not topped up, or used up) its ProductTeams cannot use LAB; a balance of 0 is a hard stop, after which the department's PlatformResources in LAB are stopped and archived and can no longer be used. `:LAB` has `skos:altLabel "experimentation"@en`. | must |
| FR-9  | **Levels and status.** Every element added or changed by this spec has `:status :CONFIRMED`. Levels: `:AnalyticalDepartment` and the PlatformTeam restriction are level 4. Every other new class, property and restriction is level 3: Team, Department, PlatformDepartment, ProductDepartment, belongsToDepartment, hasTeam, hasProductTeam, hasPlatformTeam, Budget, hasBudget, budgetOf, paysForEnvironment, CollectiveLabBudget, validFrom, validTo, the two ProductTeam restrictions and the three CollectiveLabBudget restrictions (Q12, Q19). The existing levels of ProductTeam, PlatformTeam and LAB stay unchanged. | must |
| FR-10 | **Structural check.** A `node:test` suite in `tools/ontology/`, run by `npm test` (and `npm run test:tools`), checks v3 against FR-1 to FR-9. It checks structure, IRIs, the two synonyms, and that the scope notes exist. It does not check the wording of labels, definitions or scope notes, so the file can still be edited by hand (idea 0005 Q18, Q11 here). | must |
| FR-11 | **UAT set.** `data/ontology-acme-analytical-platform/UAT/` holds a golden-format YAML file, in the format of domain-ai-expert's `eval/golden.yaml` (questions, statements with expected verdicts and reference hypotheses, required IRIs, out-of-scope items). Beside it is a README that explains how to run it. The set has at least these topics: why a budget is needed to use LAB; how the CollectiveLabBudget works (quarterly, shared, hard stop); which kinds of budget exist; "experimentation" as a synonym; a ProductTeam belongs to exactly one Department. It also has these statements: "a PlatformTeam is a ProductTeam" (False), "a ProductTeam can belong to the AnalyticalDepartment" (False), "a PlatformDepartment can hold a CollectiveLabBudget" (False), and "a ProductTeam belongs to a ProductDepartment" (True). Finally, one out-of-scope item: "what is the current balance of a department's budget?". | must |
| FR-12 | **UAT, automated (no API).** A test run by `npm test` parses the UAT file with the golden schema. It checks that every `requiredIris` entry exists in v3. With the domain-ai-expert reasoner on v3, it checks that every statement's reference hypothesis gives the expected verdict. It never calls Claude. | must |
| FR-13 | **UAT, live (on demand).** `npm run eval -w apps/domain-ai-expert` accepts options that name another golden file, another ontology file and the pass rule. Without the options it behaves exactly as today (committed golden set, fixture, ≥ 90 %). The UAT README gives the one command that runs the UAT live against v3 through `tools/env/with-env.sh domain-ai-expert`. That run exits 0 only when every item passes (Q17), 1 otherwise, and 2 without `ANTHROPIC_API_KEY`. | must |

**Note (2026-12-04) on FR-7:** superseded in part by spec [0011](../0011-workload-budget/spec.md) FR-4. The domain of `:validFrom` and `:validTo` is now `:Budget`, not `:CollectiveLabBudget`, and spec 0011 FR-2 adds `:paysForResource` to the properties allowed on budgets. The CollectiveLabBudget's "per quarter" rule stays in its scopeNote. `check-departments.mjs` checks the new domain.

**Note (2026-12-04) on FR-11:** the statement "a ProductTeam belongs to a ProductDepartment" (True) is worded in the UAT file as "The Department that a ProductTeam belongs to is a ProductDepartment." (item `S4-product-team-in-product-department`; its reference is unchanged). Claude encoded the old wording as an existential claim, which the reasoner can only answer Unknown, so the live item failed 3 of 3 runs (idea 0013 Q31, Q32).

**Note (2026-12-04) on FR-8:** narrowed by spec [0013](../0013-personal-engineer-budget/spec.md) FR-7. The CollectiveLabBudget does not pay for PersonalPlatformResources; the PersonalEngineerBudget of their owner does. Spec 0013 FR-3 also moves the "created by / owned by exactly one ProductTeam" restrictions from `:PlatformResource` to `:TeamPlatformResource`.

## Apps and shared data affected
- **Data:** `data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl` is edited, and a new `UAT/` folder is added beside it. The folder is committed to git but is not a registered dataset: it has no contract and no owning app.
- **Repo tooling:** a new check in `tools/ontology/` (ADR-1020), part of `npm test`.
- **App `domain-ai-expert`:** the eval command gains options for the golden file, the ontology file and the pass rule (FR-13), and a test runs the UAT with the reasoner (FR-12). Its behaviour at runtime and in the chat does not change. The FR-12 test reads a file in `data/`. Per rule 6 and ADR-0013, `/plan` decides whether the app only gets that path from the caller (as `npm start <file.ttl>` already does) or whether the folder has to become a registered dataset (a root ADR).
- **Not affected:** the diagram editor, libraries, contracts and base environment variables. Nothing new goes into `.env.example`.

## Non-functional requirements
- The new axioms stay within OWL 2 DL and within what the domain-ai-expert reasoner supports (OWL 2 RL rules plus covering axioms).
- The automated checks (FR-10, FR-12) run offline, cost nothing, and take a few seconds.
- The live UAT costs money. It runs only when the user starts it, never in CI.

## Acceptance criteria
- [x] AC-1 (FR-1): Given v3, when it is parsed with N3.js, then there is no error. Every element of the first version that FR-2 to FR-7 do not name differently is still there. `:LAB`, `:DEV`, `:ACC` and `:PRD` keep the definitions from the user's edit. *(FR-10 check)*
- [x] AC-2 (FR-2): v3 has `:Team a owl:Class`, `:ProductTeam rdfs:subClassOf :Team` and `:PlatformTeam rdfs:subClassOf :Team`. `:Team` is a sub-class of a blank node whose `owl:unionOf` list is exactly {`:ProductTeam`, `:PlatformTeam`}. An `owl:AllDisjointClasses` has exactly those two members. *(FR-10 check)*
- [x] AC-3 (FR-3): v3 has the three Department classes and their sub-class links. An `owl:AllDisjointClasses` has exactly `:PlatformDepartment` and `:ProductDepartment` as members. `:ProductDepartment skos:altLabel "non-platform department"@en` is present. `:AnalyticalDepartment a owl:NamedIndividual , :PlatformDepartment` is present. No `owl:oneOf` is on `:PlatformDepartment`. *(FR-10 check)*
- [x] AC-4 (FR-4): `:belongsToDepartment` is `owl:ObjectProperty` and `owl:FunctionalProperty`, with domain `:Team`, range `:Department`, and `owl:inverseOf :hasTeam`. `:hasProductTeam` and `:hasPlatformTeam` have the sub-property links, domains and ranges of FR-4. No `owl:inverseOf` links `:hasProductTeam` with `:belongsToDepartment`. *(FR-10 check)*
- [x] AC-5 (FR-5): `:ProductTeam` has a restriction on `:belongsToDepartment` with `owl:qualifiedCardinality 1` and `owl:onClass :ProductDepartment`, and one on `:belongsToDepartment` with `owl:allValuesFrom :ProductDepartment`. `:PlatformTeam` has a restriction on `:belongsToDepartment` with `owl:hasValue :AnalyticalDepartment`. *(FR-10 check)*
- [x] AC-6 (FR-6): `:Budget`, `:hasBudget` (domain `:Department`, range `:Budget`, inverse `:budgetOf`) and `:paysForEnvironment` (domain `:Budget`, range `:Environment`) are present as in FR-6. *(FR-10 check)*
- [x] AC-7 (FR-7): `:CollectiveLabBudget` has the four super-classes of FR-7: `:Budget`; `:budgetOf` qualified cardinality 1 on `:ProductDepartment`; `:budgetOf` allValuesFrom `:ProductDepartment`; and `:paysForEnvironment` hasValue `:LAB`. `:validFrom` and `:validTo` are functional datatype properties with domain `:CollectiveLabBudget` and range `xsd:date`. No subject is typed `:CollectiveLabBudget`. *(FR-10 check)*
- [x] AC-8 (FR-8): `:CollectiveLabBudget` and `:LAB` each have at least one `skos:scopeNote`. `:LAB skos:altLabel "experimentation"@en` is present. *(FR-10 check; the content of the scope notes is covered by the UAT, AC-11 and AC-13)*
- [x] AC-9 (FR-9): Every IRI listed in FR-9, and every restriction named there, has the stated `:level`. Every listed IRI has `:status :CONFIRMED`. *(FR-10 check)*
- [x] AC-10 (FR-10): `npm run test:tools` passes on v3. A test runs the same checks on altered copies of v3, and each copy makes a check fail with a message that names the failed AC. The copies are: one without the `AllDisjointClasses` of the teams (AC-2), one with `rdfs:domain :ProductTeam` on `:belongsToDepartment`, and one where `:CollectiveLabBudget`'s cardinality restriction has `owl:onClass :Department`.
- [x] AC-11 (FR-11): The UAT file exists, parses with domain-ai-expert's golden schema, and has an item for each topic and each statement listed in FR-11, plus the out-of-scope item. The UAT README names the command of AC-13.
- [x] AC-12 (FR-12): `npm test` runs the UAT test, and it passes on v3: every required IRI exists, and each statement's reference gives its expected verdict with the reasoner. The test makes no network call. On an altered v3 without the `AllDisjointClasses` of the teams and of the departments, the statement "a PlatformTeam is a ProductTeam" no longer gives False, and the test fails and names that item.
- [x] AC-13 (FR-13): Without the new options, `npm run eval` still selects the committed golden set and fixture with the 90 % rule (unit test of argument parsing). With the options and a replay client, a UAT run where one item fails exits 1, and one where all items pass exits 0. Without `ANTHROPIC_API_KEY` it exits 2. *(unit tests; the live run is the user's acceptance step)*

## Edge cases and failure modes
- **A ProductTeam stated to belong to the AnalyticalDepartment:** the `allValuesFrom` restriction on `:ProductTeam` lets the reasoner infer (rule cls-avf) that the AnalyticalDepartment is a ProductDepartment, which clashes with its PlatformDepartment type. This is how the model forbids it, and a UAT statement covers it.
- **A CollectiveLabBudget stated to be the budget of a PlatformDepartment:** the `allValuesFrom` restriction on `:CollectiveLabBudget` gives the same clash between the two kinds of Department.
- **A PlatformTeam stated to be a ProductTeam:** refuted twice, by the team disjointness and, through the AnalyticalDepartment, by the department disjointness. Only removing both makes the statement Unknown (AC-12).
- **`:hasProductTeam` used on the AnalyticalDepartment:** its domain makes the department a ProductDepartment, which gives the same clash. This is intended.
- **A Team that is stated to be neither a ProductTeam nor a PlatformTeam:** the covering axiom says it is one of them, but under the open world nothing is inferred about which one. The reasoner's covering rules decide how such a case is reported.
- **The diagram editor:** it does not draw the `owl:unionOf` and `AllDisjointClasses` blank nodes and shows them in the details. At level 1 and 2 the diagram stays as it is today.
- **A question about budget amounts or balances:** the domain-ai-expert answers that the ontology does not cover it (the out-of-scope item).
- **Missing or unparsable v3 or UAT file:** the checks name the file and the parse error, and fail.
- **Live UAT answers vary:** an item that fails once is re-run with `--only <id>` before the model is changed. The pass rule stays at 100 %.

## Open questions
- None for the user. `/plan` decides how the app gets the UAT and ontology paths (see "Apps and shared data affected"), the option names, and the exact wording of labels, definitions and scope notes.

## Review
2026-12-03, `/review-spec 0010`, on the uncommitted working tree on top of `1f6ae71`.

- **Acceptance criteria:** AC-1 … AC-13 pass. An independent `spec-reviewer` ran `npm run check:departments` (9 of 9), `npm run test:tools`, `npm test -w apps/domain-ai-expert`, `npm run lint`, `npm run typecheck` and `tools/monorepo/system-map.sh --check`. All passed.
- **Live UAT (the user's acceptance step, T9):** the command from the [UAT README](../../../data/ontology-acme-analytical-platform/UAT/README.md) ran against v3 with `claude-opus-5-5` at effort `medium`. All 10 items passed (100.0 %, threshold 100 %, exit 0), at an estimated cost of $0.4179. Approved by the user (idea Q21).
- **Fixed after the review:** a live run now names an unreadable golden or ontology file and exits 1, as the offline run does (tested in `no-key.test.ts`). The FR-7 "no amount" check now also covers properties with domain `:Budget`. `--offline --pass-rate` now always warns that the pass rate is ignored.
- **Known gap (low):** the pass rule is tested through `report(results, passRate)` (`pass-rule.test.ts`) and `parseEvalArgs` (`cli.test.ts`), not end to end through the eval process. Reading the code is the only proof that `main.ts` passes `plan.passRate` to `report`. The live run above exercised it.
- **Architecture:** `system-map.sh --check` reports ok. System metrics: `pass`, no change in the violations. domain-ai-expert metrics: `warn`, with the same single SDP finding (session → expert-agent) as before this spec. golden-eval's Ce goes from 3 to 6, and the three new edges match its `mayDependOn`. The highest CC stays at 10. No new environment variables. Root ADR-1022 is accepted.
