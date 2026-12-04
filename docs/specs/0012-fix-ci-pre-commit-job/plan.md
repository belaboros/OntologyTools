# Plan 0012 · One green, enforced quality gate: the CI pre-commit job runs every js-ts check

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-04

## Approach
The template (ADR-0019, pulled in by `copier update` at `05bcb7c`) already supplies the shape: one gate in `.pre-commit-config.yaml`, run by CI in the **Pre-commit hooks (all files)** job, and the guard `tools/quality/require-tools.sh`. This plan wires js-ts into it and makes the gate green:

1. **CI**: in `security.yml`, add `actions/setup-node` (Node 24, `cache: npm`, the SHA pin `quality.yml` uses today) and `npm ci --ignore-scripts` at the marked place before `Run hooks`, plus the job env `PERF_BUDGET_FACTOR: "3"`. Delete `quality.yml`.
2. **Hooks**: a new first hook, `js-ts-tools` (`language: script`), calls `require-tools.sh --install "npm ci" --lock package-lock.json --stamp node_modules/.package-lock.json node_modules/.bin/{eslint,depcruise,tsc,vitest}`. `js-ts-test` runs only the workspaces (`npm run test:workspaces`), and a new `js-ts-test-tools` hook runs `test:tools`.
3. **Root scripts**: `test:workspaces` = `npm test --workspaces --if-present`; `test` runs both parts and fails if either failed (`npm run test:workspaces; a=$?; npm run test:tools; b=$?; exit $((a > b ? a : b))`).
4. **Lint hook**: `lint-edited-file.sh` exits 0 for a file outside `$CLAUDE_PROJECT_DIR`, and exits 2 with "run `npm ci`" when `node_modules/.bin/eslint` is missing.
5. **Speed budgets** (root ADR-1023): each app gets a tiny test helper, `test/support/perf-budget.ts`, with `budget(ms) = ms × PERF_BUDGET_FACTOR` (default 1; ignores values that are not a number ≥ 1). The three affected limits use it, and so do those tests' vitest timeouts (`budget(5000)`): with the factor 3, a 9 s budget would otherwise hit vitest's fixed 5 s default timeout first.
6. **Teardown error**: CI showed the cause. Preact runs effects from a timer (`hooks.mjs` `afterPaint`), and one fired after jsdom had removed `window` (`Layout.tsx:17`). Add a vitest `setupFiles` entry to domain-ai-expert, `test/support/settle-effects.ts`. In jsdom test files only, its `afterAll` waits one animation-frame timeout (50 ms) after `cleanup()`, so pending Preact timers run while `window` still exists. Runtime code stays unchanged (spec: test files only).
7. **Dependabot**: an `ignore` rule for `typescript` `version-update:semver-major` in the npm entry; close PR #1 with a comment.
8. **Repo-tooling tests** (`node:test`, part of `test:tools`): `tools/quality/gate.test.mjs` reads the workflows, `.pre-commit-config.yaml`, `package.json` and `dependabot.yml`. It parses YAML with `yaml` 2.9.1, added as an exact root devDependency; that version is already in the lockfile through ontology-diagram-editor. `tools/quality/js-ts/lint-edited-file.test.mjs` runs the hook against temporary directories.
9. **Docs and enforcement**: update `CLAUDE.md`'s js-ts conventions, ADR-1019's status line, and the root ADR index (ADR-1023). Then open the PR, get both checks green, merge it, and run `tools/bootstrap-github.sh`.

