# Plan 0015 · One directory per ontology version, with its diagrams and UATs, gated on commit

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-05

## Approach
All the work is repo tooling and data. No app code changes. Decisions are recorded in root [ADR-1024](../../architecture/adr/1024-one-directory-per-ontology-version-gated-by-its-uats.md), which amends ADR-1022.

**One rule in one place.** A new module, `tools/ontology/ontology-dirs.mjs`, is the only code that knows the ONTOLOGY_DIRECTORY layout. It holds the name pattern (FR-1), discovery, validity (FR-2), the UAT and reasoner file lists, and which directories a set of staged files touches (FR-4). Three things use it:

1. **The pre-commit hook** `tools/ontology/uat-hook.mjs` (FR-4, FR-5). It imports the module.
2. **The generic suite** `tools/ontology/ontology-uat.test.mjs` (FR-9, FR-16). It imports the module.
3. **`20_run_all_UAT.sh`** (FR-6 – FR-8). It calls the module's small command line, `node tools/ontology/ontology-dirs.mjs list` and `… validate <dir>…`. Bash cannot parse Turtle, so validity has to come from Node anyway. Calling the module means the name rule is never written twice.

Everything that runs a UAT still starts the domain-ai-expert eval command as a child process, through `uat-offline.mjs` (ADR-1022 point 3). That file loses its ACME constants, and its `runOffline({ golden, ontology })` gets a `failedItems(out)` helper that reads the `FAIL <id>` lines.

**Reasoner checks (FR-16, idea plan-Q1/Q2).** The ACME-specific parts of `uat-0010/0011/0013.test.mjs` worth keeping become data in `v4.0/reasoner/`:
- `inferences-0011.yaml`: I1–I3 of today's `uat-0011.test.mjs`.
- `inferences-0013.yaml`: I1–I8 of today's `uat-0013.test.mjs`.
- `mutations.yaml`: three mutations:
  - `M1-0010-no-disjoint`: removes both `owl:AllDisjointClasses` blocks; `S1-platform-team-is-product-team` of `uat-0010` must fail.
  - `M2-0011-no-all-values-from`: removes the `allValuesFrom :ProductDepartment` line on `:WorkloadBudget`; `S4-platform-department-workload-budget` of `uat-0011` must fail.
  - `M3-0013-no-funded-team`: removes `:FundedPlatformResource rdfs:subClassOf :TeamPlatformResource .`; `S4-personal-resource-promoted` of `uat-0013` must fail.

The wording pins (topic words, statement texts, the header line, the README live command) are dropped, so the user can edit UATs by hand. So is "fails and names a missing UAT file": that tests the app's eval command, not the data, and the generic suite's invalid-directory tests cover the tooling side. A small module, `tools/ontology/reasoner-checks.mjs`, reads `mutations.yaml`, applies a mutation to the ontology text and runs a directory's reasoner checks. It returns one result per check, so tests can run it on fixtures.

**The hook** is a local hook in the existing js-ts block of `.pre-commit-config.yaml`, after `js-ts-tools` (it needs `node_modules`) and before `js-ts-test-tools`:

```yaml
      - id: ontology-uat
        name: ontology UATs of staged ONTOLOGY_DIRECTORIES (offline, spec 0015)
        entry: node tools/ontology/uat-hook.mjs
        language: system
        files: ^data/ontology-[a-z0-9-]+-v[0-9]+\.[0-9]+/
        pass_filenames: true
        always_run: true      # also runs when the commit only deletes files (pre-commit passes no deleted files)
        require_serial: true  # one process sees every staged file
```

pre-commit passes the staged added, changed and renamed files that match `files`. It passes none in a commit that only deletes files, which is why `always_run` is set. The hook adds the staged deletions itself (`git diff --cached --name-only --diff-filter=D`) and maps every path to its ONTOLOGY_DIRECTORY with `selectStagedDirs`. It drops directories that no longer exist (a whole directory deleted, or the old name after a `git mv`) and paths outside ONTOLOGY_DIRECTORIES. The `files` regex is only a coarse pre-filter; the module's pattern decides. Under `pre-commit run --all-files` (CI, AC-17) every file is passed, so every directory is checked. With nothing selected, the hook exits 0 in milliseconds.

