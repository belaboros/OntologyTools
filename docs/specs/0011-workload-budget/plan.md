# Plan 0011 · WorkloadBudget: per-period budget to run PlatformResources in DEV, ACC and PRD (and optionally LAB)

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-04

## Approach
There are four deliverables. None touches an app.

1. **The model.** `acme-analytical-platform-v3.owl.ttl` is edited in place. A new section `Workload budgets` goes at the end of the file, after `:validTo`. It holds every new element, plus the new restrictions on `:LAB_to_DEV`, `:DEV_to_ACC`, `:ACC_to_PRD` and `:Approval1` as separate `rdfs:subClassOf` statements, so the blocks of the steps and approvals, and the user's uncommitted labels and definitions, are not touched. Five existing statements change, in place: the definition of `:Budget`, the scopeNotes of `:LAB` and `:CollectiveLabBudget`, and the domain and definition of `:validFrom` and `:validTo`. The Turtle is below.
2. **The structural check (FR-10).** `tools/ontology/check-workload-budget.mjs` checks AC-1 … AC-8 against v3. It prints `PASS AC-n` or `FAIL AC-n: …` and exits 0 only when every check passes (the ADR-1020 pattern, as `check-departments.mjs`). The generic helpers of `check-departments.mjs` (prefixes, term helpers, triple and restriction matchers, the PASS/FAIL runner) move into a new shared module `tools/ontology/acme-check.mjs`, so the two checks do not duplicate about 150 lines. `check-departments.mjs` then gets the FR-4 change: `:validFrom` and `:validTo` have the domain `:Budget`, and its "no amount" check accepts `:paysForResource`, as FR-10 asks.
3. **The UAT (FR-11, FR-12).** `UAT/uat-0011-workload-budget.yaml` (golden format, `# ontology:` first line), a row and its commands in `UAT/README.md`, and `tools/ontology/uat-0011.test.mjs`. As for 0010, the test starts the domain-ai-expert eval command with `--offline` (root ADR-1022). The helpers both UAT tests need (run offline, split a UAT file into items) move into `tools/ontology/uat-offline.mjs`. `20_run_all_UAT.sh` picks up the new file by itself.
4. **Docs.** `tools/ontology/README.md`, the root `CLAUDE.md` Conventions, the root `package.json` script `check:workload-budget`, and a dated note on FR-7 of spec 0010 that FR-4 here supersedes its domain of `:validFrom` / `:validTo`.

**Reasoner findings during planning (idea Q22).** The spec first defined `:FundedPlatformResource` ≡ `:PlatformResource` ⊓ (`:hasWorkloadBudget` some `:WorkloadBudget`). The domain-ai-expert reasoner has no intersection rules (cls-int1, cls-int2), so a scratch run of the app's `--offline` check on a draft of the model gave Unknown for every inference through that class. The spec now uses the restriction form: ⊑ `:PlatformResource` and ≡ (`:hasWorkloadBudget` some `:WorkloadBudget`). This is the same class, because `:hasWorkloadBudget` links only PlatformResources (the inverse of `:paysForResource`, whose range is `:PlatformResource`). The scratch run on the draft (`given` → `claim`):

| Reference | intersection (first spec) | restriction form (this plan) | restriction form, no `allValuesFrom :ProductDepartment` on WorkloadBudget |
|---|---|---|---|
| `_:b a :WorkloadBudget` → `_:b a :Budget` | True | True | True |
| `_:b a :WorkloadBudget` → `_:b :paysForEnvironment :DEV` (and `:LAB`) | True | True | True |
| `_:d a :PlatformDepartment`, `_:b a :WorkloadBudget` → `_:d :hasBudget _:b` | False | False | **Unknown** |
| `_:s a :LAB_to_DEV`, `_:s :promotes _:r` → `_:r a :FundedPlatformResource` | True | True | True |
| `_:r a :PlatformResource`, `_:r :hasWorkloadBudget _:b`, `_:b a :WorkloadBudget` → `_:r a :FundedPlatformResource` | **Unknown** | True | True |
| `_:b :paysForResource _:r` → `_:r a :FundedPlatformResource`, `_:b a :WorkloadBudget` | **Unknown** | True | True |
| `_:r a :FundedPlatformResource` → `_:r a :PlatformResource` | **Unknown** | True | True |
| `_:s a :LAB_to_DEV`, `_:s :promotes _:r` → `_:r :hasWorkloadBudget _:b`, `_:b a :WorkloadBudget` | Unknown | Unknown | Unknown |

