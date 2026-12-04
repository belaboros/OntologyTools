# 0012 · Fix the CI pre-commit job (js-ts hooks find no tools)

- **Status:** captured
- **Scope:** TBD (likely `system`: repo tooling, CI)
- **Captured:** 2026-12-04
- **Spec:** _none yet_

## Original idea

> Create a new idea about the broken pre-commit hooks.
> Include proposal alternatives.

## Context (added by Claude, not part of the original idea)

Found while merging [PR #3](https://github.com/belaboros/OntologyTools/pull/3) (spec 0011) on 2026-12-04.

- The job **Pre-commit hooks (all files)** in [.github/workflows/security.yml](../../.github/workflows/security.yml) installs Python and `pre-commit` only. It never sets up Node or runs `npm ci`.
- The local js-ts hooks in [.pre-commit-config.yaml](../../.pre-commit-config.yaml) (`js-ts-eslint`, `js-ts-boundaries`, `js-ts-typecheck`, `js-ts-test`; `language: system`) call `npm run …`. The config itself says they need `npm install` at the repo root. In CI they fail with exit code 127: `eslint: not found`, `depcruise: not found`, `tsc: not found`, `vitest: not found`.
- The same checks already run in the **js-ts gate** job in [.github/workflows/quality.yml](../../.github/workflows/quality.yml), which does run `npm ci --ignore-scripts`. So the pre-commit job duplicates them, but can't run them.
- `main` has had red `security` and `quality` runs since `5ac9568` (2026-12-03).
- The workflow probably comes from the copier template ([sdd-template-for-monorepo-with-claude](https://github.com/belaboros/sdd-template-for-monorepo-with-claude)), so the fix may belong upstream as well.

Related but separate: the **js-ts gate** also fails, on speed tests with fixed time limits that GitHub runners sometimes miss:
- `apps/ontology-diagram-editor/test/unit/autolayout/full-layout.test.ts`: 3.7 s and 3.09 s against a 3 s limit, plus one 5 s timeout.
- `apps/domain-ai-expert/test/unit/ui/detail-perf.test.tsx`: 113 ms against 100 ms.

Those tests could be their own idea.

## Proposal alternatives (Claude, for `/spec` to decide)

| # | Alternative | How | For | Against |
|---|-------------|-----|-----|---------|
| A | **Skip the js-ts hooks in CI's pre-commit job** | Add `js-ts-eslint,js-ts-boundaries,js-ts-typecheck,js-ts-test,js-ts-audit` to the job's `SKIP` env, with a comment that `quality.yml` covers them (as `gitleaks-system` is already skipped for the full-history job) | One-line change; no duplicate work; CI time unchanged | The skip list must be updated when a js-ts hook is added; two places describe the js-ts gate |
| B | **Install Node dependencies in the pre-commit job** | Add `actions/setup-node` (pinned, `cache: npm`) and `npm ci --ignore-scripts` before `pre-commit run` | CI runs the exact local hook set; nothing to keep in sync | Every js-ts check runs twice per push (slower CI; flaky speed tests fail twice) |
| C | **One job runs both** | Drop the separate steps in `quality.yml`; run `pre-commit run --all-files` in a job that has both Python and Node set up, and keep gitleaks separate | One definition of the gate (the pre-commit config), local = CI | Bigger change to both workflows; one job's log mixes everything; a root ADR (ADR-0008/0019 describe the current split) |
| D | **Hooks self-skip when tools are missing** | Wrap the js-ts hook entries in a script that exits 0 with a warning if `node_modules/.bin` is absent | No workflow change | Hides real failures on machines without `npm install`; weakens the gate (rule 7); not recommended |

Claude's suggestion: **A**, because `quality.yml` already runs every js-ts check and A is the smallest change. Pick **C** only if one gate definition is worth a bigger change.

## Q&A log

### 2026-12-04 · idea · Q1
**Asked by:** Claude
**Q:** [commit-push-merge-feature-branch · failed checks] Should I merge PR #3 anyway, since these failures were already on `main`? Or should I first fix the pre-commit workflow (add an `npm ci` step) and loosen or retry the speed tests? Changing those limits needs an ADR under rule 7.
**Options offered:** merge PR #3 despite the failing checks · fix the pre-commit workflow and the speed tests first
**A:** "Create a new idea about the broken pre-commit hooks. Include proposal alternatives. Show me the details of the failed speed test: which test, what does the test do"
**Effect:** this idea was captured; PR #3 stays open and unmerged for now.