For each selected directory the hook validates it, then runs each UAT offline against `<dir>/ontology.owl.ttl`. It runs with a minimal environment (`PATH`, `HOME`), as `runOffline` already does, so a key in the shell can never matter. On failure it prints, for each failing UAT file, the directory, the file and the `FAIL` item ids, then this message:

```
ontology-uat: data/ontology-acme-analytical-platform-v4.0: UAT/uat-0010-departments-and-lab-budget.yaml failed: S1-platform-team-is-product-team
If an existing UAT now fails because of a deliberate breaking change, do not edit it here: create the next MAJOR
version directory data/ontology-acme-analytical-platform-v5.0/ (copy this one), adapt the UATs there and commit
that. See "Ontology directories" in data/README.md.
```

Locally, a commit touching `data/` also runs `js-ts-test-tools`, which runs the generic suite over every directory. That is a second, untargeted UAT run, accepted in ADR-1024: an offline run takes about 0.3 s per UAT file (measured on v4.0, `uat-0011`, 11 items).

**The script** keeps its shape, exit codes and summary. Changes:
- Arguments are parsed in a loop: `--offline`, `--pick`, `-h|--help`, any other `-*` is 64, anything else is a directory.
- Directories come from the arguments, from `--pick` or from `ontology-dirs.mjs list`.
- Each directory is validated first. An invalid one, or a non-ONTOLOGY_DIRECTORY argument, gets an `ERROR <dir> (<problem>)` summary line and counts as failed.
- Then each `UAT/*.y{a,}ml` runs with `--ontology <dir>/ontology.owl.ttl`. The header sed goes.
- The script stays bash 3.2-safe: no `mapfile`, no `${x,,}`, arrays filled with `while read`, and numbers checked with `case`.

`--pick` prints `1) <dir>` … `N) <dir>` and `N+1) all`, then reads one line. It accepts space-separated numbers in `1..N+1`, dropping duplicates. An empty line, EOF, a non-number, `0` or a number above `N+1` gives exit 64.

**The checks follow the move (FR-12).** In `acme-check.mjs`:
- `V3_DEFAULT` becomes `ONTOLOGY_DEFAULT = data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl`.
- The argument parser accepts `--ontology <file>` and `--v3 <file>` as an alias. Giving both is a usage error (exit 2).
- The summary reads `(ontology: <file>)`.
- The three check tests point at v4.0 and each gets one test showing that `--ontology` and `--v3` give the same result on an altered copy.

**Retirement (FR-13).** Delete `check-promotion-steps.mjs` and its test, `acme-v5.test.mjs` and the npm script. After that, only `loadTurtle` and `readList` of `turtle.mjs` are imported (by `acme-check.mjs`), so the unused exports (`sha256`, `hasBlankNode`, `signature`, …) go too, together with any tests of them.

**Migration order (FR-10).** Build and test everything on `v4.0` while the old folder still exists. It is ignored, because its name does not match the pattern. Delete `data/ontology-acme-analytical-platform/` only once `npm test` passes on v4.0. Then add the layout test (AC-3, AC-11, AC-14, AC-15), which needs the old folder to be gone.

