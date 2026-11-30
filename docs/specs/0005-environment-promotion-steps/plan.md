# Plan 0005 · Model promotion of PlatformResources between environments as steps

- **Status:** done
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-11-30

## Approach
Two deliverables, both outside any app:

1. **The model.** `acme-analytical-platform-v4.owl.ttl` starts as a byte copy of v3. Then three edits, each kept small so the v3 → v4 diff is easy to read:
   - the label of `:environmentOf` becomes `"environment of"@en` (the only v3 statement removed);
   - each of `:LAB`, `:DEV`, `:ACC`, `:PRD` gets `, :Environment` added to its existing `a owl:Thing`;
   - one new section at the end of the file, `# Productionization: promotion of PlatformResources between environments (spec 0005)`, holds every new class, property and individual (Turtle below).
2. **The check.** A Node script, `tools/ontology/check-promotion-steps.mjs`, parses v3 and v4 with N3.js (already installed, hoisted to the root `node_modules`) and runs one check function per acceptance criterion AC-1 … AC-8. It prints `PASS AC-n` or `FAIL AC-n: <what is missing or wrong>` per check and exits 0 only if all pass. Its test, `check-promotion-steps.test.mjs` (Node's built-in `node:test`), runs it on v4 and on three altered copies (AC-9).

The check is a script in `tools/`, not part of an app or a library, because nothing else uses it, the spec rules out app changes, and the data folder is not a registered dataset. Plain `.mjs` with JSDoc matches the other scripts in `tools/` (for example `tools/quality/js-ts/metrics.mjs`) and needs no build or tsconfig.

### The new Turtle (wording of labels and definitions decided here, as the spec leaves it to `/plan`)
```turtle
# Productionization: promotion of PlatformResources between environments (spec 0005)

:Environment a owl:Class ;
    rdfs:label "Environment"@en ;
    skos:definition "A stage of the platform in which PlatformResources are built, tested or run: LAB, DEV, ACC or PRD."@en ;
    :level 2 ; :status :CONFIRMED .

:Process a owl:Class ;
    rdfs:label "Process"@en ;
    skos:definition "A named sequence of steps that is carried out on the platform."@en ;
    :level 2 ; :status :CONFIRMED .

:PromotionStep a owl:Class ;
    rdfs:label "PromotionStep"@en ;
    skos:definition "The move of a PlatformResource from one environment to the next, allowed only after its review and approval."@en ;
    :level 2 ; :status :CONFIRMED .

:ReviewAndApproval a owl:Class ;
    rdfs:label "ReviewAndApproval"@en ;
    skos:definition "The review of a PlatformResource and the approval that a promotion step needs before it takes place."@en ;
    :level 2 ; :status :CONFIRMED .

:fromEnvironment a owl:ObjectProperty , owl:FunctionalProperty ;
    rdfs:label "from environment"@en ;
    skos:definition "The environment a promotion step starts from."@en ;
    rdfs:domain :PromotionStep ; rdfs:range :Environment ;
    :level 2 ; :status :CONFIRMED .

:toEnvironment a owl:ObjectProperty , owl:FunctionalProperty ;
    rdfs:label "to environment"@en ;
    skos:definition "The environment a promotion step leads to."@en ;
    rdfs:domain :PromotionStep ; rdfs:range :Environment ;
    :level 2 ; :status :CONFIRMED .

:requiresApproval a owl:ObjectProperty ;
    rdfs:label "requires approval"@en ;
    skos:definition "The review and approval that must be given before a promotion step takes place."@en ;
    rdfs:domain :PromotionStep ; rdfs:range :ReviewAndApproval ;
    :level 2 ; :status :CONFIRMED .

:hasStep a owl:ObjectProperty ;
    rdfs:subPropertyOf :hasPart ;
    rdfs:label "has step"@en ;
    skos:definition "A step that is part of a process."@en ;
    rdfs:domain :Process ; rdfs:range :PromotionStep ;
    :level 2 ; :status :CONFIRMED .

# Stated for the diagram (the editor does not reason) and defined by the chain for reasoners.
# OWL 2 DL: never make :nextStep functional, inverse-functional, irreflexive, asymmetric or
# disjoint, and never use it in a cardinality restriction.
:nextStep a owl:ObjectProperty ;
    rdfs:label "next step"@en ;
    skos:definition "The promotion step that starts in the environment where this one ends."@en ;
    rdfs:domain :PromotionStep ; rdfs:range :PromotionStep ;
    owl:propertyChainAxiom ( :toEnvironment [ owl:inverseOf :fromEnvironment ] ) ;
    :level 2 ; :status :CONFIRMED .

:Productionization a owl:NamedIndividual , :Process ;
    rdfs:label "productionization"@en ;
    skos:definition "The process that takes a PlatformResource from LAB to PRD, one reviewed and approved promotion step at a time."@en ;
    :hasStep :LAB_to_DEV , :DEV_to_ACC , :ACC_to_PRD ;
    :level 2 ; :status :CONFIRMED .

:LAB_to_DEV a owl:NamedIndividual , :PromotionStep ;
    rdfs:label "promotion LAB → DEV"@en ;
    skos:definition "Promotion of a PlatformResource from the LAB to the DEV environment."@en ;
    :fromEnvironment :LAB ; :toEnvironment :DEV ; :requiresApproval :Approval1 ;
    :nextStep :DEV_to_ACC ;
    :level 2 ; :status :CONFIRMED .

:DEV_to_ACC a owl:NamedIndividual , :PromotionStep ;
    rdfs:label "promotion DEV → ACC"@en ;
    skos:definition "Promotion of a PlatformResource from the DEV to the ACC environment."@en ;
    :fromEnvironment :DEV ; :toEnvironment :ACC ; :requiresApproval :Approval2 ;
    :nextStep :ACC_to_PRD ;
    :level 2 ; :status :CONFIRMED .

:ACC_to_PRD a owl:NamedIndividual , :PromotionStep ;
    rdfs:label "promotion ACC → PRD"@en ;
    skos:definition "Promotion of a PlatformResource from the ACC to the PRD environment."@en ;
    :fromEnvironment :ACC ; :toEnvironment :PRD ; :requiresApproval :Approval3 ;
    :level 2 ; :status :CONFIRMED .

:Approval1 a owl:NamedIndividual , :ReviewAndApproval ;
    rdfs:label "review and approval 1 (LAB → DEV)"@en ;
    skos:definition "The review and approval a PlatformResource needs before it moves from LAB to DEV."@en ;
    :level 2 ; :status :CONFIRMED .
# :Approval2 "review and approval 2 (DEV → ACC)", :Approval3 "review and approval 3 (ACC → PRD)": same pattern.
```
`owl:NamedIndividual` follows the style of the v3 status individuals. The editor already treats an IRI typed with it, or with a class, as an individual (`apps/ontology-diagram-editor/src/reader/individuals.ts`).

## Alternatives considered
- **Check inside the diagram editor (Vitest):** rejected. The spec rules out app changes, and the editor must not own data it does not write.
- **A new library `libs/ontology-checks`:** rejected for now. No app imports it, and it would need `/scaffold` and a `components.json` entry for one script. If a second ontology check appears, its shared helpers (`tools/ontology/turtle.mjs`) can move into a library.
- **SHACL or SPARQL (rdf-validate-shacl, Comunica):** rejected. They are new dependencies, and they cannot express the v3 SHA-256, the v3 ⊆ v4 comparison or "the stated `:nextStep` equals what the chain implies", so code would be needed anyway. Q12 already picked N3.js.
- **Declarative expected triples (an `expected.ttl` checked as a subset of v4):** covers AC-3, AC-4 and AC-6 only. "Exactly one", "no other label" and the chain agreement still need code, so it would give two mechanisms instead of one.
- **Write v4 from scratch in a new order:** rejected. A copy of v3 plus one appended section keeps the diff readable and makes FR-2 easy to see.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `data/ontology-acme-analytical-platform/acme-analytical-platform-v4.owl.ttl` | new (git-ignored, Q13) | The ontology with the productionization model |
| `tools/ontology/turtle.mjs` | new | Loads a Turtle file into an N3 store and reports a parse error with file and line; compares triples, including blank-node triples by signature |
| `tools/ontology/check-promotion-steps.mjs` | new | CLI that runs the spec 0005 checks AC-1 … AC-8 on v3 and v4 and reports each result |
| `tools/ontology/check-promotion-steps.test.mjs` | new | `node:test` suite: the check passes on v4 and fails, naming the check, on three altered copies (AC-9) |
| `tools/ontology/README.md` | new | What the ontology checks are, how to run them, and why the test skips without the data |
| `package.json` (root) | changed | Declares `n3` (2.13.12, the version the editor already pins) as a root devDependency, so `tools/` does not rely on hoisting. Adds the `check:promotion-steps` and `test:tools` scripts and makes `test` run both workspaces and tools |
| `CLAUDE.md` (root) | changed | Conventions: the two new commands |
| `docs/architecture/adr/0020-ontology-checks-as-node-scripts-in-tools.md` | new | Root ADR for the decision above |

## Data and interfaces
**CLI.**
```
node tools/ontology/check-promotion-steps.mjs [--v4 <file>] [--v3 <file>]
npm run check:promotion-steps [-- --v4 <file>]
```
The defaults are `data/ontology-acme-analytical-platform/acme-analytical-platform-v{3,4}.owl.ttl`, resolved from the repo root. The folder is not a registered dataset (spec), so the script does not read `SHARED_DATA_DIR`. Output is one line per check:
```
PASS AC-1  v4 parses; v3 SHA-256 unchanged
FAIL AC-5  :DEV_to_ACC has 0 :requiresApproval (expected exactly 1: :Approval2)
```
then a summary line. The exit codes are 0 when all pass, 1 when a check fails, and 2 for usage errors. A missing or unparsable file prints `FAIL AC-1 <file>: <N3 message with line>` and skips the checks that need that file (they count as failed).

**Checks** (one function each, `(ctx) => string[]` of failures, so each stays below cyclomatic complexity 10):
| Check | Logic |
|-------|-------|
| AC-1 | Parse both files. Compare the SHA-256 of v3's bytes with `442556fb…193f` (a constant in the script) |
| AC-2 | Every v3 triple without a blank node is in v4, except `:environmentOf rdfs:label "part of"@en`. Triples with blank nodes are compared by **signature**: a blank node is replaced by the sorted list of its outgoing `(predicate, object-signature)` pairs, recursively (Turtle `[]` and lists are trees, with a depth guard). The v3 signatures must be contained in the v4 signatures as a multiset, which also proves the counts match. v4's extra blank-node triples (the chain list) are allowed |
| AC-3 | The listed triples, and the set of `rdfs:label` values of `:environmentOf` is exactly `{"environment of"@en}` |
| AC-4 | The types, domains, ranges and `owl:FunctionalProperty` triples of FR-4 |
| AC-5 | For each step: type, and exactly one value each of from, to and approval, equal to the table in FR-5. Each approval is a `:ReviewAndApproval`. The three approvals are distinct |
| AC-6 | Class, individual, sub-property, domain and range. The set of `:Productionization :hasStep` objects is exactly the three steps |
| AC-7 | Domain and range. `owl:propertyChainAxiom` is a 2-item list: `:toEnvironment`, then a blank node whose only triple is `owl:inverseOf :fromEnvironment`. The stated `:nextStep` pairs equal both the FR-7 pairs and the pairs computed from from/to. No forbidden type, no `owl:propertyDisjointWith` either way, not in an `owl:AllDisjointProperties` list, and no restriction on it with any `owl:(min\|max\|qualified\|minQualified\|maxQualified)?Cardinality` |
| AC-8 | Named subjects of v4 minus named subjects of v3. Each has an `@en` `rdfs:label`, an `@en` `skos:definition`, `:level` equal to integer 2 and `:status :CONFIRMED` |

**Test (AC-9).** `before`: if v4 is missing, the whole suite is skipped with a message, because the data folder is git-ignored and absent in CI and fresh clones. Otherwise each case parses v4, changes the quads in memory, writes the result with `N3.Writer` to a temp dir (`fs.mkdtemp`) and runs the CLI with `--v4 <copy>` through `child_process.execFileSync`:
- unchanged v4 → exit 0;
- `:DEV_to_ACC :requiresApproval :Approval2` removed → exit ≠ 0, output has `FAIL AC-5`;
- `:ACC_to_PRD :nextStep :LAB_to_DEV` added → exit ≠ 0, output has `FAIL AC-7`;
- `:level` of `:Approval1` changed to 3 → exit ≠ 0, output has `FAIL AC-8`;
- plus one case for the missing-file error path: `--v4 <nonexistent>` → exit ≠ 0, output names the file.

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none. `data/ontology-acme-analytical-platform/` stays unregistered (spec non-goal, Q13).
  - new `reads` / `writes` / `mayDependOn` edges: none. `tools/` is repo tooling, not a component.
  - dataset contract changes: none.
  - base environment variables added or changed: none.
  - `tools/monorepo/system-map.sh --check` still passes (run in T7).
- **App level:** no app is touched.
- **Components added/changed:** none at either level. New repo tooling folder `tools/ontology/`.
- **New dependencies between components:** none. `tools/ontology/*.mjs` depends only on `n3` and Node built-ins, and `npm run lint:deps` keeps checking `tools` for cycles.
- **ADRs:** root [ADR-0020 · Ontology checks are Node scripts in `tools/ontology/`, tested with `node:test`](../../architecture/adr/0020-ontology-checks-as-node-scripts-in-tools.md), recorded in T1 with `/adr`. It covers the location, the root `n3` devDependency, `npm test` also running `tools/**/*.test.mjs`, and tests that skip when their git-ignored data is absent. It is a root ADR because it changes repo tooling and the root `npm test`.
- **App environment variables:** none.
- **New languages:** none (js-ts is registered).

## Verification map
| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `npm run check:promotion-steps` → `PASS AC-1`. Also `shasum -a 256` of v3 equals the spec value. Test case "missing file" for the error path |
| AC-2 | `npm run check:promotion-steps` → `PASS AC-2` |
| AC-3 | `npm run check:promotion-steps` → `PASS AC-3` |
| AC-4 | `npm run check:promotion-steps` → `PASS AC-4` |
| AC-5 | `npm run check:promotion-steps` → `PASS AC-5`. Test "fails without a requiresApproval" → `FAIL AC-5` |
| AC-6 | `npm run check:promotion-steps` → `PASS AC-6` |
| AC-7 | `npm run check:promotion-steps` → `PASS AC-7`. Test "fails with an extra nextStep" → `FAIL AC-7` |
| AC-8 | `npm run check:promotion-steps` → `PASS AC-8`. Test "fails with a changed level" → `FAIL AC-8` |
| AC-9 | `npm run test:tools` (`node --test "tools/**/*.test.mjs"`): the five cases in `tools/ontology/check-promotion-steps.test.mjs` pass |
| Goal 2, edge cases (level 1 unchanged, chain not drawn) | Manual: open v4 in the editor at levels 1 and 2 (T8) and compare with Option 2 in the research note. Not an acceptance criterion |

## Risks and mitigations
- **v4 is git-ignored, so CI never runs the AC-9 cases** → the suite skips with a clear message rather than failing. The ADR records this, and `/review-spec` runs the suite locally where the file exists. Once the user commits the folder (Q13), CI runs it with no code change.
- **N3.Writer re-serialises blank nodes with new labels** → the altered copies are only compared by the check, which matches blank nodes by signature (AC-2), never by label.
- **The `→` arrow in labels** → Turtle is UTF-8, and N3.js and the editor handle it. If the draw.io export or a font shows it badly in T8, it is replaced by `->` in the labels only. The check does not test label wording.
- **`n3` exists twice (root devDependency and editor dependency)** → both are pinned to 2.13.12, so npm dedupes them to one hoisted copy and `package-lock.json` changes only in its root entry.
- **The chain makes `:nextStep` non-simple, which some later edit could break (OWL 2 DL)** → the comment in v4 and the AC-7 check guard it.

## Out of scope for this plan
- Deployments per environment, `:deployedIn`, real promotion records (spec non-goals).
- Drawing `:Productionization` as a frame around its steps (idea 0006).
- Committing or registering `data/ontology-acme-analytical-platform/` (Q13).
- A generic, reusable ontology-check framework or library (wait for a second use).
