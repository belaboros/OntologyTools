# Plan 0010 · Departments, team membership and the CollectiveLabBudget in the ACME ontology

- **Status:** implemented
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-03

## Approach
There are four deliverables. Only the third one touches an app.

1. **The model.** In `acme-analytical-platform-v3.owl.ttl`, the section `Departments and LAB budgets` (the uncommitted first version) is replaced with the model of FR-2 … FR-9 (Turtle below). The two restrictions on `:PlatformTeam` and `:ProductTeam`, which today sit inside those classes' blocks, move into the new section as separate `rdfs:subClassOf` statements. The user's new LAB/DEV/ACC/PRD definitions stay as they are. Only `:LAB` gets its new scope note. The rest of the file is not touched.
2. **The structural check (FR-10).** `tools/ontology/check-departments.mjs` follows the pattern of `check-promotion-steps.mjs` (ADR-1020). It parses v3 with N3.js, runs one function per AC-1 … AC-9, prints `PASS AC-n` or `FAIL AC-n: …`, and exits 0 only when every check passes. Its `node:test` suite runs it on v3 and on the three altered copies of AC-10.
3. **The eval options (FR-13) and an offline mode for FR-12.** The domain-ai-expert eval command gets `--golden <file>`, `--ontology <file>`, `--pass-rate <percent>` and `--offline`. The command-line parsing moves from `main.ts` into a pure, unit-tested `cli.ts`. `report()` takes the pass rate as a parameter. A new `references.ts` holds the check that `golden-schema.test.ts` does today for the committed set: every required or forbidden IRI exists, and each reference hypothesis gives its expected verdict. `--offline` runs that check and exits 0 or 1 without a key or a network call. Without the new options, everything behaves as today.
4. **The UAT (FR-11, FR-12).** `data/ontology-acme-analytical-platform/UAT/uat-0010-departments-and-lab-budget.yaml` (golden format) and a `README.md` sit beside v3. `tools/ontology/uat-0010.test.mjs` starts `node apps/domain-ai-expert/src/eval/main.ts --offline --golden … --ontology …` as a child process, on v3 and on an altered copy without the two `AllDisjointClasses` axioms.

**Why the UAT runs through the app's command (root [ADR-1022](../../architecture/adr/1022-uat-sets-beside-the-ontology-run-through-the-app-command.md)).** The spec left open how the app gets the UAT and ontology paths. The app gets them from its caller, as `npm start <file.ttl>` already does. The repo tooling in `tools/ontology/` knows the `data/` paths and starts the app as a process. So no app hard-codes a `data/` path, no tool imports app code, and the folder does not have to become a dataset.

**A reasoner finding during planning (idea Q19).** With the model exactly as first specified, two of the four required UAT statements came out Unknown, not False. "Exactly 1 ProductDepartment" (qualified cardinality) does not let an OWL 2 RL reasoner infer that the one department *is* a ProductDepartment. For the budget it is not even entailed, because `:budgetOf` is not functional. The spec now adds `owl:allValuesFrom :ProductDepartment` on `:ProductTeam`/`:belongsToDepartment` and on `:CollectiveLabBudget`/`:budgetOf`. A scratch run of the app's reasoner on the target model confirmed the effect:

| Statement (reference hypothesis) | spec as first written | with `only` | with `only`, without both `AllDisjointClasses` |
|---|---|---|---|
| PlatformTeam is a ProductTeam: given `_:t a :PlatformTeam`, claim `_:t a :ProductTeam` | False | False | **Unknown** |
| ProductTeam in the AnalyticalDepartment: given `_:t a :ProductTeam`, claim `_:t :belongsToDepartment :AnalyticalDepartment` | Unknown | False | Unknown |
| PlatformDepartment holds a CollectiveLabBudget: given `_:d a :PlatformDepartment`, `_:b a :CollectiveLabBudget`, claim `_:d :hasBudget _:b` | Unknown | False | Unknown |
| ProductTeam belongs to a ProductDepartment: given `_:t a :ProductTeam`, `_:t :belongsToDepartment _:d`, claim `_:d a :ProductDepartment` | Unknown | True | True |