## Alternatives considered
- **Discovery and validation written separately in bash (script) and Node (hook, suite).** No Node call from the script, but the name rule lives in two languages and bash cannot check that Turtle parses. Not chosen: one rule in one place.
- **The hook runs `npm run test:tools` on staged data.** No new hook code, but it checks every directory, gives no targeted "breaking change" message (FR-5), and runs every tool test. Not chosen.
- **The hook without `always_run`, taking only pre-commit's file list.** Simpler, but a commit that only deletes a UAT file would not be checked (spec edge case). Not chosen.
- **A data-root env variable (`ONTOLOGY_DATA_DIR`) as a test seam for the script and hook.** It would add a variable used only by tests. Instead, the tests build a temporary repo root: a copy of the script, a `data/` folder with fixtures, and symlinks to `apps/`, `tools/` and `node_modules/`. The script `cd`s to its own folder, and `ontology-dirs.mjs` and the hook use the working directory as the root. Not chosen.
- **Keep the mutation and inference tests as code** (in the check tests, or in a new ACME test file). The user chose data in the directory (idea plan-Q1/Q2).

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `tools/ontology/ontology-dirs.mjs` | new | Knows the ONTOLOGY_DIRECTORY layout: name pattern, discovery, validity, UAT/reasoner file lists, staged-directory selection; CLI `list` / `validate` |
| `tools/ontology/ontology-dirs.test.mjs` | new | AC-1, AC-2, AC-4 (selection), AC-10 (empty root) |
| `tools/ontology/uat-offline.mjs` | changed | Runs the eval command offline with a minimal env; `failedItems`. ACME constants removed |
| `tools/ontology/reasoner-checks.mjs` | new | Runs one directory's `reasoner/` checks (golden files, mutations) |
| `tools/ontology/reasoner-checks.test.mjs` | new | AC-18 fixture cases |
| `tools/ontology/ontology-uat.test.mjs` | new | The generic suite: every ONTOLOGY_DIRECTORY valid, every UAT and reasoner check passes offline (AC-10, AC-18, AC-3 run part) |
| `tools/ontology/uat-hook.mjs` | new | The pre-commit hook's command line |
| `tools/ontology/uat-hook.test.mjs` | new | AC-4 (selection through the CLI in a temporary git repo), AC-5, AC-6 |
| `tools/ontology/run-all-uat.test.mjs` | new | AC-7, AC-8, AC-9 (runs the script) |
| `tools/ontology/layout-0015.test.mjs` | new | AC-3 (no header), AC-11, AC-12 (README keywords), AC-14, AC-15 (`git grep`) |
| `tools/ontology/fixtures/ontology-dirs/ontology-mini-v1.0/` | new | A tiny valid directory: `ontology.owl.ttl`, `UAT/uat-mini.yaml` (no header), `reasoner/inferences.yaml`, `reasoner/mutations.yaml`. Tests copy it into temporary `data/` roots and make invalid variants there |
| `tools/ontology/uat-0010.test.mjs`, `uat-0011.test.mjs`, `uat-0013.test.mjs` | deleted | Replaced by the generic suite and `v4.0/reasoner/` |
| `tools/ontology/check-promotion-steps.mjs`, `check-promotion-steps.test.mjs`, `acme-v5.test.mjs` | deleted | FR-13 |
| `tools/ontology/turtle.mjs` | changed | Only `loadTurtle`, `readList` remain |
| `tools/ontology/acme-check.mjs` | changed | Default v4.0, `--ontology` / `--v3` |
| `tools/ontology/check-*.mjs`, `check-*.test.mjs` | changed | Header comments; tests on v4.0, plus one flag test each |
| `tools/ontology/README.md` | changed | New modules and tests, retired ones gone, new paths |
| `tools/quality/gate.test.mjs` | changed | Example path in the `js-ts-test-tools` test becomes the v4.0 UAT README |
| `.pre-commit-config.yaml` | changed | `ontology-uat` hook |
| `20_run_all_UAT.sh` | changed | FR-6 – FR-8 |
| `package.json` | changed | `check:promotion-steps` removed |
| `data/ontology-acme-analytical-platform-v4.0/UAT/*.yaml` | changed | Header line removed; the comment "run against acme-analytical-platform-v3.owl.ttl" becomes "run against ../ontology.owl.ttl" |
| `data/ontology-acme-analytical-platform-v4.0/UAT/README.md` | new (moved) | Paths, commands and table updated; offline and live commands use v4.0 |
| `data/ontology-acme-analytical-platform-v4.0/reasoner/` | new | `inferences-0011.yaml`, `inferences-0013.yaml`, `mutations.yaml` |
| `data/ontology-acme-analytical-platform/` | deleted | FR-10 |
| `data/README.md` | changed | Section "Ontology directories" (FR-11) |
| `CLAUDE.md` | changed | Conventions: check commands (`--ontology`), `20_run_all_UAT.sh` options, UAT README path, `check:promotion-steps` line removed |
| `apps/domain-ai-expert/README.md`, `apps/ontology-diagram-editor/README.md` | changed | Example paths to v4.0 |
| `apps/ontology-diagram-editor/test/unit/reader/has-value.test.ts` | changed (comment only) | The comment naming the old folder now names ACME v3 in git history. No behaviour change. It is needed for AC-15 |
| `docs/specs/0005-environment-promotion-steps/spec.md`, `apps/ontology-diagram-editor/docs/specs/0006-draw-containers-from-annotation/spec.md` | changed | Dated retirement note naming spec 0015 |
| `docs/architecture/adr/1024-…md`, `docs/architecture/adr/README.md` | new / changed | ADR-1024 and its index row |

