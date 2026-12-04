# Spec 0012 · One green, enforced quality gate: the CI pre-commit job runs every js-ts check

- **Status:** implemented
- **Scope:** system
- **Idea:** [0012-fix-ci-pre-commit-job](../../ideas/0012-fix-ci-pre-commit-job.md)
- **Last updated:** 2026-12-04 (AC-10 corrected, idea Q15; FR-6 wording, idea Q16; FR-6 timeouts widened, idea Q17)

## Problem
`main` has had red CI since 2026-12-03, and nothing stops a red change from reaching it:
- The CI job **Pre-commit hooks (all files)** runs every hook in `.pre-commit-config.yaml` but never installs the Node dependencies, so the js-ts hooks fail with `command not found` (exit 127).
- The same checks run a second time in `quality.yml` (job **js-ts gate**), which installs them, but fails on speed tests with fixed time limits that GitHub runners sometimes miss, and on an unhandled `window is not defined` error from a domain-ai-expert UI test. Because the root `test` script chains `npm test --workspaces && npm run test:tools`, a workspace failure also means the ontology checks and the offline UAT never run, and the dependency audit step after them is skipped.
- Locally, a missing or outdated `node_modules` shows up only as `command not found`. The Claude lint hook passes silently when ESLint is missing, and fails on files outside the repo.
- Branch protection is not applied, so red checks block nothing. A Dependabot PR (TypeScript 7) fails `npm ci` because `typescript-eslint` does not accept TypeScript 7 yet.

The template (`sdd-template-for-monorepo-with-claude`, ADR-0019 and ADR-0020) now defines one gate for every language. This repo pulled that in with `copier update`, but its js-ts part still has to be wired up.

## Goals
- One definition of the gate, `.pre-commit-config.yaml`, which runs the same way locally and in CI (ADR-0019).
- CI on `main` and on PRs is green, and stays green unless a real check fails.
- A failing gate blocks the merge into `main`.
- A missing tool fails loudly, with the command that fixes it.

## Non-goals
- Making the auto-layout or the detail-level re-render faster. The speed requirements of the apps stay as they are.
- New checks, or changing lint, complexity or boundary thresholds.
- Moving the gate out of `security.yml`, or splitting it into per-language jobs.
- The UAT runs against Claude (live); only the offline UAT is part of the gate.

## Users and scenarios
1. As the maintainer, I want a PR to show one red check exactly when a real problem exists, so I can trust it and merge only green PRs.
2. As the maintainer committing on a machine where `npm ci` was not run (or is out of date), I want the commit to stop with "run `npm ci`", not with `eslint: not found`.
3. As Claude editing a js-ts file without the tools installed, I want the lint hook to stop me and say what to install, instead of passing silently.
4. As the maintainer, I want the ontology checks and the offline UAT to report their result even when an app's unit test fails.

