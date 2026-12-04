# Tasks 0012 · One green, enforced quality gate

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes.

- [x] T1 · [system] Add `yaml` 2.9.1 as an exact root devDependency; write `tools/quality/gate.test.mjs` with the AC-1, AC-2, AC-3, AC-5, AC-6 and AC-8 config checks (red first) — covers AC-1, AC-2, AC-3, AC-5, AC-6, AC-8 — check: `npm run test:tools` fails on exactly those cases
- [x] T2 · [system] `security.yml`: Node setup, `npm ci --ignore-scripts`, `PERF_BUDGET_FACTOR: "3"`; delete `quality.yml` — covers AC-1, AC-2 — check: `gate.test.mjs` AC-1/AC-2 cases green; `pre-commit run zizmor --all-files`
- [x] T3 · [system] Root scripts `test:workspaces` and `test` (runs both parts); `tools/quality/js-ts/test-script.test.mjs` with a stub `npm` — covers AC-5 — check: `node --test tools/quality/js-ts/test-script.test.mjs`
- [x] T4 · [system] `.pre-commit-config.yaml`: `js-ts-tools` guard first, `js-ts-test` = workspaces, new `js-ts-test-tools` — covers AC-2, AC-3, AC-5 — check: `gate.test.mjs` green; `pre-commit run --all-files`
- [x] T5 · [system] `lint-edited-file.sh`: skip files outside the project; exit 2 with `npm ci` when ESLint is missing; `lint-edited-file.test.mjs` (red first) — covers AC-4 — check: `node --test tools/quality/js-ts/lint-edited-file.test.mjs`
- [x] T6 · [ontology-diagram-editor] `test/support/perf-budget.ts` + unit test (red first); `full-layout.test.ts` limits and timeouts via `budget` — covers AC-6 — check: `npm test -w ontology-diagram-editor`; `PERF_BUDGET_FACTOR=3 npm test -w ontology-diagram-editor`
- [x] T7 · [domain-ai-expert] `test/support/perf-budget.ts` + unit test (red first); `detail-perf.test.tsx` via `budget` — covers AC-6 — check: `npm test -w domain-ai-expert`
- [x] T8 · [domain-ai-expert] `test/support/settle-effects.ts` as a vitest `setupFiles` entry (waits only in jsdom files) — covers AC-7 — check: `npm test -w domain-ai-expert` exits 0 without "Unhandled Errors" (and in the PR's CI log)
- [x] T9 · [system] `dependabot.yml` ignore rule for TypeScript majors — covers AC-8 — check: `gate.test.mjs` AC-8 case green
- [x] T10 · [system] Root ADR-1023 (speed limits scale by a CI factor) with `/adr`; ADR-1019 status line; ADR index; `CLAUDE.md` js-ts conventions (`test:workspaces`, the guard, `PERF_BUDGET_FACTOR`) — covers AC-10 — check: `git grep quality.yml -- CLAUDE.md` empty; `pre-commit run --all-files`
- [x] T11 · [system] Full gate: `npm run lint && npm run typecheck && npm test && npm audit --audit-level=high`; `tools/monorepo/system-map.sh --check` — covers AC-1–AC-8, AC-10 — check: all exit 0
- [x] T12 · [system] Commit, push, open the PR; watch both checks; merge; close Dependabot PR #1 with a comment; run `tools/bootstrap-github.sh`; read back the protection — covers AC-7 (CI), AC-8, AC-9 — check: `gh pr checks`, `gh pr view 1 --json state`, `gh api repos/belaboros/OntologyTools/branches/main/protection`

Follow-ups from `/review-spec` (idea Q16):

- [x] T13 · [system] Test the stale-stamp branch of `require-tools.sh` (lockfile newer than the install) — covers AC-3 — check: `gate.test.mjs` › "require-tools fails with npm ci when package-lock.json is newer than the install"
- [x] T14 · [system] `lint-edited-file.sh` compares real paths (`pwd -P`), so a symlinked spelling of the project or file path still counts as inside — covers AC-4 — check: `lint-edited-file.test.mjs` › "treats a project file reached through a symlinked path as inside the project"
- [x] T15 · [system] Spec FR-6 wording: the timeouts are vitest's 5 s default, scaled (as in the plan and ADR-1023) — check: spec FR-6
- [x] T16 · [both apps] `testTimeout: budget(5000)` in each `vite.config.ts` instead of per-test timeouts (idea Q17; PR #5 CI hit the 5 s default) — covers AC-6 — check: `npm run test:workspaces` with and without `PERF_BUDGET_FACTOR=3`; PR #5 checks green
