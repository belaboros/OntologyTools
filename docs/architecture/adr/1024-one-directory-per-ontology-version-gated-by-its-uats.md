# ADR-1024: Keep each ontology version in its own directory, and block commits that break its UATs

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-05
- **Related:** idea [0015](../../ideas/0015-ontology-as-directory.md) (spec Q2–Q16, plan Q1–Q2); spec and plan [0015](../../specs/0015-ontology-as-directory/plan.md); amends [ADR-1022](1022-uat-sets-beside-the-ontology-run-through-the-app-command.md) points 1 and 3; ADR-0008, ADR-0016, ADR-0019, ADR-1020

## Context
The ACME ontology lived in one flat folder, `data/ontology-acme-analytical-platform/`, holding three versions (`acme-analytical-platform-v1/v2/v3.owl.ttl`), their diagram layout files and one `UAT/` folder. ADR-1022 put the UAT sets "beside the ontology", so every UAT file had to name its ontology on a header line (`# ontology: <file>`). Every tool, test and doc named a version-specific file. Three hand-written test suites (`uat-0010/0011/0013.test.mjs`) ran the UATs offline, each with fixed paths, so adding an ontology or a UAT meant adding test code. Nothing blocked a commit that broke a UAT unless one of those suites happened to cover it.

The ontology is edited by hand. Its author wants each version to be self-contained, a broken ontology never to land, and a simple way to run the UATs of one or several versions.

## Decision
We will:
1. Keep **each version of an ontology in its own directory**, `data/ontology-<slug>-v<MAJOR>.<MINOR>/` (an ONTOLOGY_DIRECTORY), holding `ontology.owl.ttl`, its diagram files `ontology.owl.ttl.L<n>.json`, its UATs in `UAT/` and optionally reasoner checks in `reasoner/`. It is valid when `ontology.owl.ttl` parses and `UAT/` holds at least one `*.yaml`/`*.yml`. ONTOLOGY_DIRECTORIES stay committed, unregistered data (ADR-1022 point 1 otherwise unchanged).
2. Run **every UAT against the `ontology.owl.ttl` of its own directory**. The `# ontology:` header is dropped and no longer read.
3. **Block a commit** that touches an ONTOLOGY_DIRECTORY when the directory is invalid or one of its UATs fails offline (reasoner only, no key, no network), through a local hook in `.pre-commit-config.yaml` (`tools/ontology/uat-hook.mjs`). Only directories with staged changes are checked; CI's `pre-commit run --all-files` checks them all. The live (Claude) run stays on demand in `20_run_all_UAT.sh`.
4. Replace the per-spec UAT suites with **one generic `node:test` suite** that discovers every ONTOLOGY_DIRECTORY and runs its UATs and its `reasoner/` checks (offline-only golden files, and mutations: "remove this exact text, then these UAT items must fail"). It still starts the app's eval command as a child process (ADR-1022 point 3); only the hard-coded paths go.
5. Keep **one rule in one place**: the directory name pattern, validity and the staged-directory selection live in `tools/ontology/ontology-dirs.mjs`; the hook, the generic suite and `20_run_all_UAT.sh` (through that module's small command line) all use it.
6. Treat **version bumps as guidance**, documented in `data/README.md`: a change that makes a committed UAT fail is breaking and goes into `…-v<MAJOR+1>.0/`; a non-breaking change may bump MINOR by `git mv` of the directory.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Keep the flat folder, add the hook only | Smallest change | Versions, diagrams and UATs stay mixed; the header line and fixed paths stay | Does not give a self-contained version (idea) |
| Register each ONTOLOGY_DIRECTORY as a dataset with a contract | Fits ADR-0013 to the letter | No app writes it; a contract per hand-edited version is ceremony | Same reason as in ADR-1022 |
| Run the live Claude UAT in the hook | Checks the real acceptance step | Costs money on every commit; answers vary run to run (idea 0014) | Spec Q2: offline only |
| Check every ONTOLOGY_DIRECTORY on every commit | Simpler selection | Slower as versions accumulate; old versions block unrelated commits | Spec Q3: staged directories only |
| Freeze committed UAT files by tooling | Enforces the MAJOR rule | Blocks legitimate fixes to a UAT | Spec Q4: guidance only |
| Hook and script each implement discovery and validation (Node and bash) | No Node call from the script | The name rule and validity in two languages drift; bash cannot parse Turtle | One rule in one place |
| Keep the mutation and inference tests as test code in `tools/` | No new file format | Ties tooling to one ontology's content | Plan Q1/Q2: they belong to the directory |

## Consequences
- **Positive:** a version is one folder that can be copied, renamed or deleted as a unit. A new ontology with UATs is checked by the hook, `npm test` and CI with no new test code. A broken ontology cannot be committed without `--no-verify`, which rule 10 forbids.
- **Negative / trade-offs:** a commit touching an ONTOLOGY_DIRECTORY now runs its UATs twice locally: once in the new hook (targeted, with the breaking-change message) and once inside `js-ts-test-tools` (all directories). An offline run takes well under a second per UAT file, so this is accepted. Mutations pin exact Turtle text, so a hand edit can make one fail; its message says to update or delete it. The ACME v1–v3 files remain only in git history.
- **Follow-up:** `data/README.md` (layout, hook, script, version rules), `data/ontology-acme-analytical-platform-v4.0/UAT/README.md`, `tools/ontology/README.md`, root `CLAUDE.md` Conventions, app READMEs' example paths. No `components.json` change: ONTOLOGY_DIRECTORIES are not datasets and `tools/` is not a component.
