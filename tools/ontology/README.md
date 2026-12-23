# tools/ontology

Tooling for the ontologies in `data/`: the ONTOLOGY_DIRECTORY layout and its UAT gate (spec [0015](../../docs/specs/0015-ontology-as-directory/spec.md), ADR-1024), and checks that the ACME ontology says what its specs ask for (ADR-1020). Every script is plain Node, run from the repo root, with no build step. Turtle is parsed with N3.js and YAML with `yaml` (root devDependencies). UATs are always run through the domain-ai-expert eval command as a child process (ADR-1022 point 3); nothing here imports app code.

## ONTOLOGY_DIRECTORIES and their UATs

The layout (name, contents, the hook, the script, the version rules) is described in "Ontology directories" in [data/README.md](../../data/README.md).

| Module | What it does | Used by |
|--------|--------------|---------|
| [ontology-dirs.mjs](ontology-dirs.mjs) | The only code that knows the layout: the name pattern, discovery (`listOntologyDirs`, `requireOntologyDirs`), validity (`validateOntologyDir`), the UAT and reasoner file lists, `selectStagedDirs` and `nextMajorDir`. Command line: `node tools/ontology/ontology-dirs.mjs list` and `… validate <dir>…` | the hook, the generic suite, the reasoner checks, `scripts/20_run_all_UAT.sh` |
| [uat-offline.mjs](uat-offline.mjs) | Runs the eval command `--offline` with only `PATH` and `HOME` in its environment (so no API key can be used); `failedItems` reads the `FAIL <id>` lines | the hook, the reasoner checks, the generic suite |
| [reasoner-checks.mjs](reasoner-checks.mjs) | Runs one directory's `reasoner/` checks offline: each golden file must pass; each mutation removes exact texts from a copy of the ontology and expects its `mustFail` items to fail | the generic suite |
| [uat-hook.mjs](uat-hook.mjs) | The `ontology-uat` pre-commit hook: validates and runs the UATs of every staged ONTOLOGY_DIRECTORY, and on a failing UAT says to create the next MAJOR version directory | `.pre-commit-config.yaml` |

## ACME checks

The baseline lists in `fixtures/acme-v3-subjects-*.json` follow later renames: `:AnalyticalApplication` is listed as `:AnalyticalApp` and `:AIApplication` as `:AIApp` (2026-12-08).

| Script | What it checks | Run |
|--------|----------------|-----|
| [check-departments.mjs](check-departments.mjs) | The ACME ontology (default `data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl`) against spec [0010](../../docs/specs/0010-departments-and-lab-budget/spec.md): AC-1 … AC-9 (departments, team membership, the CollectiveLabBudget). It checks structure, IRIs, the two synonyms and that the scope notes exist, never the wording. AC-1 compares with the subjects of v3 at commit `689b1f0` ([fixtures/acme-v3-subjects-689b1f0.json](fixtures/acme-v3-subjects-689b1f0.json)) | `npm run check:departments [-- --ontology <file>]` |
| [check-workload-budget.mjs](check-workload-budget.mjs) | The same file against spec [0011](../../docs/specs/0011-workload-budget/spec.md): AC-1 … AC-8 (the WorkloadBudget, `:paysForResource`, `:FundedPlatformResource`, the restrictions on the promotion steps and Approval1). AC-1 compares with the subjects at commit `5ac9568` ([fixtures/acme-v3-subjects-5ac9568.json](fixtures/acme-v3-subjects-5ac9568.json)) and checks that the user's labels and definitions of Approval1–3 and the four environments are kept | `npm run check:workload-budget [-- --ontology <file>]` |
| [check-personal-engineer-budget.mjs](check-personal-engineer-budget.mjs) | The same file against spec [0013](../../docs/specs/0013-personal-engineer-budget/spec.md): AC-1 … AC-8 (`:Engineer`, the split of `:PlatformResource` into `:TeamPlatformResource` and `:PersonalPlatformResource`, the PersonalEngineerBudget and `:paysForPersonalResource`). AC-1 compares with the subjects at commit `be7fbbc` ([fixtures/acme-v3-subjects-be7fbbc.json](fixtures/acme-v3-subjects-be7fbbc.json)) | `npm run check:personal-engineer-budget [-- --ontology <file>]` |
| [acme-check.mjs](acme-check.mjs) | Building blocks shared by the ACME checks: the default file (`ONTOLOGY_DEFAULT`), prefixes and term helpers, triple and restriction matchers, the baseline-subject check, class-axiom and property helpers, and `runChecks`, the command line (`--ontology <file>`, with `--v3 <file>` kept as an alias) that prints the PASS/FAIL lines | imported by the three checks |
| [turtle.mjs](turtle.mjs) | Load a Turtle file (errors name the file and line) and read an RDF list | `acme-check.mjs`, `ontology-dirs.mjs` |