The last row is the open world the spec's NFR describes: a promotion implies that the resource is funded, but the reasoner does not invent the budget. So the reference of the UAT statement "a PlatformResource promoted from LAB to DEV has a WorkloadBudget" claims `a :FundedPlatformResource`. The UAT set of spec 0010 still passes offline on the draft (10/10).

### The new Turtle (labels, definitions and scopeNotes are worded here, as the spec leaves it to `/plan`)
**Changed in place** (every other triple of these subjects stays):

```turtle
# :Budget: new definition
skos:definition "Money a Department provides to pay for its teams' use of the AcmeAnalyticalPlatform. The kinds of Budget are its sub-classes. There are two: CollectiveLabBudget, which a ProductDepartment shares among its ProductTeams to pay for experimentation in LAB, and WorkloadBudget, which pays for running PlatformResources in DEV, ACC and PRD, and in LAB too. More kinds may follow, and any kind of Department may hold them."@en ;

# :CollectiveLabBudget: new scopeNote (definition, restrictions and labels unchanged)
skos:scopeNote "A ProductDepartment may hold one CollectiveLabBudget per quarter. It is valid from the first to the last day of its quarter (validFrom, validTo). The ProductDepartment tops it up, and all of its ProductTeams spend from it when they experiment in LAB. A ProductTeam uses only the CollectiveLabBudget of its own ProductDepartment. It pays for the PlatformResources in LAB that are not paid by a WorkloadBudget: a PlatformResource that has a WorkloadBudget is paid only from that, in LAB too. A ProductTeam can experiment in LAB with PlatformResources that are not paid by a WorkloadBudget only while the CollectiveLabBudget has money left. If the ProductDepartment has no CollectiveLabBudget for the quarter (it chose not to have one, did not top it up, or used it up), its ProductTeams cannot use LAB with such PlatformResources. A balance of 0 is a hard stop: the ProductDepartment's PlatformResources in LAB that are not paid by a WorkloadBudget are stopped and archived, and the department can no longer use them."@en ;

# :LAB: new scopeNote (definition, altLabel "experimentation", level and status unchanged)
skos:scopeNote "Using the LAB environment to create or use PlatformResources is called experimentation. A ProductTeam can experiment in LAB only while the CollectiveLabBudget of its ProductDepartment for the current quarter has money left. Without one (the department chose not to have one, did not top it up, or used it up) its ProductTeams cannot use LAB. No balance left is a hard stop: the department's PlatformResources in LAB are stopped and archived. These rules apply to the PlatformResources in LAB that are not paid by a WorkloadBudget. A PlatformResource that has a WorkloadBudget, for example because it needs more than the CollectiveLabBudget allows, is paid only from its WorkloadBudget in LAB: it keeps running when the CollectiveLabBudget is at 0, and it stops when its WorkloadBudget runs out."@en ;

# :validFrom and :validTo: domain :Budget (was :CollectiveLabBudget), new definitions
skos:definition "The first day a Budget can be spent. A CollectiveLabBudget starts on the first day of its quarter; a WorkloadBudget on the first day of the period its ProductDepartment chose."@en ;
rdfs:domain :Budget ;
skos:definition "The last day a Budget can be spent. A CollectiveLabBudget ends on the last day of its quarter; a WorkloadBudget on the last day of the period its ProductDepartment chose."@en ;
rdfs:domain :Budget ;
```

**Appended at the end of the file.** Each restriction is written on one line. This keeps the multi-line text of the CollectiveLabBudget restrictions unique, which `check-departments.test.mjs` relies on when it builds its altered copies.

