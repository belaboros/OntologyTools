# Deterministic checks: where they run, their state, root causes and suggestions

- **Date:** 2026-12-04 (snapshot of `main` at `78ef6f6`, before spec 0012)
- **Informs:** idea [0012](../../ideas/0012-fix-ci-pre-commit-job.md) (Q2), which became spec [0012](../../specs/0012-fix-ci-pre-commit-job/spec.md)
- **Evidence:** CI runs 47359293690 (`security`) and 47359293734 (`quality`) on `main`; a local `pre-commit run --all-files` (all 17 hooks passed, 22 s); `GET repos/belaboros/OntologyTools/branches/main/protection` → 404.

> This is a record of the state *before* the fix, as the analysis that informed spec 0012. What was done about it: spec 0012 (PR #4, PR #5), template PR #5 (template ADR-0019, ADR-0020) and ADR-1023. Section "Outcome" at the end summarizes it.

## Where checks run

```
Claude edits a file ──▶ ① Claude Code hooks          (each Write/Edit/Bash call)
git commit          ──▶ ② git pre-commit hook          (staged files only)
/implement, /review-spec, /commit-push-merge ──▶ ③ skills run checks or wait for CI
git push / PR       ──▶ ④ GitHub Actions: security.yml + quality.yml
merge into main     ──▶ ⑤ branch protection (required checks)   ← not applied
```

## All checks

| # | Check | Purpose | Tools inside | When it runs | State on 2026-12-04 |
|---|---|---|---|---|---|
| 1 | Language registry | Stops source files in a language with no quality gate | `check-language-registered.sh`, `jq`, `languages.json` | ① before each Write/Edit | ✅ Works |
| 2 | Protect `main` | Stops commands that would delete `main` | `protect-main-branch.sh`, `jq` | ① before each Bash command | ✅ Works |
| 3 | Lint the edited file | Shows ESLint findings right after Claude edits a js-ts file | `lint-edited-file.sh` → `node_modules/.bin/eslint` | ① after each Write/Edit | ✅ Works. Without `npm install` it skips with only a warning. Covers the same rules as #9, for one file |
| 4 | gitleaks | Finds secrets | `gitleaks` binary (brew) | ② on commit; ④ `security.yml` scans the full history | ✅ Works. The CI pre-commit job skips it on purpose (the full-history job covers it) |
| 5 | Generic file checks | Private keys, files over 500 KB, merge markers, case conflicts, JSON/YAML syntax, shebangs | `pre-commit-hooks` v6 (pre-commit installs it) | ② and ④ pre-commit job | ✅ Works |
| 6 | shellcheck | Lints shell scripts | `shellcheck-py` (pre-commit installs it) | ② and ④ | ✅ Works (it isn't on the PATH, and doesn't need to be) |
| 7 | zizmor | Checks the security of the GitHub Actions workflows | `zizmor` (pre-commit installs it), offline | ② and ④ | ✅ Works |
| 8 | System map | Apps don't depend on each other, one writer per dataset, everything registered, `architecture.md` up to date | `system-map.sh --check`, `jq` | ②, ④, ③ `/review-spec` | ✅ Works |
| 9 | ESLint | Complexity 10/15, nesting depth, parameter count, security rules | `eslint`, `typescript-eslint`, `eslint-plugin-security` | ②; ④ pre-commit job **and** `quality.yml` | ❌ **Tool missing** in the CI pre-commit job (127 `eslint: not found`). ✅ Passes in `quality.yml`. Runs twice in CI |
| 10 | Boundaries and cycles | Import rules built from both `components.json` levels; no cycles | `depcruise` | same as #9 | ❌ Tool missing in the pre-commit job (127) · ✅ passes in `quality.yml` · runs twice |
| 11 | Type check | `tsc` in every workspace | `tsc` | same as #9 | ❌ Tool missing in the pre-commit job (127) · ✅ passes in `quality.yml` · runs twice |
| 12 | Unit tests | vitest in every workspace, then `test:tools` (`node --test`: ontology checks 0005/0010/0011 and the offline UAT) | `vitest`, `node --test` | same as #9 | ❌ Tool missing in the pre-commit job (127). ❌ **Fails** in `quality.yml`, see below |
| 13 | Dependency audit | Fails on high-severity advisories | `npm audit` (needs no `node_modules`) | same as #9 | ✅ Passes in the pre-commit job. In `quality.yml` it is **skipped**, because the test step before it fails. Runs twice |
| 14 | Architecture metrics | Complexity, coupling, instability, cohesion snapshots | `metrics.mjs`, `render.mjs` | ③ only, on demand (`/arch-metrics`, `/review-spec`) | ✅ Not a gate, just a report |
| 15 | Wait for PR checks | The merge skill stops if a check is red | `gh pr checks --watch --fail-fast` | ③ `/commit-push-merge-feature-branch` | ⚠️ The skill obeys it, but nothing on GitHub enforces it |
| 16 | Branch protection | Requires checks to pass before anything reaches `main` | `tools/bootstrap-github.sh` → GitHub API | ⑤ server side | ❌ **Not applied.** The API returns 404 "Branch not protected". The PR #3 merge reached `main` as a direct push (`78ef6f6`), with red checks. Also, the script's required checks are only *Secret scan* and *Pre-commit hooks*. **`js-ts gate` is not in the list** |

## The unit-test failures in `quality.yml`
- **Speed tests:** `apps/ontology-diagram-editor/test/unit/autolayout/full-layout.test.ts` took 4.3 s and 3.9 s against a 3 s limit, and the "auto-layout after moves" test timed out at 6.2 s against a 5 s limit. `apps/domain-ai-expert/test/unit/ui/detail-perf.test.tsx` (113 ms against 100 ms in an earlier run) didn't fail in this run, so it is flaky.
- **Teardown error:** `domain-ai-expert` reports an unhandled `ReferenceError: window is not defined` from `test/unit/ui/steps.test.tsx`. All 318 tests pass, but vitest still exits 1. It only happens in CI. *(Later found: a Preact effect timer fires after jsdom has removed `window`; stack in `src/ui/components/Layout.tsx:17`.)*
- **Hidden effect:** the root script was `npm test --workspaces && npm run test:tools`. When a workspace fails, **the ontology checks and the UAT never run in CI**.

**Not a CI bug:** Dependabot PR #1 (TypeScript 7.0.2) fails `npm ci` with ERESOLVE, because `typescript-eslint@8.74.0` accepts only TypeScript `<6.1.0`.

## Root causes
1. **The gate is defined in two places.** `.pre-commit-config.yaml` (used locally and by the CI pre-commit job) and `quality.yml` differ, and only one of them has Node installed. The cause is in the template: `/add-language` added a language's hooks to the pre-commit config *and* gave the language a CI job of its own, while the template's pre-commit job set up only Python.
2. **Nothing is enforced on the server.** With no branch protection, red checks stay red and get ignored. Even if protection is applied, the required list doesn't include the js-ts gate.
3. **Some tests are flaky**: fixed time limits on shared runners, and the teardown error.

## What I suggest
1. **One gate (alternative C of idea 0012).** Add `setup-node` and `npm ci --ignore-scripts` to the *Pre-commit hooks* job, and delete `quality.yml`. Then `pre-commit run --all-files` is the gate everywhere, which matches what `CLAUDE.md` already says ("Run every check"). The existing required check *Pre-commit hooks (all files)* then covers the js-ts checks without changing the list. The cost is an ADR that supersedes the CI part of ADR-1019 (then ADR-0019). This is preferred over alternative A (skip the js-ts hooks in CI): A also needs `js-ts gate` added to the required checks, and still leaves two definitions to keep in step.
2. **Apply branch protection** by running `tools/bootstrap-github.sh`. Do this *after* step 1 and after the tests are green, or every PR will be blocked.
3. **Flaky tests** (proposed as a separate idea): give the speed tests a budget for CI, or move them to a job that doesn't block merges. Fix the `window` teardown leak. Make `test:tools` run even when a workspace fails, for example as its own hook.
4. **Dependabot PR #1:** add an `ignore` rule for TypeScript major versions until `typescript-eslint` supports 7, and close the PR.
5. **Upstream:** the template has the same CI gap, so the fix belongs in `sdd-template-for-monorepo-with-claude` as well.

Making missing tools fail loudly (idea 0012 Q3) adds four more points: a guard hook that names `npm ci`; the lint hook exits 2 when ESLint is missing; `pre-commit install` on setup or a session-start warning; and CI plus branch protection as the only real enforcement, since local hooks can be bypassed.

## Outcome (added after the fix, 2026-12-04)
- **Template** ([PR #5](https://github.com/belaboros/sdd-template-for-monorepo-with-claude/pull/5)):
  - ADR-0019: one CI gate for every language;
  - ADR-0020: template ADRs use 0001–0999, project ADRs 1000 and up;
  - `tools/quality/require-tools.sh` (guard) and `tools/quality/check-git-hooks.sh` (session-start warning).
- **This repo:**
  - ADRs renumbered to 1000+, then `copier update` to template `05bcb7c`;
  - spec 0012 implemented ([PR #4](https://github.com/belaboros/OntologyTools/pull/4), [PR #5](https://github.com/belaboros/OntologyTools/pull/5)): suggestions 1–4 and all four "fail loudly" points;
  - speed limits and vitest's default timeout scale by `PERF_BUDGET_FACTOR` in CI ([ADR-1023](../../architecture/adr/1023-speed-limits-in-tests-scale-by-a-ci-factor.md));
  - the teardown error is fixed by a vitest setup file;
  - branch protection is applied.
- **Result:** `security` is green on `main` from `31d1446` on, and since then every change reaches `main` only through a PR with green checks.
