# Spec 0015 · One directory per ontology version, with its diagrams and UATs, gated on commit

- **Status:** implemented
- **Scope:** system
- **Idea:** [0015-ontology-as-directory](../../ideas/0015-ontology-as-directory.md)
- **Last updated:** 2026-12-05

## Problem
The ACME ontology lives in one flat folder, `data/ontology-acme-analytical-platform/`, that mixes three versions (`acme-analytical-platform-v1/v2/v3.owl.ttl`), their diagram files (`*.owl.ttl.L1–L4.json`) and one `UAT/` folder. Each UAT file has to say which ontology it tests (`# ontology: <file>`), and every tool, test and doc names a version-specific file name. Nothing stops a commit that breaks a UAT unless `npm test` happens to cover that file. The user who edits the ontology by hand wants each version to be a self-contained directory, wants its UATs to block a bad commit, and wants a simple way to run the UATs of one or several versions.

## Goals
- Every ontology version is one directory, `data/ontology-<slug>-v<MAJOR>.<MINOR>/` (an ONTOLOGY_DIRECTORY), holding `ontology.owl.ttl`, its diagram files and its UATs.
- A commit that changes an ONTOLOGY_DIRECTORY is blocked if any of its UATs fails the offline check.
- `20_run_all_UAT.sh` runs the UATs of all, of the named, or of picked ONTOLOGY_DIRECTORIES.
- The ACME ontology moves to this layout: only `v4.0` remains, and every tool, test and live doc follows.

## Non-goals
- Running the live (Claude) UAT in the pre-commit hook or in CI. It stays on demand.
- Enforcing the version rules by tooling (for example freezing committed UAT files, or detecting that a MAJOR bump was needed). They are documented guidance (idea Q4).
- Keeping v1, v2 or v3 of the ACME ontology as directories. They stay in git history only (idea Q11).
- Changing either app. Both already take any `.ttl` path; the diagram editor already saves `<file>.L<n>.json` beside the file.
- Making ONTOLOGY_DIRECTORIES registered datasets with contracts (ADR-1022 still applies: they are committed, unregistered data).
- The pass rule of the live UAT (idea 0014).

## Users and scenarios
1. As the ontology author, I edit `data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl` and its UATs and commit; the commit goes through only when every UAT of `v4.0` passes offline, so a broken ontology never lands.
2. As the ontology author, I make a change that makes an existing UAT fail for a good reason; the hook stops me and its message tells me this is a breaking change, so I create `…-v5.0/`, adapt the UATs there and commit.
3. As the ontology author, I make a non-breaking change I want to mark; I rename (`git mv`) `…-v4.0/` to `…-v4.1/`.
4. As the ontology author, I run `./20_run_all_UAT.sh --offline` (all directories), `./20_run_all_UAT.sh data/ontology-acme-analytical-platform-v4.0` (one, live), or `./20_run_all_UAT.sh --pick` and choose from a list.
5. As a maintainer, I add a new ontology directory with UATs and `npm test` and CI check it without any new test code.