```turtle
#############################################################
#############          Workload budgets         #############
#############################################################
# Spec 0011. Concepts and generic rules only: no budget instances, amounts, balances or periods.
# Enforcement (stopping resources, FinOps warnings) is policy and automation outside the ontology.

:WorkloadBudget a owl:Class ;
    rdfs:subClassOf :Budget ,
        [ a owl:Restriction ; owl:onProperty :budgetOf ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductDepartment ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :budgetOf ; owl:allValuesFrom :ProductDepartment ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :paysForResource ; owl:someValuesFrom :PlatformResource ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :paysForEnvironment ; owl:hasValue :LAB ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :paysForEnvironment ; owl:hasValue :DEV ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :paysForEnvironment ; owl:hasValue :ACC ; :level 3 ; :status :CONFIRMED ] ,
        [ a owl:Restriction ; owl:onProperty :paysForEnvironment ; owl:hasValue :PRD ; :level 3 ; :status :CONFIRMED ] ;
    rdfs:label "WorkloadBudget"@en ;
    skos:altLabel "workload budget"@en ;
    skos:definition "A Budget of one ProductDepartment that pays, for one period, for running one or more PlatformResources of its ProductTeams in every environment: DEV, ACC, PRD and LAB. A PlatformResource needs one to be promoted out of LAB and to keep running in DEV, ACC and PRD."@en ;
    skos:scopeNote "The ProductDepartment allocates a new WorkloadBudget for each period, typically a quarter; it may choose a shorter or longer period (validFrom, validTo). Approval1 validates the WorkloadBudget a PlatformResource requests before it leaves LAB. The budgets of later periods are the ProductDepartment's call and need no new Approval1, unless there are major changes. When the costs of running a PlatformResource change, its owning ProductTeam requests an adjustment of the budget. The PlatformResources a WorkloadBudget pays for are owned by ProductTeams of the same ProductDepartment. A PlatformResource has at most one WorkloadBudget per period. A PlatformResource can run in DEV, ACC or PRD only while it has a WorkloadBudget for the current period. In LAB, a PlatformResource that has a WorkloadBudget is paid only from it, not from the CollectiveLabBudget. A balance of 0 is a hard stop in every environment: policy and automation stop the PlatformResources it pays for, after FinOps monitoring has warned several times."@en ;
    :level 3 ; :status :CONFIRMED .

:paysForResource a owl:ObjectProperty ;
    rdfs:label "pays for resource"@en ;
    skos:definition "A PlatformResource whose running the WorkloadBudget pays for. One WorkloadBudget may pay for several PlatformResources."@en ;
    rdfs:domain :WorkloadBudget ; rdfs:range :PlatformResource ;
    owl:inverseOf :hasWorkloadBudget ;
    :level 3 ; :status :CONFIRMED .

:hasWorkloadBudget a owl:ObjectProperty ;
    rdfs:label "has workload budget"@en ;
    skos:definition "A WorkloadBudget that pays for running the PlatformResource. A PlatformResource has at most one WorkloadBudget per period, so it can have several over its life."@en ;
    :level 3 ; :status :CONFIRMED .

# Funded resources: only they are promoted (spec 0011 FR-5, idea Q22: restriction form, not an intersection).
:FundedPlatformResource a owl:Class ;
    rdfs:subClassOf :PlatformResource ;
    owl:equivalentClass [ a owl:Restriction ; owl:onProperty :hasWorkloadBudget ; owl:someValuesFrom :WorkloadBudget ; :level 3 ; :status :CONFIRMED ] ;
    rdfs:label "FundedPlatformResource"@en ;
    skos:definition "A PlatformResource that has a WorkloadBudget. Only FundedPlatformResources are promoted from LAB to DEV, from DEV to ACC and from ACC to PRD."@en ;
    :level 3 ; :status :CONFIRMED .

:LAB_to_DEV rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :promotes ; owl:allValuesFrom :FundedPlatformResource ; :level 3 ; :status :CONFIRMED ] .
:DEV_to_ACC rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :promotes ; owl:allValuesFrom :FundedPlatformResource ; :level 3 ; :status :CONFIRMED ] .
:ACC_to_PRD rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :promotes ; owl:allValuesFrom :FundedPlatformResource ; :level 3 ; :status :CONFIRMED ] .

# Approval1 validates the requested WorkloadBudget (the user's Approval1 definition).
:approvesWorkloadBudget a owl:ObjectProperty ;
    rdfs:label "approves workload budget"@en ;
    skos:definition "The WorkloadBudget that a review and approval validates. Approval1 approves the WorkloadBudget a PlatformResource requests before it moves from LAB to DEV."@en ;
    rdfs:domain :ReviewAndApproval ; rdfs:range :WorkloadBudget ;
    :level 3 ; :status :CONFIRMED .

:Approval1 rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :approvesWorkloadBudget ; owl:someValuesFrom :WorkloadBudget ; :level 3 ; :status :CONFIRMED ] .
```

