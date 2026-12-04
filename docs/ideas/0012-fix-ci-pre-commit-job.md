# 0012 · Fix the CI pre-commit job (js-ts hooks find no tools)

- **Status:** done
- **Scope:** system (repo tooling, CI; test files of ontology-diagram-editor and domain-ai-expert)
- **Captured:** 2026-12-04
- **Spec:** [spec 0012](../specs/0012-fix-ci-pre-commit-job/spec.md)
- **Research:** [Deterministic checks inventory, 2026-12-04](../research/04_DeterministicChecks/deterministic-checks-2026-12-04.md) (the Q2 answer, saved)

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
| C | **One job runs both** | Drop the separate steps in `quality.yml`; run `pre-commit run --all-files` in a job that has both Python and Node set up, and keep gitleaks separate | One definition of the gate (the pre-commit config), local = CI | Bigger change to both workflows; one job's log mixes everything; a root ADR (ADR-0008/1019 describe the current split) |
| D | **Hooks self-skip when tools are missing** | Wrap the js-ts hook entries in a script that exits 0 with a warning if `node_modules/.bin` is absent | No workflow change | Hides real failures on machines without `npm install`; weakens the gate (rule 7); not recommended |

Claude's suggestion: **A**, because `quality.yml` already runs every js-ts check and A is the smallest change. Pick **C** only if one gate definition is worth a bigger change.

## Q&A log

### 2026-12-04 · idea · Q1
**Asked by:** Claude
**Q:** [commit-push-merge-feature-branch · failed checks] Should I merge PR #3 anyway, since these failures were already on `main`? Or should I first fix the pre-commit workflow (add an `npm ci` step) and loosen or retry the speed tests? Changing those limits needs an ADR under rule 7.
**Options offered:** merge PR #3 despite the failing checks · fix the pre-commit workflow and the speed tests first
**A:** "Create a new idea about the broken pre-commit hooks. Include proposal alternatives. Show me the details of the failed speed test: which test, what does the test do"
**Effect:** this idea was captured; PR #3 stays open and unmerged for now.

### 2026-12-04 · idea · Q2 (asked by the user)
**Asked by:** user
**Q:** "List me all the deterministic checks with the explanation: purpose, tools called inside, when each of them is executed, current state: broken, missing tool, works as expected, duplicated in … I want to understand the global process and find a solution with your help."
**A (Claude, summary):** Checks run at five points: Claude Code hooks (language registry, protect-main, ESLint on each edited file), the local git pre-commit hook (17 hooks, staged files only), skills (`/implement` runs the gate by hand, `/review-spec` runs `system-map.sh --check` and `/arch-metrics`, `/commit-push-merge-feature-branch` waits for `gh pr checks`), CI (`security.yml`: gitleaks full history + pre-commit all files; `quality.yml`: js-ts gate), and GitHub branch protection. A local `pre-commit run --all-files` passed every hook on 2026-12-04 (22 s). Things found besides the context above:
- **Branch protection is not applied** on `main` (`GET …/branches/main/protection` → 404), so red checks block nothing. The PR #3 change reached `main` as a local merge commit (`78ef6f6`), pushed directly. The idea's line "PR #3 stays open" is out of date.
- `tools/bootstrap-github.sh` makes only `Secret scan (full history)` and `Pre-commit hooks (all files)` required. **`js-ts gate` is not a required check**, so alternative A on its own would leave the js-ts checks unenforced.
- The js-ts gate's unit-test step also fails on an unhandled `ReferenceError: window is not defined` from `apps/domain-ai-expert/test/unit/ui/steps.test.tsx` (all 318 tests pass, vitest still exits 1; CI only).
- Because the root `test` script is `npm test --workspaces … && npm run test:tools`, a workspace failure means **`test:tools` (the ontology checks and the offline UAT) never runs in CI**, and the `Dependency audit` step after it is skipped.
- Dependabot PR #1 (TypeScript 7.0.2) fails `npm ci` with ERESOLVE: `typescript-eslint@8.74.0` does not accept TypeScript 7. This is a real incompatibility, not a CI bug.
**Effect:** none yet. Claude now suggests C (one pre-commit job with Node set up, `quality.yml` removed) plus applying branch protection. The flaky tests and the Dependabot PR stay separate.