## Functional requirements
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-1  | **ONTOLOGY_DIRECTORY.** A directory directly under `data/` whose name matches `ontology-<slug>-v<MAJOR>.<MINOR>` (`<slug>` kebab-case; `MAJOR`, `MINOR` non-negative integers) is an ONTOLOGY_DIRECTORY. Directories under `data/` whose names do not match (for example `ontology-example`) are not ONTOLOGY_DIRECTORIES and are ignored by everything in this spec. | must |
| FR-2  | **Validity.** An ONTOLOGY_DIRECTORY is valid when it contains `ontology.owl.ttl` that parses as Turtle, and at least one UAT file (`UAT/*.yaml` or `UAT/*.yml`). Diagram files `ontology.owl.ttl.L<n>.json`, a `reasoner/` folder (FR-16) and other files (for example `UAT/README.md`) are optional. An invalid directory fails the hook, the script and the generic test, with a message naming the directory and what is missing. | must |
| FR-3  | **UAT target.** Every UAT file in `<dir>/UAT/` runs against `<dir>/ontology.owl.ttl`. The `# ontology: <file>` header line is no longer read, and it is removed from the UAT files. The UAT file format is otherwise unchanged (the domain-ai-expert golden format, ADR-1022). | must |
| FR-4  | **Pre-commit hook.** A hook in `.pre-commit-config.yaml` finds every ONTOLOGY_DIRECTORY that has a staged file (added, changed or renamed into it), validates it (FR-2) and runs each of its UATs with the offline check (reasoner only, no API key, no network). It blocks the commit if a directory is invalid or any UAT item fails. Directories without staged changes are not checked. A directory deleted entirely by the commit is not checked. | must |
| FR-5  | **Hook message.** When the hook fails because a UAT fails, its message names the directory, the UAT file and the failing items, and says: if an existing UAT now fails because of a deliberate breaking change, create the next MAJOR version directory (`…-v<MAJOR+1>.0/`) and adapt the UATs there; it points to the layout documentation (FR-11). | must |
| FR-6  | **Script arguments.** `20_run_all_UAT.sh [--offline] [--pick] [ONTOLOGY_DIRECTORY …]`. With no directory and no `--pick`, it runs the UATs of every ONTOLOGY_DIRECTORY under `data/` (current behaviour). With one or more directories, it runs only theirs. The default mode stays live against Claude (`--pass-rate 100`); `--offline` switches to the offline check and combines with every other form. `--help` describes all of this. | must |
| FR-7  | **Pick.** `--pick` prints a numbered list of every ONTOLOGY_DIRECTORY under `data/` plus an "all" entry, reads one line, and accepts one or several numbers separated by spaces (or the "all" entry). An empty, out-of-range or non-numeric answer prints an error and exits with code 64 without running anything. `--pick` together with directory arguments is a usage error (64). | must |
| FR-8  | **Script validation and summary.** The script validates every selected directory (FR-2) before running it; an invalid directory or a directory argument that is not an ONTOLOGY_DIRECTORY counts as an error in the summary. The summary keeps today's form: per UAT file `PASSED`/`FAILED`/`ERROR`, passed, failed and total questions. Exit codes stay: 0 all passed, 1 a UAT failed, errored or a directory is invalid, 2 no `ANTHROPIC_API_KEY` (live), 64 bad usage. | must |
| FR-9  | **Generic test.** One `node:test` suite in `tools/ontology/` (part of `npm run test:tools`, so of `npm test` and the CI pre-commit job) finds every ONTOLOGY_DIRECTORY, checks it is valid, runs each UAT file offline through the app's eval command as a child process (ADR-1022), and runs its reasoner checks (FR-16). It replaces `uat-0010.test.mjs`, `uat-0011.test.mjs` and `uat-0013.test.mjs`. If there is no ONTOLOGY_DIRECTORY at all, the suite fails (committed data is expected, ADR-1022 point 4). | must |
| FR-10 | **Migration of ACME.** The ACME ontology lives only in `data/ontology-acme-analytical-platform-v4.0/` (`ontology.owl.ttl`, `ontology.owl.ttl.L1–L4.json`, `UAT/` with the three UAT files and a README, and `reasoner/` with the reasoner inference files of specs 0011 and 0013 and the three mutations of specs 0010, 0011 and 0013 that today live in `uat-0010/0011/0013.test.mjs`, idea plan-Q1/Q2). After the checks of FR-12 and the UATs pass on v4.0, the folder `data/ontology-acme-analytical-platform/` (v1, v2, v3, their diagrams, the old `UAT/`) is deleted in the same change. | must |
| FR-11 | **Documentation of the layout and the version rules.** `data/README.md` describes the ONTOLOGY_DIRECTORY (name, contents, validity), the hook, the script, and the version rules as guidance: a change that makes an already-committed UAT fail is a breaking change and goes into a new directory `…-v<MAJOR+1>.0/`; a non-breaking change may bump MINOR by renaming the directory in place (`git mv`), so normally there is one directory per MAJOR version. The UAT README moves to `v4.0/UAT/README.md` with paths and commands updated. | must |
| FR-12 | **Spec checks follow the move.** `check:departments`, `check:workload-budget` and `check:personal-engineer-budget` default to `data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl`, accept `--ontology <file>`, and keep `--v3 <file>` as an alias. Their tests pass on v4.0. | must |
| FR-13 | **Retired checks.** `tools/ontology/check-promotion-steps.mjs`, its test and the `check:promotion-steps` npm script, and `tools/ontology/acme-v5.test.mjs` are removed (they read git-ignored files of the old layout). Specs 0005 and 0006 get a note that these checks were retired by spec 0015. | must |
| FR-14 | **No stale references.** No tracked file outside history-only places (`docs/sessions/`, idea Q&A logs, specs/plans/tasks of earlier specs, accepted ADRs) refers to `data/ontology-acme-analytical-platform/`. Live docs (root `CLAUDE.md` conventions, app READMEs, `tools/ontology/README.md`, `data/README.md`) use the new paths. | must |
| FR-15 | **Decision record.** The layout, the header removal, the hook and the `reasoner/` folder are recorded in a root ADR that amends ADR-1022 (UAT location and how a UAT finds its ontology). | must |
| FR-16 | **Reasoner checks** (added at plan, idea plan-Q1/Q2). An ONTOLOGY_DIRECTORY may have a `reasoner/` folder. Every `reasoner/*.yaml` or `*.yml` file other than `mutations.yaml` is a golden file in the UAT format that runs **offline only** against `ontology.owl.ttl`. `reasoner/mutations.yaml` is a list of mutations, each with `id`, `uat` (a UAT file of the directory, relative to it), `remove` (one or more exact texts, each of which must occur exactly once in `ontology.owl.ttl`) and `mustFail` (item ids of that UAT). The generic suite (FR-9) runs both: each golden file must pass offline; for each mutation it removes the texts from a temporary copy of the ontology, runs the UAT offline on it and expects every `mustFail` item to FAIL. A text that does not occur exactly once fails the mutation with a message naming it and saying to update or delete the mutation. An unparsable reasoner file fails the suite. The pre-commit UAT hook (FR-4) and `20_run_all_UAT.sh` do not run reasoner checks, and they are never run live. | must |