## Data and interfaces
**Name pattern (FR-1):** `^ontology-[a-z0-9]+(-[a-z0-9]+)*-v(\d+)\.(\d+)$`, applied to the base name of a directory whose parent is `<root>/data`. Discovery lists them sorted by slug, then MAJOR and MINOR as numbers (so `v10.0` comes after `v9.0`), as `data/<name>` paths relative to the root.

**`ontology-dirs.mjs` exports:**
- `isOntologyDirName(name) → boolean`
- `listOntologyDirs(root) → string[]`
- `validateOntologyDir(root, dir) → string[]`: the problems, empty when valid. Possible problems are "not an ONTOLOGY_DIRECTORY (…)", "missing ontology.owl.ttl", "ontology.owl.ttl does not parse: <N3 message with line>" and "no UAT file in UAT/ (*.yaml, *.yml)".
- `uatFiles(dir)`
- `reasonerFiles(dir) → { golden: string[], mutations: string | null }`
- `selectStagedDirs({ root, staged, deleted }) → string[]`

The command line, run from the root:
- `list` prints one directory per line and exits 0, even with none.
- `validate <dir>…` prints `<dir>: <problem>` lines and exits 1 if any directory is invalid.

The generic suite fails with "no ONTOLOGY_DIRECTORY under data/" when `listOntologyDirs` is empty.

**`reasoner/mutations.yaml` (FR-16):**

```yaml
- id: M1-0010-no-disjoint            # unique
  uat: UAT/uat-0010-departments-and-lab-budget.yaml
  remove:                            # one or more exact texts; each must occur exactly once
    - "[] a owl:AllDisjointClasses ;\n    owl:members ( :ProductTeam :PlatformTeam ) ."
    - "[] a owl:AllDisjointClasses ;\n    owl:members ( :PlatformDepartment :ProductDepartment ) ."
  mustFail: [S1-platform-team-is-product-team]
```

It is parsed with `yaml` (a root devDependency). Each mutation gives one result:
- Ok when the eval command exits 1 and prints a `FAIL <id>` line for every `mustFail` id.
- Otherwise a failure, with one of these messages:
  - `<dir> mutation M1-…: text 2 of remove occurs 0 times in ontology.owl.ttl (expected once); update or delete this mutation`
  - `<dir> mutation M1-…: S1-… still passes without the removed text`
  - `<dir> reasoner/mutations.yaml: <parse error>`

**`20_run_all_UAT.sh`:** `[--offline] [--pick] [ONTOLOGY_DIRECTORY …]`.
- Exit codes: 0 everything passed; 1 a UAT failed or errored, or a directory is invalid; 2 no key (live); 64 bad usage, a bad pick, or `--pick` together with directory arguments.
- An argument may be written with or without a trailing `/`.

**Hook output:** described in Approach. Exit codes: 0, or 1 on any invalid directory or failing UAT.

## Architecture impact
- **System level:** no app, library or dataset is added. There are no new `reads`, `writes` or `mayDependOn` edges, no contract change and no base environment variable. ONTOLOGY_DIRECTORIES stay committed, unregistered data (ADR-1022). `components.json` is unchanged, and `tools/monorepo/system-map.sh --check` must still pass.
- **App level:** none. The apps are called with new paths only. The comment in `has-value.test.ts` is the one line touched under `apps/` outside the READMEs.
- **Components added/changed:** `tools/` is not a component. Inside `tools/ontology/`, the dependencies point one way:

```mermaid
flowchart LR
  hook[uat-hook.mjs] --> dirs[ontology-dirs.mjs]
  hook --> offline[uat-offline.mjs]
  suite[ontology-uat.test.mjs] --> dirs
  suite --> offline
  suite --> rc[reasoner-checks.mjs]
  rc --> offline
  rc --> dirs
  script[20_run_all_UAT.sh] -. CLI .-> dirs
  script -. child process .-> eval[(domain-ai-expert eval)]
  offline -. child process .-> eval
  dirs --> turtle[turtle.mjs]
```

  `ontology-dirs.mjs` uses `loadTurtle` for validity. Nothing in `tools/` imports app code; `lint:deps` keeps checking this.
- **ADRs:** root [ADR-1024](../../architecture/adr/1024-one-directory-per-ontology-version-gated-by-its-uats.md), which amends ADR-1022 (accepted with this plan, 2026-12-05).
- **App environment variables:** none.
- **New languages:** none. JavaScript and bash are already gated.

## Verification map
| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1  | `ontology-dirs.test.mjs` › "matches ontology-a-v1.0 and ontology-a-b-v12.3, not ontology-a-v1, ontology-a-1.0, Ontology-a-v1.0"; › "lists only …-v4.0 next to ontology-example and ontology-foo" (temporary root) |
| AC-2  | `ontology-dirs.test.mjs` › "reports missing ontology.owl.ttl" / "reports an unparsable ontology.owl.ttl with its line" / "reports no UAT file" / "is valid without L*.json" (variants of the mini fixture in a temporary root) |
| AC-3  | `uat-hook.test.mjs` and `ontology-uat.test.mjs`: the UATs of the mini fixture and of v4.0 have no header and pass against their own `ontology.owl.ttl`. `layout-0015.test.mjs` › "no UAT file under data/*/UAT/ has a '# ontology:' line" |
| AC-4  | `ontology-dirs.test.mjs` › `selectStagedDirs` cases: a changed file in v4.0 → v4.0; only `README.md` → none; `data/ontology-example/x` → none; a rename v4.0→v4.1 → v4.1 only; one UAT deleted from a directory that still exists → that directory; a whole directory deleted → none. `uat-hook.test.mjs` › "selects nothing and exits 0 when no ONTOLOGY_DIRECTORY file is staged" (temporary git repo). **Manual check (T12):** on the feature branch, stage a removal of both `AllDisjointClasses` blocks of mutation M1 in v4.0, run `git commit -m probe` → blocked with the FR-5 message. Put the file back (from a copy while v4.0 is not yet in `HEAD`), stage a harmless edit to `data/ontology-acme-analytical-platform-v4.0/UAT/README.md`, run `git commit -m probe` → succeeds. Then `git reset --soft HEAD~1`. The result is recorded in `tasks.md`. _Corrected at implement (2026-12-05): the plan first said to remove only the ProductTeam/PlatformTeam block, but no UAT item depends on it alone (S1 is still refuted through the department disjointness), so the hook rightly passed; M1 removes both blocks for the same reason._ |
| AC-5  | `uat-hook.test.mjs` › "the ontology-uat entry of .pre-commit-config.yaml passes on v4.0 with only PATH and HOME set". It reads `entry` from the config, runs it with the v4.0 files and an environment without `ANTHROPIC_API_KEY`, and expects exit 0 |
| AC-6  | `uat-hook.test.mjs` › "names the directory, UAT file, failing item, 'breaking change', 'v2.0' and data/README.md". It uses the mini fixture as `data/ontology-mini-v1.0/` in a temporary git repo, with the axiom S1 depends on removed |
| AC-7  | `run-all-uat.test.mjs` › "--offline runs every UAT of every directory and exits 0" (real repo). › "--offline <v4.0> runs only that directory". › "--help lists --offline, --pick and directories" |
| AC-8  | `run-all-uat.test.mjs`, in a temporary root with `ontology-mini-v1.0` and `ontology-mini-v2.0`: stdin `1` → only v1.0 runs. stdin `3` (all) → both run. `x`, `0`, `4` or an empty line → exit 64 and no `===` UAT line. `--pick data/ontology-mini-v1.0` → 64 |
| AC-9  | `run-all-uat.test.mjs`: a missing directory, `tools/ontology/fixtures` (not an ONTOLOGY_DIRECTORY) and an invalid `data/ontology-mini-v3.0` (no UAT) each give an `ERROR` summary line and exit 1 with `--offline`. Live mode with `ANTHROPIC_API_KEY=""` (which `with-env.sh` never overwrites, so no call to Claude is possible) → exit 2 |
| AC-10 | `ontology-uat.test.mjs` runs in `npm run test:tools` and passes. `layout-0015.test.mjs` › "uat-0010/0011/0013.test.mjs are gone". `ontology-dirs.test.mjs` › "an empty data root lists no directory, and requireOntologyDirs throws 'no ONTOLOGY_DIRECTORY'" |
| AC-11 | `layout-0015.test.mjs` › "the old ACME folder is gone; v4.0 has ontology.owl.ttl, L1–L4.json and the three UAT files" |
| AC-12 | `layout-0015.test.mjs` › "data/README.md describes ONTOLOGY_DIRECTORIES": the name pattern, `ontology.owl.ttl`, `UAT/`, `reasoner/`, the hook id, `20_run_all_UAT.sh`, `--offline`, `--pick`, `v<MAJOR+1>.0`, `git mv`. AC-15's grep covers old paths in `v4.0/UAT/README.md`. The prose is checked by review |
| AC-13 | `check-departments.test.mjs`, `check-workload-budget.test.mjs`, `check-personal-engineer-budget.test.mjs`: "passes on v4.0 with no arguments"; the existing altered-copy cases on v4.0; a new "--ontology and --v3 give the same result". Also `npm run check:departments`, `check:workload-budget`, `check:personal-engineer-budget` → exit 0 |
| AC-14 | `layout-0015.test.mjs` › "retired checks are gone" (files, the `package.json` script) and "specs 0005 and 0006 note the retirement by spec 0015" |
| AC-15 | `layout-0015.test.mjs` › "`git grep` finds the old folder path only in history-only places". Excluded: `docs/sessions/`, `docs/ideas/`, `docs/specs/`, `apps/*/docs/specs/` and `docs/architecture/adr/`. Spec 0015 and ADR-1024 describe the removal, so they mention the old path too. The needle is built from two strings, so the test does not match itself |
| AC-16 | Review: ADR-1024 exists, is accepted, has an index row and says it amends ADR-1022 |
| AC-17 | `pre-commit run --all-files` locally, then CI's "Pre-commit hooks (all files)" job on the PR |
| AC-18 | `ontology-uat.test.mjs` (v4.0: the inference files of 0011/0013 and mutations M1–M3 pass). `reasoner-checks.test.mjs`: a mutation with absent text → a failure naming it and "update or delete"; a mutation whose removal leaves its item passing → a failure; an unparsable `mutations.yaml` → a failure. `uat-hook.test.mjs` and `run-all-uat.test.mjs`: with a broken file in `reasoner/` of the fixture, the hook and the script still pass (they run no reasoner file) |