### 2026-12-04 · idea · Q3 (asked by the user)
**Asked by:** user
**Q:** "How can I force ESLint and make the pre-commit job prevent commit if the tools are missing?"
**A (Claude, summary):** The git hook already blocks such a commit. The js-ts hooks are `language: system`, a missing binary exits 127, pre-commit counts that as a failure and aborts the commit; the CI failure is the same mechanism, working as intended. If `pre-commit` itself is missing, the installed `.git/hooks/pre-commit` exits 1 too. The gaps are elsewhere:
1. The error is unclear (`sh: eslint: not found`), and a *stale* `node_modules` (older than `package-lock.json`) is not caught. Fix: a guard hook `tools/quality/js-ts/require-node-modules.sh`, run first, that checks `node_modules/.bin/{eslint,depcruise,tsc,vitest}` and that `node_modules/.package-lock.json` is not older than `package-lock.json`, and fails with "run `npm ci`".
2. The Claude PostToolUse hook `lint-edited-file.sh` exits 0 with a warning when ESLint is missing. Fix: exit 2, so Claude must run `npm ci` before going on.
3. A clone where `pre-commit install` was never run has no hook at all. Fix: the root `package.json` `prepare` script runs `pre-commit install` (only when `.git` exists and pre-commit is installed), and/or a Claude `SessionStart` hook warns when `.git/hooks/pre-commit` is missing.
4. Local hooks can always be bypassed (`--no-verify`, an unhooked clone). Only CI plus branch protection is real enforcement, so CI must not `SKIP` the js-ts hooks: install Node in the job instead (alternative C), and apply branch protection.
**Effect:** none yet; proposed for the 0012 spec.