## Apps and shared data affected
- **Apps:** no code change. `ontology-diagram-editor` and `domain-ai-expert` are run with the new path (`npm start data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl`); only their READMEs' example paths change. The domain-ai-expert eval command (`--offline`, `--golden`, `--ontology`) is used as is; its options stay the interface repo tooling relies on (ADR-1022).
- **Data:** `data/ontology-acme-analytical-platform/` is removed; `data/ontology-acme-analytical-platform-v4.0/` is committed. Neither is a registered dataset; no contract changes; no `components.json` change.
- **Repo tooling:** `.pre-commit-config.yaml` (new hook), `20_run_all_UAT.sh`, `tools/ontology/` (generic UAT test, check defaults, retired checks), `package.json` scripts.
- **Libraries, base env:** none.

## Non-functional requirements
- **Cost:** the hook, `npm test` and CI never call Claude. Only the script's live mode does, on demand.
- **Speed:** the hook checks only staged ONTOLOGY_DIRECTORIES; for v4.0 (3 UAT files) it finishes within the per-test timeout already used for the offline UAT suites.
- **Portability:** the script runs with the bash shipped on macOS (3.2) and in CI (Linux), and passes shellcheck.

## Acceptance criteria
- [ ] AC-1 (FR-1): Given `data/` with `ontology-acme-analytical-platform-v4.0/`, `ontology-example/` and a fixture `ontology-foo/` (no version), when directories are discovered, then only `…-v4.0` is listed. Names `ontology-a-v1.0` and `ontology-a-b-v12.3` match; `ontology-a-v1`, `ontology-a-1.0`, `Ontology-a-v1.0` do not (unit test of the matcher).
- [ ] AC-2 (FR-2): Given a fixture directory without `ontology.owl.ttl`, one with an unparsable `ontology.owl.ttl`, and one without UAT files, when validated, then each is reported invalid with the missing or broken item named; a directory with `ontology.owl.ttl` and one UAT file but no `L*.json` is valid (test).
- [ ] AC-3 (FR-3): Given a UAT file without a `# ontology:` line in `v4.0/UAT/`, when it runs, then it runs against `v4.0/ontology.owl.ttl`; and no UAT file under `data/*/UAT/` contains a `# ontology:` line (test/grep).
- [ ] AC-4 (FR-4): Given a staged change to `v4.0/ontology.owl.ttl` that breaks one UAT item, when `git commit` runs, then the hook fails and the commit is not made; after reverting the change, the commit succeeds. Given a staged change only outside any ONTOLOGY_DIRECTORY, the hook does not run any UAT (manual check recorded in the plan, plus a test of the staged-directory selection with given file lists).
- [ ] AC-5 (FR-4): Given the hook entry in `.pre-commit-config.yaml`, then it runs the offline check only (no `ANTHROPIC_API_KEY` needed: it passes with the key unset) (test of the hook command with the env cleared).
- [ ] AC-6 (FR-5): Given a failing UAT item, when the hook fails, then its output contains the directory, the UAT file, the failing item id, the words "breaking change" and "v<MAJOR+1>.0", and the path `data/README.md` (test).
- [ ] AC-7 (FR-6): `./20_run_all_UAT.sh --offline` runs every UAT of every ONTOLOGY_DIRECTORY and exits 0 on the committed data; `./20_run_all_UAT.sh --offline data/ontology-acme-analytical-platform-v4.0` runs only that directory's UATs; `--help` lists `--offline`, `--pick` and directory arguments (tool test running the script).
- [ ] AC-8 (FR-7): With `--pick --offline` and input `1`, the script runs the first listed directory; with input of the "all" entry it runs all; with input `x`, `0`, an out-of-range number or an empty line it exits 64 and runs nothing; `--pick <dir>` exits 64 (tool test feeding stdin).
- [ ] AC-9 (FR-8): Given a directory argument that does not exist, is not an ONTOLOGY_DIRECTORY, or is invalid, the summary shows `ERROR` for it and the exit code is 1; with live mode and no key, exit code 2 (tool test with fixtures, key unset).
- [ ] AC-10 (FR-9): `npm run test:tools` runs the generic UAT suite over every ONTOLOGY_DIRECTORY and passes on the committed data; `uat-0010/0011/0013.test.mjs` no longer exist; with a fixture data root containing no ONTOLOGY_DIRECTORY, the discovery reports failure (test).
- [ ] AC-11 (FR-10): `data/ontology-acme-analytical-platform/` does not exist in the tree; `data/ontology-acme-analytical-platform-v4.0/` contains `ontology.owl.ttl`, `ontology.owl.ttl.L1.json`–`L4.json`, and `UAT/` with the three UAT files (file-existence test).
- [ ] AC-12 (FR-11): `data/README.md` has a section on ONTOLOGY_DIRECTORIES naming the name pattern, required contents, the hook, `20_run_all_UAT.sh` with `--offline`/`--pick`, and both version rules (MAJOR for a failing committed UAT, MINOR by `git mv`); `v4.0/UAT/README.md` exists and refers to no old path (review checklist + grep).
- [ ] AC-13 (FR-12): `npm run check:departments`, `check:workload-budget` and `check:personal-engineer-budget` with no arguments check `v4.0/ontology.owl.ttl` and exit 0; each accepts `--ontology <file>` and `--v3 <file>` with the same effect (existing tests updated, plus one test per check for the flag).
- [ ] AC-14 (FR-13): `check-promotion-steps.mjs`, `check-promotion-steps.test.mjs`, `acme-v5.test.mjs` and the `check:promotion-steps` npm script no longer exist; specs 0005 and 0006 carry a retirement note naming spec 0015 (grep).
- [ ] AC-15 (FR-14): `git grep "data/ontology-acme-analytical-platform/"` outside `docs/sessions/`, `docs/ideas/`, earlier specs' folders and accepted ADRs returns nothing (test).
- [ ] AC-16 (FR-15): A root ADR exists, is listed in the ADR index, and names ADR-1022 as amended (review).
- [ ] AC-18 (FR-16): `npm run test:tools` runs the reasoner golden files and the mutations of every ONTOLOGY_DIRECTORY and passes on the committed data (v4.0 has the inference files of 0011 and 0013 and the mutations 0010 S1, 0011 S4, 0013 S4); with a fixture mutation whose text does not occur in the ontology, the run reports that mutation failed, naming it and the words "update or delete"; with a fixture mutation whose removal leaves its `mustFail` item passing, the run reports it failed; the hook and the script run no file under `reasoner/` (test).
- [ ] AC-17 (all): `pre-commit run --all-files` passes (CI's pre-commit job runs every hook, including the new one, over all ONTOLOGY_DIRECTORIES).

## Edge cases and failure modes
- **Rename for a MINOR bump** (`git mv …-v4.0 …-v4.1`): the files are staged under `v4.1`, so `v4.1` is checked; `v4.0` no longer exists and is not checked.
- **Two directories of the same ontology and MAJOR** (for example `v4.0` and `v4.1` both present): allowed; both are checked. The one-per-MAJOR rule is guidance only.
- **A new MAJOR directory copied from the previous one**: both are valid and both are checked; the old one keeps passing its own UATs.
- **A staged deletion of a single UAT file** in a directory that still has others: the directory is checked with its remaining UATs; deleting the last one makes it invalid.
- **`UAT/README.md` or other non-YAML files in `UAT/`**: ignored as UAT files.
- **A `# ontology:` line left in a UAT file**: ignored (treated as a comment); AC-3 keeps the committed files clean.
- **`node_modules` missing**: the existing `js-ts-tools` hook stops the commit with `npm ci` first; the script keeps installing on first run as today.
- **`--pick` without a terminal** (stdin closed or empty): treated as an empty answer, exit 64.
- **Partially staged files**: the hook checks the working-tree files of the selected directories (pre-commit stashes unstaged changes before hooks run).

## Open questions
- None.