Each check prints one `PASS AC-n` or `FAIL AC-n: …` line per acceptance criterion and a summary naming the file. Exit codes: `0` all pass, `1` a check failed (also a missing or unparsable file), `2` usage error.

The check of spec 0005 (`check-promotion-steps`) and the ACME v5 test of spec 0006 were retired by spec 0015: they read git-ignored files of the old flat layout.

## Tests

`npm run test:tools` (also part of `npm test` and of the CI pre-commit job) runs `tools/**/*.test.mjs` with `node:test`. No test calls Claude.

| Test | What it covers |
|------|----------------|
| [ontology-uat.test.mjs](ontology-uat.test.mjs) | The generic suite: every ONTOLOGY_DIRECTORY is valid, each UAT passes offline against its own `ontology.owl.ttl`, and its `reasoner/` checks pass. A new directory is covered with no new test code; no directory at all is a failure |
| [ontology-dirs.test.mjs](ontology-dirs.test.mjs) | The name pattern, discovery and its order, validity, the file lists, the staged-directory selection and the command line, on temporary roots built from [fixtures/ontology-dirs/ontology-mini-v1.0/](fixtures/ontology-dirs/ontology-mini-v1.0/) |
| [reasoner-checks.test.mjs](reasoner-checks.test.mjs) | Golden files and mutations on copies of the mini fixture: a text that does not occur, a removal that leaves its item passing, an unparsable or incomplete `mutations.yaml` |
| [uat-hook.test.mjs](uat-hook.test.mjs) | The hook in temporary git repositories (nothing staged, a failing UAT and its message, a deletion-only commit, a deleted directory, broken `reasoner/` files ignored), and the config's own entry on v4.0 with only `PATH` and `HOME` set |
| [run-all-uat.test.mjs](run-all-uat.test.mjs) | `scripts/20_run_all_UAT.sh`: offline on the repo, one directory, `--help`, `--pick` answers, `ERROR` lines for bad directories, live mode without a key (exit 2, with `ANTHROPIC_API_KEY=""` so no call is possible) |
| [layout-0015.test.mjs](layout-0015.test.mjs) | The layout after spec 0015: v4.0 holds its files, no UAT has a `# ontology:` line, the retired files are gone, `data/README.md` describes the layout, and no live file names the old flat folder |
| `check-*.test.mjs` | Each ACME check on v4.0 with no arguments, on altered copies of it, and with `--ontology` and `--v3` giving the same result |
| [uses-platform-service.test.mjs](uses-platform-service.test.mjs) | `:usesPlatformService` in ACME v4.0 (spec [0017](../../docs/specs/0017-uses-platform-service/spec.md)): its axioms and definitions, the OWL 2 DL limits, its row in the UAT README, and the arrows the diagram editor draws at each level. It gets the arrows by starting the editor's `test/support/print-arrows.ts` as a child process |

`layout-0015.test.mjs` and the check defaults pin ACME v4.0. When the ACME ontology moves to a new directory (a MAJOR version, or a MINOR rename), update them in the same commit.