### 2026-12-04 · idea · Q4 (asked by the user)
**Asked by:** user
**Q:** "Which repo is the best place to fix this issue? current repo or https://github.com/belaboros/sdd-template-for-monorepo-with-claude"
**A (Claude, summary):** Both, with different parts. The cause is in the template; the symptoms are here.
- **Template** (cause; every generated project that runs `/add-language` gets the same bug): `template/.github/workflows/security.yml` (identical to ours, unchanged since generation) runs *all* pre-commit hooks with only Python set up. `add-language/SKILL.md` step 7 tells the language to add `language: system` hooks to `.pre-commit-config.yaml` **and** a separate CI job, without making the pre-commit job able to run them. `bootstrap-github.sh.jinja` requires only the two security jobs, never the language job. The PostToolUse lint hook pattern lets a missing tool pass. To fix there: the rule for how a language plugs into the CI pre-commit job (alternative C as the template's design), the tools guard hook, exit 2 in the lint hook, `pre-commit install` on setup, and the required-checks list.
- **This repo** (instance; `copier update` will not fix these, because `/add-language` generated them here, not the template): the js-ts specifics (`quality.yml` removed or merged, Node setup in the pre-commit job, `require-node-modules.sh`, `lint-edited-file.sh`), `npm test` hiding `test:tools`, the flaky tests, the Dependabot TypeScript 7 ignore rule, and **applying** branch protection (running the script, an operational step).
- Suggested order: fix the template first, then `copier update --trust` here on a clean branch for the shared files (`security.yml`, `bootstrap-github.sh`, the `add-language` skill), then the js-ts changes as spec 0012. This avoids copier merge conflicts on files we would otherwise edit twice. If CI must turn green sooner, do this repo first and accept the conflicts in the later `copier update`.
**Effect:** none yet.

### 2026-12-04 · idea · Q5 (asked by the user)
**Asked by:** user
**Q:** "Can you fix the template repo as well? It is cloned in folder: /Users/belaboros/_LOCAL_WORK/my_github/sdd-template-for-monorepo-with-claude"
**A (Claude, summary):** Done on branch `fix/one-ci-gate-for-every-language` in the template clone; not committed or pushed yet. The template now:
- has ADR-0019 "One CI gate for every language", which supersedes the CI step of ADR-0006;
- has `/add-language` put the language's toolchain setup into the `Pre-commit hooks (all files)` job instead of a job of its own (never `SKIP`), add a guard hook first, run every test suite (no `&&` chain), and make the lint hook exit 2 when the linter is missing;
- ships `tools/quality/require-tools.sh` (guard) and `tools/quality/check-git-hooks.sh` (a `SessionStart` hook that warns when `pre-commit` or the git hook is missing);
- adds smoke tests for both scripts.
The smoke test, the generated project's hooks and the template's own hooks all pass locally. Found on the way: the template's own ADR-0018 (ask before saving a session) collides with this repo's ADR-0018, now ADR-1018 (add ontology-diagram-editor app), and its new ADR-0019 collides with our ADR-0019, now ADR-1019 (js-ts), so `copier update` will bring in files with the same numbers.
**Effect:** spec 0012 here can rely on the template's ADR-0019 and scripts once they are merged and pulled in with `copier update`.

### 2026-12-04 · idea · Q6 (decision by the user)
**Asked by:** user
**Q:** "Let's modify the template repo: template ADRs are 0000-0999, clone ADRs shall start from 1000."
**A (Claude, summary):** Done on the same template branch, not committed yet. There is a new template ADR-0020 "Number ADRs by owner". `/adr` now numbers from 1000 up and never creates a number below 1000. The rule covers root and app ADRs alike, so a number below 1000 always means a template decision. The root ADR index is split into a *Template ADRs (0001–0999)* table and a *Project ADRs (1000 and up)* table, so `copier update` and the project don't edit the same lines. `CLAUDE.md`, the app skeleton and the template README describe the rule. The smoke test, the generated project's hooks and the template's own hooks pass.
**Effect:** before its next `copier update`, this repo renumbers its own ADRs once: 0018–0022 become 1018–1022 (`1000 + old number`, as ADR-0020's follow-up says), its app ADRs move into the 1000 range too, and every citation is updated.

### 2026-12-04 · idea · Q7
**Asked by:** Claude
**Q:** [Claude] Should I commit the template branch, push it and open a pull request in the public template repo? (Asked together with: renumber only the 5 root ADRs, or the 16 app ADRs too?)
**Options offered:** commit, push, PR · review the diff locally first
**A:** "Let's commit, merge and push the changes to the parent repo." (The renumbering question is still open.)
**Effect:** template commit `a168696`, [template PR #5](https://github.com/belaboros/sdd-template-for-monorepo-with-claude/pull/5); all 6 checks green; merged as `05bcb7c` and the branch deleted. This repo can now pull it in with `copier update --trust`, after renumbering its own ADRs (ADR-0020).

### 2026-12-04 · idea · Q8
**Asked by:** Claude
**Q:** [Claude] Step 1, renumbering OntologyTools' own ADRs into the 1000 range (template ADR-0020): which ADRs should move?
**Options offered:** Root and app (recommended): root 0018–0022 → 1018–1022 and all 16 app ADRs → 1000 + old number · Root only: app ADRs stay as an exception
**A:** Root and app.
**Effect:** every project-owned ADR is renumbered to 1000 + its old number, and every citation is updated.

### 2026-12-04 · idea · Q9
**Asked by:** Claude
**Q:** [Claude] Step 3 is code, so the repo's rule needs an approved spec and plan first. How should I run /spec → /plan → /implement for 0012?
**Options offered:** In this session (recommended): write spec and plan here, ask for approval of each, then implement · Fresh sessions: do steps 1–2 now and stop
**A:** In this session.
**Effect:** the steps run in this session: renumber the ADRs, `copier update`, then spec 0012 → plan 0012 → implement.

### 2026-12-04 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] CI is still red on flaky tests: the speed limits in full-layout.test.ts (3 s, 5 s timeout) and detail-perf.test.tsx (100 ms), plus the 'window is not defined' teardown error in domain-ai-expert. Once branch protection is on, they block every PR. Where do they go?
**Options offered:** In spec 0012 (recommended): limits scaled by a CI factor, not removed; fix the teardown leak; an app ADR per app · Separate idea · Quarantine for now (skip when CI=true) plus a separate idea
**A:** In spec 0012.
**Effect:** FR for speed budgets with a CI factor and for the teardown error; one app ADR per app for the changed thresholds.

### 2026-12-04 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] Branch protection (tools/bootstrap-github.sh) sets enforce_admins: true and requires a PR. You couldn't push or merge into main directly anymore, even as the owner (the PR #3 merge 78ef6f6 was a direct push). Apply it as is?
**Options offered:** Apply as is (recommended) · Without enforce_admins (project ADR changing ADR-0009) · Not now
**A:** Apply as is.
**Effect:** FR: branch protection applied with the template's settings, once the gate is green.

### 2026-12-04 · spec · Q12
**Asked by:** Claude
**Q:** [spec · clarifying question] Two small extras found on the way. Which go into spec 0012? (multi-select)
**Options offered:** Dependabot ignore TS 7 (close PR #1) · Lint hook skips files outside the repo · test:tools always runs (own pre-commit hook)
**A:** All three.
**Effect:** three more FRs in spec 0012.

### 2026-12-04 · spec · Q13
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0012 (docs/specs/0012-fix-ci-pre-commit-job/spec.md)? Scope: system (repo tooling, CI, test files of both apps). Goals: one gate run the same locally and in CI, CI green, merges into main blocked when red, missing tools fail loudly. Must-haves FR-1–FR-7, FR-9, FR-10; should: FR-8. Open questions: none.
**Options offered:** Approve · Change something
**A:** Approve.
**Effect:** spec 0012 approved; idea set to specified; indexes updated. Next: /plan 0012 (in this session, Q9).

### 2026-12-04 · plan · Q14
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0012 (12 tasks)? Node in the CI pre-commit job and quality.yml deleted; js-ts-tools guard first; test:tools as its own hook; lint hook fixes; speed limits via budget(ms) × PERF_BUDGET_FACTOR (3 in CI, timeouts too); teardown error fixed in tests only; Dependabot ignores TS majors; node:test config checks. Change from Q10: one root ADR-1023 for the speed factor instead of an app ADR per app (rule 5). After merge: bootstrap-github.sh.
**Options offered:** Approve · Change something
**A:** Approve.
**Effect:** plan approved; idea set to planned; implementing in this session (Q9).

### 2026-12-04 · implement · Q15
**Asked by:** Claude
**Q:** [implement · deviation] Spec 0012 AC-10 says ADR-1019 must no longer name quality.yml, but ADR-1019 is accepted, and rule 5 says accepted ADRs are never edited, only their status line. Its body still names the `quality` job. May I correct AC-10 to: 'CLAUDE.md names no quality.yml; ADR-1019's status line marks its CI job superseded by template ADR-0019; its body stays unchanged'?
**Options offered:** Correct AC-10 (recommended) · Supersede ADR-1019 with a new ADR
**A:** Correct AC-10.
**Effect:** spec AC-10, the plan's verification map and T10's check updated.

### 2026-12-04 · review · Q16
**Asked by:** Claude
**Q:** [review-spec · follow-up] The independent review passes all 10 ACs (AC-10 after `npm ci`; the guard was right, the merge changed package-lock.json). It found 3 small issues: (1) the 'lockfile newer than the install' branch of require-tools.sh has no test here; (2) lint-edited-file.sh treats an in-repo file reached through a symlinked path as outside and skips it; (3) spec FR-6 says the timeouts are '3 s', but the code and plan use budget(5000). How should I handle them?
**Options offered:** Fix all 3 now (recommended) · Log as follow-up tasks · Only fix the spec wording
**A:** Fix all 3 now.
**Effect:** T13–T15 added and done in the review PR; spec FR-6 wording aligned with the approved plan; then spec implemented, idea done.

### 2026-12-04 · review · Q17
**Asked by:** Claude
**Q:** [review-spec · deviation] The first PR under branch protection (#5) failed: a third heavy test in full-layout.test.ts ('uses integer coordinates everywhere') hit vitest's 5 s default timeout on the CI runner (5.4 s). Instead of scaling the timeout per test, I set vitest's default timeout of both apps to budget(5000), so 15 s in CI and 5 s locally. May I widen spec FR-6 to 'and the default test timeout of both apps (vitest's 5 s, scaled the same way)'?
**Options offered:** Widen FR-6 (recommended) · Per-test only
**A:** Widen FR-6.
**Effect:** FR-6 widened; T16 added; `testTimeout: budget(5000)` in both apps' vite.config.ts; CLAUDE.md updated.