## Functional requirements
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-1  | The CI job **Pre-commit hooks (all files)** sets up Node (the version used today, with the npm cache) and installs the locked dependencies without install scripts before it runs the hooks. Only `gitleaks-system` stays in its `SKIP` list. | must |
| FR-2  | `quality.yml` is removed. Every check it ran (ESLint, dependency-cruiser, type check, unit tests, dependency audit) runs as a pre-commit hook. | must |
| FR-3  | The first js-ts pre-commit hook, `js-ts-tools`, uses `tools/quality/require-tools.sh`. It fails with the install command `npm ci` when `eslint`, `depcruise`, `tsc` or `vitest` is missing from `node_modules/.bin`, or when `package-lock.json` is newer than the last install. | must |
| FR-4  | The Claude `PostToolUse` lint hook exits 2, naming `npm ci`, when ESLint is not installed. It does nothing for files outside the repo. | must |
| FR-5  | The repo-tooling tests (`test:tools`: ontology checks and the offline UAT) run as their own pre-commit hook, and the root `npm test` runs them even when a workspace test fails. The overall result still fails if either part fails. | must |
| FR-6  | Speed limits in unit tests stay as specified when run locally. In CI they are multiplied by a factor that the CI job sets. This applies to the limits in `full-layout.test.ts` (3 s) and `detail-perf.test.tsx` (100 ms), and to the default test timeout of both apps (vitest's 5 s, scaled the same way). | must |
| FR-7  | The domain-ai-expert unit tests finish without unhandled errors (no `window is not defined` after the test environment is torn down). | must |
| FR-8  | Dependabot ignores major updates of `typescript` until `typescript-eslint` accepts the new major. Dependabot PR #1 is closed with a comment that says why. | should |
| FR-9  | Branch protection on `main` is applied with `tools/bootstrap-github.sh` as it is (required checks *Secret scan (full history)* and *Pre-commit hooks (all files)*, admins included), once both checks are green on this change's PR. | must |
| FR-10 | `CLAUDE.md`, the root ADR index and ADR-1019's status line describe the new gate: CI runs it in the pre-commit job (template ADR-0019); `quality.yml` is gone. | must |

## Apps and shared data affected
- **Repo tooling** (system): `.github/workflows/security.yml`, `.github/workflows/quality.yml` (removed), `.github/dependabot.yml`, `.pre-commit-config.yaml`, root `package.json` scripts, `tools/quality/js-ts/lint-edited-file.sh`, `CLAUDE.md`, root ADR index and ADR-1019.
- **ontology-diagram-editor** and **domain-ai-expert**: test files only (speed budgets, the teardown error); no runtime code changes are intended.
- No datasets, contracts, libraries or base environment variables change. The CI speed factor is set in the workflow only; it is not app configuration.
- GitHub repository settings: branch protection on `main`.

## Non-functional requirements
- **CI time:** the pre-commit job may take longer than today's two jobs combined, but each check runs only once per push.
- **Reliability:** on unchanged code, the gate gives the same result on repeated CI runs (no failures from runner speed alone).
- **Security:** actions stay SHA-pinned with read-only permissions; `npm ci --ignore-scripts`; zizmor keeps passing.

## Acceptance criteria
- [x] AC-1 (FR-1): Given `security.yml`, when a repo-tooling test reads it, then the pre-commit job has a pinned `actions/setup-node` step with `cache: npm` and an `npm ci --ignore-scripts` step before `Run hooks`, and its `SKIP` is exactly `gitleaks-system`.
- [x] AC-2 (FR-2): Given the repo, when the repo-tooling test runs, then `.github/workflows/quality.yml` does not exist, and `.pre-commit-config.yaml` has hooks running `lint:eslint`, `lint:deps`, `typecheck`, `test`, `test:tools` and `npm audit --audit-level=high`.
- [x] AC-3 (FR-3): Given `.pre-commit-config.yaml`, when the test reads it, then the first hook of the js-ts block is `js-ts-tools`, which calls `tools/quality/require-tools.sh` with `--install "npm ci"`, the lockfile, `node_modules/.package-lock.json` and the four tools, with a `files:` pattern covering every other js-ts hook's. Given a copy of the repo without `node_modules`, when `require-tools.sh` runs with those arguments, then it exits 1 and prints `npm ci`.
- [x] AC-4 (FR-4): Given a project directory without `node_modules/.bin/eslint`, when the lint hook gets a `.ts` file in it, then it exits 2 and prints `npm ci`. Given a `.mjs` file outside the project directory, when the lint hook runs, then it exits 0 and prints nothing.
- [x] AC-5 (FR-5): Given a workspace test script that fails, when the root `npm test` runs, then `test:tools` still runs and the command exits non-zero. Given that all tests pass, then it exits 0. `.pre-commit-config.yaml` has a separate `js-ts-test-tools` hook.
- [x] AC-6 (FR-6): Given no CI factor, when the speed tests run, then their limits are 3000 ms and 100 ms. Given the factor the CI job sets, then the limits are multiplied by it. The pre-commit job in `security.yml` sets the factor.
- [x] AC-7 (FR-7): Given the domain-ai-expert workspace, when `npm test -w domain-ai-expert` runs, then it exits 0 and its output has no "Unhandled Errors" section, locally and in CI.
- [x] AC-8 (FR-8): Given `.github/dependabot.yml`, when the test reads it, then the npm entry ignores `version-update:semver-major` for `typescript`; PR #1 is closed.
- [x] AC-9 (FR-9): Given this change's PR, when its checks finish, then *Secret scan (full history)* and *Pre-commit hooks (all files)* pass. After `tools/bootstrap-github.sh`, `gh api repos/belaboros/OntologyTools/branches/main/protection` lists exactly those two required checks, with `enforce_admins` on.
- [x] AC-10 (FR-10): `CLAUDE.md` names no `quality.yml` and describes the gate in the pre-commit job; ADR-1019's status line marks its CI job superseded by template ADR-0019 (its accepted body stays unchanged, rule 5); `pre-commit run --all-files` passes locally.

## Edge cases and failure modes
- **Runner much slower than the factor allows:** a speed test still fails in CI. That is a real signal (a regression of several times), not noise; rerun once, then investigate.
- **`package-lock.json` changes on a branch switch:** the guard asks for `npm ci` before the next commit that touches js-ts files. This is intended.
- **A commit that touches no js-ts files:** the js-ts hooks, including the guard, don't run (same `files:` patterns as today).
- **Dependabot's own PRs** run the same gate; a PR that breaks the install (like TypeScript 7) shows as red, as it should.
- **Branch protection and the maintainer:** after FR-9, even the owner merges into `main` only through a PR with green checks.

## Open questions
- None.
