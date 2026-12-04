# Tasks 0012 · One green, enforced quality gate

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes.

- [ ] T1 · [system] Add `yaml` 2.9.1 as an exact root devDependency; write `tools/quality/gate.test.mjs` with the AC-1, AC-2, AC-3, AC-5, AC-6 and AC-8 config checks (red first) — covers AC-1, AC-2, AC-3, AC-5, AC-6, AC-8 — check: `npm run test:tools` fails on exactly those cases
- [ ] T2 · [system] `security.yml`: Node setup, `npm ci --ignore-scripts`, `PERF_BUDGET_FACTOR: "3"`; delete `quality.yml` — covers AC-1, AC-2 — check: `gate.test.mjs` AC-1/AC-2 cases green; `pre-commit run zizmor --all-files`
- [ ] T3 · [system] Root scripts `test:workspaces` and `test` (runs both parts); `tools/quality/js-ts/test-script.test.mjs` with a stub `npm` — covers AC-5 — check: `node --test tools/quality/js-ts/test-script.test.mjs`
- [ ] T4 · [system] `.pre-commit-config.yaml`: `js-ts-tools` guard first, `js-ts-test` = workspaces, new `js-ts-test-tools` — covers AC-2, AC-3, AC-5 — check: `gate.test.mjs` green; `pre-commit run --all-files`
- [ ] T5 · [system] `lint-edited-file.sh`: skip files outside the project; exit 2 with `npm ci` when ESLint is missing; `lint-edited-file.test.mjs` (red first) — covers AC-4 — check: `node --test tools/quality/js-ts/lint-edited-file.test.mjs`
- [ ] T6 · [ontology-diagram-editor] `test/support/perf-budget.ts` + unit test (red first); `full-layout.test.ts` limits and timeouts via `budget` — covers AC-6 — check: `npm test -w ontology-diagram-editor`; `PERF_BUDGET_FACTOR=3 npm test -w ontology-diagram-editor`
- [ ] T7 · [domain-ai-expert] `test/support/perf-budget.ts` + unit test (red first); `detail-perf.test.tsx` via `budget` — covers AC-6 — check: `npm test -w domain-ai-expert`
- [ ] T8 · [domain-ai-expert] `test/support/settle-effects.ts` as a vitest `setupFiles` entry (waits only in jsdom files) — covers AC-7 — check: `npm test -w domain-ai-expert` exits 0 without "Unhandled Errors" (and in the PR's CI log)
- [ ] T9 · [system] `dependabot.yml` ignore rule for TypeScript majors — covers AC-8 — check: `gate.test.mjs` AC-8 case green
- [ ] T10 · [system] Root ADR-1023 (speed limits scale by a CI factor) with `/adr`; ADR-1019 status line; ADR index; `CLAUDE.md` js-ts conventions (`test:workspaces`, the guard, `PERF_BUDGET_FACTOR`) — covers AC-10 — check: `git grep quality.yml -- CLAUDE.md docs/architecture` empty; `pre-commit run --all-files`
- [ ] T11 · [system] Full gate: `npm run lint && npm run typecheck && npm test && npm audit --audit-level=high`; `tools/monorepo/system-map.sh --check` — covers AC-1–AC-8, AC-10 — check: all exit 0
- [ ] T12 · [system] Commit, push, open the PR; watch both checks; merge; close Dependabot PR #1 with a comment; run `tools/bootstrap-github.sh`; read back the protection — covers AC-7 (CI), AC-8, AC-9 — check: `gh pr checks`, `gh pr view 1 --json state`, `gh api repos/belaboros/OntologyTools/branches/main/protection`