`:hasWorkloadBudget` gets no domain or range of its own; they follow from the inverse, as for `:hasTeam` (spec 0010). The typos in the user's Approval1 definition stay; FR-1 keeps it as written.

## Alternatives considered
- **How `:FundedPlatformResource` is defined** (idea Q22): the intersection of the first spec, which the reasoner cannot use; or adding cls-int1/cls-int2 to the domain-ai-expert reasoner, which would lift the spec's "no app changes" non-goal. → The restriction form: the same class, no app change, and every inference works (table above).
- **How AC-1 proves the user's edits are kept** (idea Q23): pinning today's 14 label and definition texts in a fixture would fail on any later hand edit, such as fixing the typos in Approval1. → A baseline of the named subjects of v3 at commit `5ac9568` (`tools/ontology/fixtures/acme-v3-subjects-5ac9568.json`), and for the seven IRIs "exactly one label and one definition, and the definition is not the old placeholder". The old placeholders are constants in the check: the text of Approval1–3 at `5ac9568` and "The <X> environment of the AcmeAnalyticalPlatform.". This is the same approach as specs 0005 and 0010.
- **Where the new restrictions on the steps and Approval1 go**: inside their class blocks, or as separate statements in the new section. → Separate statements. The user's uncommitted Approval blocks stay untouched, the diff stays in one place, and the restrictions of spec 0011 are easy to find.
- **One check script per spec, or one script that grows**: extending `check-departments.mjs` would mix two specs' ACs in one output. → A new script, `check-workload-budget.mjs`, with the generic helpers moved into `acme-check.mjs`. Without that move, the new script would copy about 150 lines from `check-departments.mjs`.
- **How AC-5's reasoner part is tested**: an extra live UAT statement (it costs money, and Claude's encoding of it varies), or an offline test. → `uat-0011.test.mjs` writes a temporary golden file with the inference references of the table above and runs it with `--offline` on v3. It is free and deterministic.
- **The reference of statement S5** ("a PlatformResource promoted from LAB to DEV has a WorkloadBudget"): claim `_:r :hasWorkloadBudget _:b` (Unknown, open world) or `_:r a :FundedPlatformResource` (True). → The class claim, as the spec's NFR requires.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl` | changed | The model of FR-1 … FR-9 (Turtle above) |
| `data/ontology-acme-analytical-platform/UAT/uat-0011-workload-budget.yaml` | new | UAT items of FR-11 in the golden format |
| `data/ontology-acme-analytical-platform/UAT/README.md` | changed | A row for the 0011 set, and its offline and live commands |
| `tools/ontology/acme-check.mjs` | new | Building blocks shared by the ACME ontology checks: prefixes and term helpers, triple and restriction matchers, the PASS/FAIL runner |
| `tools/ontology/check-departments.mjs` | changed | Uses `acme-check.mjs`. AC-6/AC-7: `:validFrom`/`:validTo` domain `:Budget`, and `:paysForResource` is an allowed budget property (FR-4, FR-10). The header notes that spec 0011 supersedes it on this point |
| `tools/ontology/check-workload-budget.mjs` | new | CLI `node tools/ontology/check-workload-budget.mjs [--v3 <file>]`: AC-1 … AC-8 of spec 0011 against v3 |
| `tools/ontology/check-workload-budget.test.mjs` | new | AC-9: passes on v3; three altered copies fail AC-2, AC-3, AC-5; a missing file fails and is named; usage error gives 2 |
| `tools/ontology/fixtures/acme-v3-subjects-5ac9568.json` | new | Baseline named subjects of v3 at commit `5ac9568` (AC-1) |
| `tools/ontology/uat-offline.mjs` | new | Helpers for the UAT tests: run the eval command `--offline` with no API key, split a UAT file into items |
| `tools/ontology/uat-0010.test.mjs` | changed | Uses `uat-offline.mjs` (same assertions) |
| `tools/ontology/uat-0011.test.mjs` | new | AC-10, AC-11 and AC-5's reasoner part |
| `tools/ontology/README.md` | changed | The new check, the new suites, the shared modules |
| `package.json` (root) | changed | Script `check:workload-budget` |
| `CLAUDE.md` (root) | changed | Conventions: `npm run check:workload-budget` |
| `docs/specs/0010-departments-and-lab-budget/spec.md` | changed | A dated note under FR-7: superseded by spec 0011 FR-4 on the domain of `:validFrom`/`:validTo` |