## Alternatives considered
- **Skip the js-ts hooks in CI (idea 0012, alternative A)**: two gate definitions that drift; `js-ts gate` isn't required either. Rejected by template ADR-0019.
- **Speed tests skipped when `CI=true`**: the CI would never catch a large slowdown. A factor keeps a (looser) check. (Spec FR-6, idea Q10.)
- **One app ADR per app for the speed factor**, the option offered in idea Q10: the factor is a repo-wide test convention with one CI variable, which another app would notice. By rule 5 it is a **root** ADR (ADR-1023), not two app ADRs saying the same thing.
- **Fix the teardown error in `Layout.tsx`** (capture `window` in the effect): the timer also runs the effect body after teardown, so this only moves the error. It would also change runtime code, which the spec excludes.
- **A shared perf helper in `libs/`**: a new library for one 5-line function used only by tests is more coupling than it saves; each app keeps its own.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `.github/workflows/security.yml` | changed | Pre-commit job: Node setup, `npm ci --ignore-scripts`, `PERF_BUDGET_FACTOR` |
| `.github/workflows/quality.yml` | removed | — |
| `.github/dependabot.yml` | changed | Ignore TypeScript majors |
| `.pre-commit-config.yaml` | changed | `js-ts-tools` guard first; `js-ts-test` = workspaces; new `js-ts-test-tools` |
| `package.json` | changed | `test:workspaces`, `test` runs both parts; devDependency `yaml` 2.9.1 |
| `tools/quality/js-ts/lint-edited-file.sh` | changed | Outside-repo skip; exit 2 when ESLint is missing |
| `tools/quality/gate.test.mjs` | new | AC-1, AC-2, AC-3, AC-5 (config), AC-6 (CI sets the factor), AC-8 |
| `tools/quality/js-ts/lint-edited-file.test.mjs` | new | AC-4 |
| `tools/quality/js-ts/test-script.test.mjs` | new | AC-5: root `test` with a stub `npm` on `PATH` |
| `apps/ontology-diagram-editor/test/support/perf-budget.ts` (+ unit test) | new | `budget(ms)` |
| `apps/ontology-diagram-editor/test/unit/autolayout/full-layout.test.ts` | changed | Limits and timeouts via `budget` |
| `apps/domain-ai-expert/test/support/perf-budget.ts` (+ unit test) | new | `budget(ms)` |
| `apps/domain-ai-expert/test/unit/ui/detail-perf.test.tsx` | changed | Limit via `budget` |
| `apps/domain-ai-expert/test/support/settle-effects.ts`, `vite.config.ts` (`setupFiles`) | new / changed | Let pending Preact timers run before jsdom teardown |
| `CLAUDE.md`, `docs/architecture/adr/1019-…md` (status line), `docs/architecture/adr/1023-…md`, `docs/architecture/adr/README.md` | changed / new | Docs (FR-10), ADR-1023 |

## Data and interfaces
- **`PERF_BUDGET_FACTOR`**: a test-only environment variable, set only in the CI pre-commit job. It isn't app configuration, so it doesn't go in any `.env.example` (ADR-0012 is about app config). ADR-1023 says so.
- **`require-tools.sh` call**: see Approach, step 2.
- **Root scripts**: `test`, `test:workspaces` (new), `test:tools` (unchanged).

## Architecture impact
- **System level:** no apps, libraries, datasets, edges, contracts or base env variables. `system-map.sh --check` stays green.
- **App level:** test support files only; no component changes in either app's `components.json` or `architecture.md`.
- **ADRs:** root **ADR-1023** "Speed limits in unit tests scale by a CI factor" (new). ADR-1019's status line becomes "accepted; its CI job is superseded by template ADR-0019".
- **App environment variables:** none.
- **New languages:** none.

## Verification map
| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `tools/quality/gate.test.mjs` › "CI pre-commit job sets up Node and skips only gitleaks" |
| AC-2 | `gate.test.mjs` › "quality.yml is gone and every js-ts check is a pre-commit hook" |
| AC-3 | `gate.test.mjs` › "js-ts-tools runs first, with the install command and every tool" and › "require-tools fails with npm ci when node_modules is missing" |
| AC-4 | `tools/quality/js-ts/lint-edited-file.test.mjs` (missing ESLint → exit 2 with `npm ci`; file outside the project → exit 0, silent) |
| AC-5 | `tools/quality/js-ts/test-script.test.mjs` (stub `npm`: workspaces fail → tools still run, exit ≠ 0; both pass → exit 0) + `gate.test.mjs` › "js-ts-test-tools hook" |
| AC-6 | `test/unit/support/perf-budget.test.ts` in each app (unset → ×1; `3` → ×3; invalid → ×1) + `gate.test.mjs` › "CI sets PERF_BUDGET_FACTOR" |
| AC-7 | `npm test -w domain-ai-expert` exits 0 without "Unhandled Errors", locally and in the PR's CI log |
| AC-8 | `gate.test.mjs` › "dependabot ignores typescript majors" + `gh pr view 1 --json state` → CLOSED |
| AC-9 | `gh pr checks <PR>` (both green); after the bootstrap, `gh api repos/belaboros/OntologyTools/branches/main/protection` |
| AC-10 | `git grep quality.yml -- CLAUDE.md docs/architecture` is empty; ADR-1019's status line; `pre-commit run --all-files` |

## Risks and mitigations
- **Factor 3 is still too tight on a slow runner** → today's worst case is 1.44× (4.3 s against 3 s). If it fails anyway, the log shows the measured time; raise the factor in one place, with ADR-1023 updated by a new ADR.
- **The settle wait doesn't catch every pending timer** → 50 ms covers Preact's afterPaint timeout (35 ms). If the error comes back, AC-7 fails visibly in CI rather than hiding.
- **The CI job gets slower** (it now runs everything) → it still runs each check once; today's two jobs took ~1.5 min together.
- **Branch protection blocks the next push to `main`** → applied only after this PR is merged, through the PR itself.

## Out of scope for this plan
- Making the layout or the re-render faster.
- The live UAT against Claude.
- Pulling future template changes (`copier update`) beyond `05bcb7c`.