## Risks and mitigations
- **The mutation texts drift with hand edits** → a clear message ("update or delete this mutation"); mutations are few and optional.
- **Script tests could call Claude** if a key is in `.env` → every live-mode test sets `ANTHROPIC_API_KEY=""`, which `with-env.sh` keeps (process env wins). Only AC-9 uses live mode.
- **Symlinked temporary roots behave differently on Linux CI** → Node resolves real paths for modules, so `node_modules` is found from the real repo. `with-env.sh` computes its root logically, so it is the temporary root; no `.env` lives there. The tests run in the CI pre-commit job too.
- **`always_run` adds a Node start to every commit** → about 50 ms; it exits at once when nothing is selected.
- **The layout test pins `v4.0`** (AC-11). When the ACME ontology moves to v5.0, that test, the check defaults and the README change in the same commit. This is noted in `tools/ontology/README.md`.
- **The generic suite runs twice locally** (the hook and `js-ts-test-tools`) → accepted in ADR-1024 because the runs are fast.

## Out of scope for this plan
- The live UAT in hook or CI, freezing UATs, enforcing MAJOR bumps (spec non-goals).
- Moving the app fixtures (`acme-v2/v3.owl.ttl` copies under `apps/*/test/fixtures/`): they are deliberately decoupled from `data/`.
- Renaming the `acme-v3-subjects-*.json` baseline fixtures (historical names, still correct content).