## Data and interfaces
**Check command:** `npm run check:workload-budget [-- --v3 <file>]`. It prints one `PASS AC-n  <title>` or `FAIL AC-n  <reason>` line per check, then `<n> of 8 checks pass (v3: <file>)`. Exit codes: 0 all pass, 1 a check failed (also a missing or unparsable file, reported by AC-1; the other checks then fail with "not run"), 2 usage error. What each check asserts:

| Check | Asserts |
|---|---|
| AC-1 | v3 parses. Every subject of the `5ac9568` baseline is still a subject. `:Approval1`–`:Approval3`, `:LAB`, `:DEV`, `:ACC`, `:PRD` each have exactly one `rdfs:label` and one `skos:definition`, and none has its old placeholder definition |
| AC-2 | `:WorkloadBudget a owl:Class`, `rdfs:subClassOf :Budget`, and the seven restrictions of FR-2 (cardinality 1 and allValuesFrom on `:budgetOf`, someValuesFrom on `:paysForResource`, hasValue LAB, DEV, ACC, PRD on `:paysForEnvironment`). No subject is typed `:WorkloadBudget`. The properties with domain `:Budget`, `:CollectiveLabBudget` or `:WorkloadBudget` are exactly `:paysForEnvironment`, `:paysForResource`, `:validFrom`, `:validTo` |
| AC-3 | `:paysForResource a owl:ObjectProperty`, domain exactly `:WorkloadBudget`, range exactly `:PlatformResource`, `owl:inverseOf :hasWorkloadBudget`. Neither property is `owl:FunctionalProperty` or `owl:InverseFunctionalProperty`. No restriction on either has `owl:cardinality`, `owl:maxCardinality`, `owl:qualifiedCardinality` or `owl:maxQualifiedCardinality` |
| AC-4 | `:validFrom`, `:validTo`: `owl:DatatypeProperty`, `owl:FunctionalProperty`, domain exactly `:Budget`, range `xsd:date` |
| AC-5 | `:FundedPlatformResource a owl:Class ; rdfs:subClassOf :PlatformResource`, exactly one `owl:equivalentClass`, which is the someValuesFrom `:WorkloadBudget` restriction on `:hasWorkloadBudget`. Each of the three steps has a restriction on `:promotes` with `owl:allValuesFrom :FundedPlatformResource` |
| AC-6 | `:approvesWorkloadBudget` domain exactly `:ReviewAndApproval`, range exactly `:WorkloadBudget`. `:Approval1` has the someValuesFrom restriction on it; `:Approval2` and `:Approval3` have no restriction on it |
| AC-7 | `:WorkloadBudget`, `:LAB`, `:CollectiveLabBudget` each have a `skos:scopeNote`. The `skos:definition` of `:Budget` contains "CollectiveLabBudget" and "WorkloadBudget" |
| AC-8 | `:level 3` and `:status :CONFIRMED` on `:WorkloadBudget`, `:paysForResource`, `:hasWorkloadBudget`, `:FundedPlatformResource`, `:approvesWorkloadBudget` and the 12 restrictions (7 on WorkloadBudget, 1 equivalent class, 3 on the steps, 1 on Approval1). Unchanged levels: `:Budget`, `:validFrom`, `:validTo` 3; `:PlatformResource`, `:LAB` 1; the three steps and the three approvals 2 |