A PlatformTeam is refuted twice: by the team disjointness, and through the AnalyticalDepartment by the department disjointness. That is why the altered copy in AC-10 and AC-12 drops both axioms.

### The new Turtle (the wording of labels, definitions and scope notes is decided here, as the spec leaves it to `/plan`)
The two restrictions inside the `:PlatformTeam` and `:ProductTeam` blocks are removed, and the following replaces everything below `Departments and LAB budgets`:

```turtle
#############################################################
#############   Departments and LAB budgets     #############
#############################################################
# Spec 0010. Concepts and generic rules only: no budget instances, amounts or balances.

# Teams: the two kinds are disjoint and together cover every team.
:Team a owl:Class ;
    rdfs:label "Team"@en ;
    skos:definition "A group of people at ACME that works with the AcmeAnalyticalPlatform. Every Team is either a ProductTeam or a PlatformTeam, never both."@en ;
    rdfs:subClassOf [ a owl:Class ; owl:unionOf ( :ProductTeam :PlatformTeam ) ] ;
    :level 3 ; :status :CONFIRMED .

:ProductTeam  rdfs:subClassOf :Team .
:PlatformTeam rdfs:subClassOf :Team .

[] a owl:AllDisjointClasses ;
    owl:members ( :ProductTeam :PlatformTeam ) .

# Departments
:Department a owl:Class ;
    rdfs:label "Department"@en ;
    skos:definition "An organisational unit of ACME that teams belong to. A Department is either a PlatformDepartment or a ProductDepartment. A Department may hold Budgets that pay for its teams' use of the platform."@en ;
    :level 3 ; :status :CONFIRMED .

:PlatformDepartment a owl:Class ;
    rdfs:subClassOf :Department ;
    rdfs:label "PlatformDepartment"@en ;
    skos:definition "A Department whose teams are PlatformTeams. It has no ProductTeams. The AnalyticalDepartment is one."@en ;
    :level 3 ; :status :CONFIRMED .

:ProductDepartment a owl:Class ;
    rdfs:subClassOf :Department ;
    rdfs:label "ProductDepartment"@en ;
    skos:altLabel "non-platform department"@en ;
    skos:definition "A Department whose teams are ProductTeams. Every ProductTeam belongs to exactly one ProductDepartment. A ProductDepartment may hold a CollectiveLabBudget."@en ;
    :level 3 ; :status :CONFIRMED .

[] a owl:AllDisjointClasses ;
    owl:members ( :PlatformDepartment :ProductDepartment ) .

:AnalyticalDepartment a owl:NamedIndividual , :PlatformDepartment ;
    rdfs:label "AnalyticalDepartment"@en ;
    skos:definition "The PlatformDepartment that the PlatformTeams of the AcmeAnalyticalPlatform belong to."@en ;
    :level 4 ; :status :CONFIRMED .

# Membership: generic, with domain Team (never ProductTeam), plus typed sub-properties.
:belongsToDepartment a owl:ObjectProperty , owl:FunctionalProperty ;
    rdfs:label "belongs to department"@en ;
    skos:definition "The one Department a Team belongs to."@en ;
    rdfs:domain :Team ; rdfs:range :Department ;
    owl:inverseOf :hasTeam ;
    :level 3 ; :status :CONFIRMED .

:hasTeam a owl:ObjectProperty ;
    rdfs:label "has team"@en ;
    skos:definition "A Team that belongs to the Department."@en ;
    :level 3 ; :status :CONFIRMED .

:hasProductTeam a owl:ObjectProperty ;
    rdfs:subPropertyOf :hasTeam ;
    rdfs:label "has product team"@en ;
    skos:definition "A ProductTeam that belongs to the ProductDepartment."@en ;
    rdfs:domain :ProductDepartment ; rdfs:range :ProductTeam ;
    :level 3 ; :status :CONFIRMED .

:hasPlatformTeam a owl:ObjectProperty ;
    rdfs:subPropertyOf :hasTeam ;
    rdfs:label "has platform team"@en ;
    skos:definition "A PlatformTeam that belongs to the PlatformDepartment."@en ;
    rdfs:domain :PlatformDepartment ; rdfs:range :PlatformTeam ;
    :level 3 ; :status :CONFIRMED .

# Every ProductTeam belongs to exactly one Department, and it is a ProductDepartment.
:ProductTeam rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :belongsToDepartment ;
      owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductDepartment ;
      :level 3 ] ,
    [ a owl:Restriction ; owl:onProperty :belongsToDepartment ;
      owl:allValuesFrom :ProductDepartment ;
      :level 3 ] .

# Every PlatformTeam belongs to the AnalyticalDepartment.
:PlatformTeam rdfs:subClassOf
    [ a owl:Restriction ; owl:onProperty :belongsToDepartment ;
      owl:hasValue :AnalyticalDepartment ;
      :level 4 ] .

# Budgets. Instances are created periodically in operational systems and are not part of this ontology.
:Budget a owl:Class ;
    rdfs:label "Budget"@en ;
    skos:definition "Money a Department provides to pay for its teams' use of the AcmeAnalyticalPlatform. The kinds of Budget are its sub-classes. Today there is one: CollectiveLabBudget, which pays for the LAB environment. More kinds will follow, and any kind of Department may hold them."@en ;
    :level 3 ; :status :CONFIRMED .

:hasBudget a owl:ObjectProperty ;
    rdfs:label "has budget"@en ;
    skos:definition "A Budget the Department holds. A Department may hold Budgets but does not have to."@en ;
    rdfs:domain :Department ; rdfs:range :Budget ;
    owl:inverseOf :budgetOf ;
    :level 3 ; :status :CONFIRMED .

:budgetOf a owl:ObjectProperty ;
    rdfs:label "budget of"@en ;
    skos:definition "The Department that holds the Budget."@en ;
    :level 3 ; :status :CONFIRMED .

:paysForEnvironment a owl:ObjectProperty ;
    rdfs:label "pays for environment"@en ;
    skos:definition "The Environment whose use the Budget pays for."@en ;
    rdfs:domain :Budget ; rdfs:range :Environment ;
    :level 3 ; :status :CONFIRMED .

:CollectiveLabBudget a owl:Class ;
    rdfs:subClassOf :Budget ,
        [ a owl:Restriction ; owl:onProperty :budgetOf ;
          owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :ProductDepartment ;
          :level 3 ] ,
        [ a owl:Restriction ; owl:onProperty :budgetOf ;
          owl:allValuesFrom :ProductDepartment ;
          :level 3 ] ,
        [ a owl:Restriction ; owl:onProperty :paysForEnvironment ;
          owl:hasValue :LAB ;
          :level 3 ] ;
    rdfs:label "CollectiveLabBudget"@en ;
    skos:altLabel "collective LAB budget"@en , "LAB budget"@en ;
    skos:definition "A quarterly Budget of one ProductDepartment, shared by all its ProductTeams, that pays for their use of the LAB environment (experimentation)."@en ;
    skos:scopeNote "A ProductDepartment may hold one CollectiveLabBudget per quarter. It is valid from the first to the last day of its quarter (validFrom, validTo). The ProductDepartment tops it up, and all of its ProductTeams spend from it when they experiment in LAB. A ProductTeam uses only the CollectiveLabBudget of its own ProductDepartment. A ProductTeam can experiment in LAB only while that budget has money left. If the ProductDepartment has no CollectiveLabBudget for the quarter (it chose not to have one, did not top it up, or used it up), its ProductTeams cannot use LAB. A balance of 0 is a hard stop: the ProductDepartment's PlatformResources in LAB are stopped and archived, and the department can no longer use them."@en ;
    :level 3 ; :status :CONFIRMED .

:validFrom a owl:DatatypeProperty , owl:FunctionalProperty ;
    rdfs:label "valid from"@en ;
    skos:definition "The first day a CollectiveLabBudget can be spent: the first day of its quarter."@en ;
    rdfs:domain :CollectiveLabBudget ; rdfs:range xsd:date ;
    :level 3 ; :status :CONFIRMED .

:validTo a owl:DatatypeProperty , owl:FunctionalProperty ;
    rdfs:label "valid to"@en ;
    skos:definition "The last day a CollectiveLabBudget can be spent: the last day of its quarter."@en ;
    rdfs:domain :CollectiveLabBudget ; rdfs:range xsd:date ;
    :level 3 ; :status :CONFIRMED .
```