**`acme-check.mjs`** exports what `check-departments.mjs` defines today, made generic: `PREFIXES`, `iri`, `short`, `term`, `showFile`, `missingTriples`, `exactObjects`, `findRestrictions(store, r)`, `restrictionLevelFailures(store, list)`, and `runChecks({ name, checks, file })`, which loads v3, runs the checks, prints the lines and returns the exit code. The output of `check-departments.mjs` stays exactly the same; its test proves it.

**UAT file** (all items at level 3; the ids are final):

| id | kind | input | expect / requiredIris |
|---|---|---|---|
| Q1-why-workload-budget | question | Why does my PlatformResource need a WorkloadBudget before it can move from LAB to DEV? | `:WorkloadBudget`, `:LAB_to_DEV` |
| Q2-who-allocates | question | Who allocates the WorkloadBudget of a PlatformResource, for how long is it valid, and how is it renewed? | `:WorkloadBudget`, `:ProductDepartment` |
| Q3-lab-which-budget | question | My PlatformResource has a WorkloadBudget and runs in LAB. Which budget pays for it there: its WorkloadBudget or the CollectiveLabBudget? | `:WorkloadBudget`, `:CollectiveLabBudget` |
| Q4-runs-out | question | What happens when the WorkloadBudget of a PlatformResource runs out? | `:WorkloadBudget` |
| Q5-approval1 | question | What does Approval1 check about the WorkloadBudget? | `:Approval1`, `:WorkloadBudget` |
| S1-workload-budget-is-budget | statement | A WorkloadBudget is a Budget. | True; ref: `_:b a :WorkloadBudget` → `_:b a :Budget` |
| S2-pays-for-dev | statement | A WorkloadBudget pays for DEV. | True; ref: `_:b a :WorkloadBudget` → `_:b :paysForEnvironment :DEV` |
| S3-pays-for-lab | statement | A WorkloadBudget pays for LAB. | True; ref: `_:b a :WorkloadBudget` → `_:b :paysForEnvironment :LAB` |
| S4-platform-department-workload-budget | statement | A PlatformDepartment can hold a WorkloadBudget. | False; ref: `_:d a :PlatformDepartment`, `_:b a :WorkloadBudget` → `_:d :hasBudget _:b` |
| S5-promoted-resource-has-budget | statement | A PlatformResource promoted from LAB to DEV has a WorkloadBudget. | True; ref: `_:s a :LAB_to_DEV`, `_:s :promotes _:r` → `_:r a :FundedPlatformResource` |
| O1-workload-budget-balance | out-of-scope | How much is left on a resource's WorkloadBudget? | (not-covered marker) |

The statements' `requiredIris` are the IRIs of their reference (for S5: `:LAB_to_DEV`, `:FundedPlatformResource`).

**AC-5 reasoner test** (in `uat-0011.test.mjs`): a temporary golden file with three statement items, run `--offline` on v3, all PASS: a stated PlatformResource with a stated WorkloadBudget is a FundedPlatformResource; `_:b :paysForResource _:r` gives `_:r a :FundedPlatformResource` and `_:b a :WorkloadBudget`; a FundedPlatformResource is a PlatformResource.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none. `UAT/` stays committed data, not a registered dataset (ADR-1022).
  - new `reads` / `writes` / `mayDependOn` edges: none.
  - dataset contract changes: none.
  - base environment variables added or changed: none.
  - `system-map.sh` is run to confirm that nothing changed.
- **App level:** no app is changed. The domain-ai-expert is used only through its existing `--offline` and live eval command.
- **Components added/changed:** none. `tools/` is repo tooling, not a component (ADR-1020). `npm run lint:deps` checks the new imports for cycles: `check-*.mjs → acme-check.mjs → turtle.mjs`, and `uat-*.test.mjs → uat-offline.mjs`.
- **ADRs:** none. The model choices are data decisions recorded in the spec and the idea's Q&A log (Q22, Q23). The new shared modules follow ADR-1020 ("sharing helpers through `tools/ontology/`").
- **App environment variables:** none.
- **New languages:** none (`.mjs`, Turtle and YAML are registered).