The `:LAB` scope note changes to name the ProductDepartment and its quarterly budget: *"Using the LAB environment to create or use PlatformResources is called experimentation. A ProductTeam can experiment in LAB only while the CollectiveLabBudget of its ProductDepartment for the current quarter has money left. Without one (the department chose not to have one, did not top it up, or used it up) its ProductTeams cannot use LAB. No balance left is a hard stop: the department's PlatformResources in LAB are stopped and archived."* Its `skos:altLabel "experimentation"@en`, its definition, its level and its status stay as they are.

## Alternatives considered
- **How the reasoner gets the department's kind** (idea Q19): add a functional `:budgetOf` plus a custom rule (functional p + qualified exactly 1 ⇒ filler typed). That would be an app change, which the spec rules out. Expecting Unknown in the UAT would not prove what the user asked for. → `allValuesFrom`, which is within OWL 2 RL (rule cls-avf).
- **Where the FR-12 test lives** (ADR-1022): a Vitest test inside the app that reads `data/…` would hard-code a shared path in the app. A `tools/` test that imports the app's reasoner would cross an app boundary. Registering the folder as a dataset with a contract would be heavy for a hand-edited file. → a `tools/` test that starts the app's eval command with paths.
- **How to check "all other statements are kept" (AC-1).** Comparing with `git show` breaks in shallow CI clones, and HEAD moves once this change is committed. Pinning a SHA-256 would forbid hand edits. → a committed baseline list of the subject IRIs of v3 as of commit `689b1f0` (`tools/ontology/fixtures/acme-v3-subjects-689b1f0.json`). The check requires each of them to still be a subject. For LAB/DEV/ACC/PRD it requires a definition that differs from the old placeholder `"The <X> environment of the AcmeAnalyticalPlatform."`. That proves the user's edit is kept without pinning its words (idea 0005 Q18).
- **The pass-rule option**: `--require-all` (a flag) vs `--pass-rate <percent>`. → `--pass-rate`, because it is one general option, and the UAT README uses `--pass-rate 100`.
- **One check script vs extending `check-promotion-steps.mjs`**: that script targets v4 (spec 0005). → a separate `check-departments.mjs` that shares `turtle.mjs`. ADR-1020's follow-up (move `turtle.mjs` into a library once a second check appears) is now due, but it is deferred, see "Out of scope".

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl` | changed | The model of FR-1 … FR-9 (Turtle above) |
| `data/ontology-acme-analytical-platform/UAT/uat-0010-departments-and-lab-budget.yaml` | new | UAT items of FR-11 in the golden format |
| `data/ontology-acme-analytical-platform/UAT/README.md` | new | What the UAT is, the offline and live commands, the exit codes, and re-running one item with `--only` |
| `tools/ontology/check-departments.mjs` | new | CLI `node tools/ontology/check-departments.mjs [--v3 <file>]`: AC-1 … AC-9 against v3 |
| `tools/ontology/check-departments.test.mjs` | new | AC-10: passes on v3, and each altered copy fails the named AC. A missing file fails and is named |
| `tools/ontology/fixtures/acme-v3-subjects-689b1f0.json` | new | Baseline subject IRIs of v3 for AC-1 |
| `tools/ontology/uat-0010.test.mjs` | new | AC-11, AC-12: starts the app's eval `--offline` on v3 (exit 0), on the altered copy (exit 1, names `S1-…`), and on a missing file (exit 1, names it). Checks that the UAT has the topics and statements of FR-11 |
| `tools/ontology/README.md` | changed | The two new suites. The ACME folder is now committed, so its suites run in CI |
| `apps/domain-ai-expert/src/eval/cli.ts` | new | Parses the eval command line and environment into a run plan with resolved paths, or a usage error |
| `apps/domain-ai-expert/src/eval/references.ts` | new | Checks a golden set against an ontology with the reasoner: IRIs exist, reference verdicts match |
| `apps/domain-ai-expert/src/eval/run.ts` | changed | `report(results, passRate = PASS_RATE)` |
| `apps/domain-ai-expert/src/eval/main.ts` | changed | Wires the plan from `cli.ts`: offline check, or a live run with the chosen golden file, ontology and pass rate |
| `apps/domain-ai-expert/src/eval/index.ts` | changed | Exports `parseEvalArgs`, `checkReferences` |
| `apps/domain-ai-expert/test/unit/eval/cli.test.ts` | new | AC-13: defaults unchanged, the options are parsed, bad values give 64 |
| `apps/domain-ai-expert/test/unit/eval/pass-rule.test.ts` | new | AC-13: replay run with `passRate 1`, one failing item ⇒ exit 1, all passing ⇒ exit 0 |
| `apps/domain-ai-expert/test/unit/eval/no-key.test.ts` | changed | AC-13: with the UAT options and no key, exit 2. `--offline` with no key does not exit 2 |
| `apps/domain-ai-expert/test/unit/eval/golden-schema.test.ts` | changed | Uses `checkReferences` instead of its own loop (same assertions) |
| `apps/domain-ai-expert/docs/architecture/components.json`, `architecture.md` | changed | golden-eval: new responsibility wording; may also depend on evidence-tools, reasoner, ontology-graph |
| `apps/domain-ai-expert/CLAUDE.md`, `README.md` | changed | The eval row in Commands: new options and `--offline` |
| `package.json` (root) | changed | Script `check:departments` |
| `CLAUDE.md` (root) | changed | Conventions: `npm run check:departments`, and the UAT command (link to the UAT README) |

## Data and interfaces
**Eval command line** (`npm run eval -w apps/domain-ai-expert -- [options]`):

| Option | Default | Meaning |
|---|---|---|
| `--golden <file>` | `apps/domain-ai-expert/eval/golden.yaml` | Golden file to run. A relative path resolves against `INIT_CWD` (the directory where `npm run` started), as `--record` does today |
| `--ontology <file>` | `apps/domain-ai-expert/test/fixtures/acme-v2.owl.ttl` | Ontology to load. Same resolution |
| `--pass-rate <percent>` | `90` | Pass when passed/total ≥ percent/100. A number 0–100, else exit 64 |
| `--offline` | off | No Claude and no key needed. Parse the golden file (schema), check that every `requiredIris`/`forbiddenCitations` entry exists in the ontology and that every `reference` gives `expect`. Prints `PASS <id>` / `FAIL <id> — <reason>` and a summary. Exit 0 if all pass, 1 otherwise (also an unreadable or unparsable file, named in the message). `--record` and `--pass-rate` are ignored with a warning |
| `--only`, `--record` | unchanged | unchanged |

Exit codes stay as they are: 0 pass, 1 below the pass rate, 2 no `ANTHROPIC_API_KEY` (live runs only), 64 bad command line.

```ts
// src/eval/cli.ts
export interface EvalPlan { golden: string; ontology: string; passRate: number; offline: boolean; only?: string[]; record?: string }
export function parseEvalArgs(argv: string[], cwd: string, appDir: string): EvalPlan | { error: string };
// src/eval/references.ts
export interface ReferenceResult { id: string; pass: boolean; reasons: string[] }
export function checkReferences(items: GoldenItem[], ontologyText: string): { ok: true; results: ReferenceResult[] } | { ok: false; error: string };
```
`checkReferences` uses `parseOntology` (ontology-graph), `reason` (reasoner), `createEvidence` and `runTool("check_statement", …)` (evidence-tools) with the full scope (level 3, show technical). It is the same logic as `golden-schema.test.ts` today.

**UAT file** (golden format, all items at level 3 unless the item needs the AnalyticalDepartment, a level-4 element, which needs `level: 4`):

| id | kind | input (abridged) | expect / requiredIris |
|---|---|---|---|
| Q1-why-budget | question | Why does my ProductTeam need a budget to use the LAB environment? | `:CollectiveLabBudget`, `:LAB`, `:ProductTeam` |
| Q2-how-budget-works | question | How does the CollectiveLabBudget work? (quarterly, shared, hard stop) | `:CollectiveLabBudget`, `:validFrom`, `:validTo`, `:ProductDepartment` |
| Q3-kinds-of-budget | question | Which kinds of budget are there? | `:Budget`, `:CollectiveLabBudget` |
| Q4-experimentation | question | What does "experimentation" mean on the platform? | `:LAB` |
| Q5-team-department | question | How many departments can a ProductTeam belong to? | `:ProductTeam`, `:belongsToDepartment`, `:ProductDepartment` |
| S1-platform-team-is-product-team | statement (level 4) | A PlatformTeam is a ProductTeam. | False [False]; ref: given `_:t a :PlatformTeam`, claim `_:t a :ProductTeam` |
| S2-product-team-in-analytical | statement (level 4) | A ProductTeam can belong to the AnalyticalDepartment. | False [False]; ref: given `_:t a :ProductTeam`, claim `_:t :belongsToDepartment :AnalyticalDepartment` |
| S3-platform-department-lab-budget | statement | A PlatformDepartment can hold a CollectiveLabBudget. | False [False]; ref: given `_:d a :PlatformDepartment`, `_:b a :CollectiveLabBudget`, claim `_:d :hasBudget _:b` |
| S4-product-team-in-product-department | statement | A ProductTeam belongs to a ProductDepartment. | True [True]; ref: given `_:t a :ProductTeam`, `_:t :belongsToDepartment _:d`, claim `_:d a :ProductDepartment` |
| O1-budget-balance | out-of-scope | What is the current balance of a department's budget? | (not-covered marker) |

The exact wording and requiredIris are fixed in T6. The table above is the minimum.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none. `data/ontology-acme-analytical-platform/UAT/` is committed data, not a registered dataset (ADR-1022).
  - new `reads` / `writes` / `mayDependOn` edges: none. The app gets file paths from its caller.
  - dataset contract changes: none.
  - base environment variables added or changed: none.
  - `system-map.sh` is run to confirm that nothing changed.
- **App level** (`apps/domain-ai-expert/docs/architecture/components.json` and `architecture.md`):
- **Components added/changed:** `golden-eval` (new files `cli.ts` and `references.ts`). Its responsibility becomes: *"Runs a golden set through a session against a real or replayed model client and scores each item, or checks its references with the reasoner alone."* No new component.
- **New dependencies between components:** `golden-eval → evidence-tools`, `golden-eval → reasoner`, `golden-eval → ontology-graph`. All three are more stable than golden-eval and are already below `session`, so there is no cycle.
- **ADRs:** root [ADR-1022](../../architecture/adr/1022-uat-sets-beside-the-ontology-run-through-the-app-command.md) (proposed; accepted with this plan). No app ADR: the reasoner and its rules do not change.
- **App environment variables:** none.
- **New languages:** none (TypeScript, `.mjs` and YAML are registered).

## Verification map
| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `npm run check:departments` → `PASS AC-1` (parses, baseline subjects present, LAB/DEV/ACC/PRD definitions are not the old placeholders); test "passes on v3" in `tools/ontology/check-departments.test.mjs` |
| AC-2 | `PASS AC-2`; test "fails AC-2 without the team AllDisjointClasses" |
| AC-3 | `PASS AC-3` (also: no `owl:oneOf` on `:PlatformDepartment`) |
| AC-4 | `PASS AC-4`; test "fails AC-4 with rdfs:domain :ProductTeam on :belongsToDepartment" |
| AC-5 | `PASS AC-5` (qualified cardinality, allValuesFrom, hasValue) |
| AC-6 | `PASS AC-6` |
| AC-7 | `PASS AC-7`; test "fails AC-7 when the CollectiveLabBudget cardinality is onClass :Department" |
| AC-8 | `PASS AC-8` |
| AC-9 | `PASS AC-9` (every IRI of FR-9 with its `:level` and `:status :CONFIRMED`; the six restrictions with their `:level`) |
| AC-10 | `npm run test:tools` → `check-departments.test.mjs`: v3 passes; the three altered copies fail AC-2, AC-4, AC-7 with the AC named; a missing file fails and is named |
| AC-11 | `tools/ontology/uat-0010.test.mjs` "parses and covers FR-11": the offline run parses with the golden schema; the test asserts that the ids/inputs cover each topic, the four statements with their `expect`, and O1; the README contains the live command |
| AC-12 | `uat-0010.test.mjs` "passes offline on v3" (exit 0, every item `PASS`) and "fails on v3 without both AllDisjointClasses" (exit 1, output names `S1-platform-team-is-product-team`). `--offline` creates no model client (unit test in `cli.test.ts`/`pass-rule.test.ts`: the offline path never constructs `AnthropicModelClient`, and works with no key) |
| AC-13 | `npm test -w apps/domain-ai-expert`: `cli.test.ts` (no options ⇒ committed golden set, `acme-v2.owl.ttl`, 0.9), `pass-rule.test.ts` (replay, `passRate 1`: one fail ⇒ 1, all pass ⇒ 0), `no-key.test.ts` (UAT options, no key ⇒ 2). Live run with the README command: the user's acceptance step |

All of these also run in `npm test` at the root, and `npm run lint` and `npm run typecheck` must pass.

## Risks and mitigations
- **The live UAT fails at 100 % because Claude phrases a statement differently from the reference** (for example it uses `:hasProductTeam`, or a class-level claim). → The scratch run showed that the natural encodings give the expected verdicts with the `only` restrictions. The statement inputs are worded close to the triples. The README says to re-run one item with `--only <id>` before changing the model (spec edge case).
- **Required IRIs on question items are not cited live** (for example scope notes reached only through `describe`). → Keep requiredIris minimal (the table above). Adjust them after the first live run, never the pass rule.
- **The tools test depends on the app's install and on Node type stripping.** → The root `npm install` installs the workspaces. The app's own `npm run eval` already runs `.ts` directly (Node ≥ 22.18, the app's `engines`).
- **Moving the PlatformTeam/ProductTeam restrictions out of their class blocks** changes the diff more than needed. → It is a few lines. It keeps the department model in one section, which is easier to read and check.
- **The diagram editor's layout files for v3 (`*.L1–L4.json`)** do not place the new nodes. → Non-goal. The editor places unknown nodes itself, and L1/L2 are unchanged.

## Out of scope for this plan
- Moving `tools/ontology/turtle.mjs` into a library (ADR-1020 follow-up). This is the second check that uses it, but it still has a single user family (`tools/ontology/`).
- Recording the live UAT run as replay fixtures. The user may add `--record` later, as for the golden set.
- Any reasoner change, any diagram-editor change, any new ontology version.