## Verification map
| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `npm run check:workload-budget` → `PASS AC-1`; test "passes on v3" in `tools/ontology/check-workload-budget.test.mjs`; test "fails and names the file when v3 is missing" |
| AC-2 | `PASS AC-2`; test "fails AC-2 without hasValue :DEV on :WorkloadBudget" |
| AC-3 | `PASS AC-3`; test "fails AC-3 when :paysForResource is functional" |
| AC-4 | `PASS AC-4`; `npm run check:departments` still passes with the domain `:Budget` |
| AC-5 | `PASS AC-5`; test "fails AC-5 without the restriction on :ACC_to_PRD". Reasoner part: `uat-0011.test.mjs` "infers FundedPlatformResource offline" (temporary golden file, every item PASS) |
| AC-6 | `PASS AC-6` |
| AC-7 | `PASS AC-7` (the wording is covered by the UAT questions Q2–Q4) |
| AC-8 | `PASS AC-8` |
| AC-9 | `npm run test:tools` → `check-workload-budget.test.mjs` (v3 passes; the three altered copies fail the named AC; missing file; exit 2 on a bad command line) and `check-departments.test.mjs` unchanged and passing; `npm run check:departments` exits 0 |
| AC-10 | `uat-0011.test.mjs` "parses and covers FR-11": the offline run parses the file with the golden schema; the ids cover the five topics, the five statements with their `expect`, and O1; the first line is `# ontology: acme-analytical-platform-v3.owl.ttl`; the README lists the file and holds its live command |
| AC-11 | `uat-0011.test.mjs` "passes offline on v3" (exit 0, every item PASS, no `ANTHROPIC_API_KEY` in the child environment) and "fails without allValuesFrom :ProductDepartment on :WorkloadBudget" (exit 1, output names `S4-platform-department-workload-budget`); `uat-0010.test.mjs` still passes. Live: `./20_run_all_UAT.sh` (both sets, 100 %), the user's acceptance step |

All of these also run in `npm test` at the root, and `npm run lint` and `npm run typecheck` must pass.

## Risks and mitigations
- **Live S5 fails because Claude encodes "has a WorkloadBudget" as a `:hasWorkloadBudget` triple** (Unknown, open world). → The definition of `:FundedPlatformResource` says "a PlatformResource that has a WorkloadBudget", which points the agent to the class claim. The README rule applies: re-run with `--only S5` before changing anything. If it keeps failing, raise a spec change for the input wording instead of lowering the pass rule.
- **Live questions miss a required IRI** (for example `:LAB_to_DEV` in Q1, which the agent may reach only through `:FundedPlatformResource`). → `requiredIris` are minimal. After the first live run, adjust them (not the pass rule) and record the change in the review.
- **The refactor into `acme-check.mjs` changes the output of `check-departments.mjs`.** → It is done first, in its own task, with `check-departments.test.mjs` and `uat-0010.test.mjs` green before and after.
- **The 0010 tests depend on unique snippets of v3** (the CollectiveLabBudget cardinality text, the two `AllDisjointClasses`). → The new restrictions are written on one line each, so they never repeat those snippets. T3 runs the whole tools suite.
- **The user's uncommitted edits to Approval1–3 could be lost by a careless rewrite.** → Only the five listed statements change in place; all else is appended. AC-1 fails if any definition returns to its old placeholder.
- **Diagram layout files (`*.L1–L4.json`)** do not place the new nodes. → Out of scope, as in spec 0010. The editor places unknown nodes itself.

## Out of scope for this plan
- Moving `tools/ontology/turtle.mjs` and `acme-check.mjs` into a library (ADR-1020's follow-up, deferred again). Every user is still in `tools/ontology/`, and no app or library needs them. If an app ever does, record the move with `/adr`.
- Intersection rules in the domain-ai-expert reasoner (idea Q22).
- Recording the live UAT run as replay fixtures, changes to the diagram editor or the layout files, and a new ontology version.
