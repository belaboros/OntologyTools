# 0015 · Represent an ontology version as a directory with its diagrams and UATs

- **Status:** done
- **Scope:** system
- **Captured:** 2026-12-05
- **Spec:** [0015](../specs/0015-ontology-as-directory/spec.md)

## Original idea

> Represent an ontology as a subdirectory
>
> - Lets intorduce an ONTOLOGY_DIRECTORY, which holds all the related files and sub-directories of a specific version of an ontology
>     - it is stored as a subdirectory: data/ontology-*-v<MAJOR_VERSION>.<MINOR_VERSION>/
>     - e.g.: data/ontology-acme-analytical-platform-v4.0/
>
> - The ONTOLOGY_DIRECTORY holds 
>      - the ontology.owl.ttl file
>      - the ontology diagram files for each level: ontology.owl.ttl.L?.json
>      - UAT tests under UAT/ subdirectory
>
> Way of working:
>  - the user creates the ontology as well as its UATs
>  - a pre-commit hook prevents commit if any UAT test fails.
>  - if a previous UAT test file fails that is a breaking change, the user has to switch the ontology to the next MAJOR_VERSION
>  - the user can also execute the 20_run_all_UAT.sh script to run a the UATs of an ONTOLOGY_DIRECTORY
>  - the 20_run_all_UAT.sh [ONTOLOGY_DIRECTORY-1] [ONTOLOGY_DIRECTORY-2]
>  - if the 20_run_all_UAT.sh script does not receive any parameter, then it shows the list of all the ONTOLOGY_DIRECTORIES under the data/ folder to pick one.

## Q&A log

<!--
Append one entry per question, oldest first. Never delete entries.

### YYYY-MM-DD · <stage: idea | spec | plan | implement | review | architecture | scaffold> · Q<n>
**Asked by:** Claude | user
**Q:** [<skill · stage>] <question exactly as asked>
**Options offered:** <list, or "free text">
**A:** <the answer, verbatim if it is the user's; a summary if it is Claude's>
**Effect:** <what changed because of it, e.g. "added FR-4 to spec">
-->

### 2026-12-05 · spec · Q1
**Asked by:** Claude
**Q:** [spec · clarifying question] Scope: this changes the data/ layout, the pre-commit gate, 20_run_all_UAT.sh and the tools/ontology checks, but no app code (both apps already take any .ttl path). I propose scope `system`. Agree?
**Options offered:** system (Recommended) — repo tooling + data layout + pre-commit hook, spec in docs/specs/0015-ontology-as-directory/; domain-ai-expert — part of the app whose eval command runs the UATs
**A:** system (Recommended)
**Effect:** Scope set to `system`; spec lives in `docs/specs/0015-ontology-as-directory/`.

### 2026-12-05 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] Which UAT run should the pre-commit hook do? Live runs call Claude (cost money, answers vary run to run — see idea 0014); offline runs use only the reasoner (free, deterministic, already in npm test).
**Options offered:** Offline only (Recommended) — hook and CI run the free reasoner check, live stays on demand via 20_run_all_UAT.sh; Live — hook calls Claude for every item on commit; Offline, live optional — offline always, live too when an env flag is set
**A:** Offline only (Recommended)
**Effect:** The hook runs the offline UAT check only; the live run stays on demand (FR on the hook mode).

### 2026-12-05 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] Which ontology directories should the hook check on a commit?
**Options offered:** Only staged directories (Recommended) — run the UATs of each ONTOLOGY_DIRECTORY with a staged change; All directories — every data/ontology-*-vX.Y/ on every commit that touches data/
**A:** Only staged directories (Recommended)
**Effect:** The hook checks only the ONTOLOGY_DIRECTORIES that have staged changes.

### 2026-12-05 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the major-version rule ('an old UAT fails ⇒ breaking change ⇒ next MAJOR') be enforced?
**Options offered:** Freeze old UATs (Recommended) — a committed UAT file in a directory may not be changed or deleted, the hook says to create vN+1.0; Guidance only — hook just blocks on failing UATs, the MAJOR bump is the user's call, documented in a README; Freeze whole directory — once committed nothing in a version directory may change
**A:** Guidance only
**Effect:** No tooling enforces the version bump; the rule is documented (README) and the hook's failure message points to it. Freezing UATs is a non-goal.

### 2026-12-05 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] The old flat folder data/ontology-acme-analytical-platform/ holds v1, v2, v3 (+ diagrams, UAT/); v4.0/ is currently a byte-identical copy of v3 and its UATs. ~30 tools/tests/docs point at the old folder. What should happen to it?
**Options offered:** Move all into directories (Recommended) — v1→v1.0/, v2→v2.0/, v3→v3.0/, UATs into v3.0/UAT/, keep v4.0/, delete the old folder, repoint tools/tests; Only v3 + v4.0 — move v3 into v3.0/, drop v1/v2; Keep old folder as is — new layout only for new directories
**A:** Move all into directories (Recommended)
**Effect:** Migration requirement: every ACME version gets its own ONTOLOGY_DIRECTORY, the old flat folder is removed and every tool, test and live doc that points at it is repointed.

### 2026-12-05 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] In the new layout every UAT runs against its directory's ontology.owl.ttl. What about the `# ontology: <file>` header line in each UAT file?
**Options offered:** Drop it (Recommended) — the ontology is always ../ontology.owl.ttl, header removed; Keep it, optional — use the header when present, else ontology.owl.ttl
**A:** Drop it (Recommended)
**Effect:** A UAT always runs against `ontology.owl.ttl` of its directory; the header line is removed and no longer read.

### 2026-12-05 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] What is a MINOR version change in practice?
**Options offered:** New directory, copied (Recommended) — a marked non-breaking change gets a copied vX.(Y+1)/, older versions stay; Rename in place — bump by renaming (git mv) vX.Y/ to vX.(Y+1)/, one directory per MAJOR; Your call each time — no rule
**A:** Rename in place
**Effect:** Documented rule: a MINOR bump renames the directory (git mv); at most one directory per MAJOR version of an ontology. A MAJOR bump creates a new directory.

### 2026-12-05 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] 20_run_all_UAT.sh today runs ALL UATs with no argument and has --offline (default is live). With the new behaviour (args = directories; no args = pick from a list), which details do you want?
**Options offered:** (multi-select) Keep live default + --offline; 'All' entry in the picker; Fail when not interactive; Pick several in the list
**A:** keep existing behaviour. introduce a --pick parameter
**Effect:** Changes the original idea: with no argument the script keeps running every UAT (live by default, `--offline` as today). A new `--pick` option shows the list of ONTOLOGY_DIRECTORIES to choose from. Directory arguments to be confirmed (Q9).

### 2026-12-05 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] 20_run_all_UAT.sh: besides no-args (= all) and --pick, should it still accept ONTOLOGY_DIRECTORY arguments, e.g. `./20_run_all_UAT.sh --offline data/ontology-acme-analytical-platform-v4.0`?
**Options offered:** Yes, dirs as args (Recommended) — zero or more directories, none = all, --pick = choose from list, --offline combines with each; No — only all, or --pick
**A:** Yes, dirs as args (Recommended)
**Effect:** The script takes zero or more ONTOLOGY_DIRECTORY arguments; none means all; `--pick` and `--offline` combine with them.

### 2026-12-05 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] With --pick, how many directories can be chosen?
**Options offered:** One or several (Recommended) — numbered list, type e.g. '2' or '1 3', plus an 'all' entry; Exactly one — numbered list (bash select), one choice
**A:** One or several (Recommended)
**Effect:** `--pick` shows a numbered list with an "all" entry and accepts one or several numbers.

### 2026-12-05 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] After migration, v3.0/ and v4.0/ are identical (v4.0 is today a copy of v3). Is that what you want?
**Options offered:** v4.0 is the renamed v3 — no v3.0/, result v1.0/, v2.0/, v4.0/, tools' v3 defaults point at v4.0; Keep both — v3.0/ = old v3, v4.0/ same content for now; v3.0 only — rename v4.0 back to v3.0
**A:** I want to keep v4 only. After succerssful tests on v4. The old v3, v2, v1 will be deleted before COMMIT.
**Effect:** Overrides Q5: only `data/ontology-acme-analytical-platform-v4.0/` is kept. Once its UATs and the checks pass on it, the old flat folder with v1, v2, v3 is deleted in the same commit (it stays in git history). No v1.0/v2.0/v3.0 directories. Tools and tests that defaulted to v3 point at v4.0.

### 2026-12-05 · spec · Q12
**Asked by:** Claude
**Q:** [spec · clarifying question] What must an ONTOLOGY_DIRECTORY contain to be valid, and what happens otherwise?
**Options offered:** ttl required, rest optional (Recommended) — name must match ontology-<slug>-v<MAJOR>.<MINOR>, ontology.owl.ttl must exist, L?.json and UAT/ optional, hook fails on a staged invalid directory; ttl + UAT required — every directory must have at least one UAT file, else the hook fails; No checks — only run UATs where they exist
**A:** ttl + UAT required
**Effect:** A valid ONTOLOGY_DIRECTORY has a matching name, `ontology.owl.ttl` and at least one UAT file in `UAT/`; the hook and the script fail on a directory that lacks them. Diagram files stay optional.

### 2026-12-05 · spec · Q13
**Asked by:** Claude
**Q:** [spec · clarifying question] Two old checks read git-ignored files that won't exist in the new layout: check-promotion-steps (spec 0005: compares old v3 with an old local v4 file) and acme-v5.test.mjs (spec 0006 AC-14: an old local v5 file). Both just skip today when the file is absent. What should happen to them?
**Options offered:** Retire them (Recommended) — delete both scripts/tests and the check:promotion-steps npm script, note the retirement in specs 0005/0006 and the ADR; Repoint to v4.0 — run their checks against v4.0 where meaningful; Leave as is — they keep skipping
**A:** Retire them (Recommended)
**Effect:** FR to retire `check-promotion-steps` (script, test, npm script) and `acme-v5.test.mjs`, with a note in specs 0005 and 0006.

### 2026-12-05 · spec · Q14
**Asked by:** Claude
**Q:** [spec · clarifying question] npm test runs the offline UATs through three hand-written suites (uat-0010/0011/0013.test.mjs), each with fixed paths. In the new layout, how should npm test / CI run them?
**Options offered:** One generic suite (Recommended) — one test finds every ONTOLOGY_DIRECTORY, validates it and runs each UAT file offline; Repoint the three — keep the three suites with v4.0 paths
**A:** One generic suite (Recommended)
**Effect:** FR: one generic `node:test` suite replaces `uat-0010/0011/0013.test.mjs`.

### 2026-12-05 · spec · Q15
**Asked by:** Claude
**Q:** [spec · clarifying question] The spec checks (check:departments, check:workload-budget, check:personal-engineer-budget) take `--v3 <file>` and default to the v3 file. In the new layout:
**Options offered:** Default to v4.0, add --ontology (Recommended) — default v4.0/ontology.owl.ttl, new --ontology flag, --v3 kept as alias; Default to v4.0, keep --v3 only; Default to newest ACME dir — pick the highest vX.Y automatically
**A:** Default to v4.0, add --ontology (Recommended)
**Effect:** FR: the three checks default to `data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl`, accept `--ontology <file>`, and keep `--v3` as an alias.

### 2026-12-05 · spec · Q16
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0015 (docs/specs/0015-ontology-as-directory/spec.md) as summarised above: scope system, FR-1–FR-15, AC-1–AC-17, no open questions?
**Options offered:** Approve — set the spec to approved, the idea to specified, update both indexes; Changes needed
**A:** Approve
**Effect:** Spec 0015 approved; idea status `specified`; ideas and specs indexes updated.

### 2026-12-05 · plan · Q1
**Asked by:** Claude
**Q:** [plan · design choice] FR-9 replaces uat-0010/0011/0013.test.mjs with one generic suite. Besides running the UATs, those three files also hold ACME-specific tests: (a) 'mutation' tests that delete one axiom from a copy of the ontology and expect a named UAT item to FAIL (e.g. S1 fails without AllDisjointClasses), plus temporary golden files that pin reasoner inferences (FundedPlatformResource etc.); (b) pins on the UAT files' wording (topic words, statement texts, the '# ontology:' header, the README live command). What should happen to them?
**Options offered:** Move (a), drop (b) (Recommended) — move the mutation and inference tests into the three check-*.test.mjs files, pointed at v4.0, drop the wording pins; Drop both — only the generic suite remains; Keep both, in one ACME file — tools/ontology/acme-v4-uat.test.mjs
**A:** Move (a) to the data/ontology-acme-analytical-platform-v4.0 directory. and drop (b)
**Effect:** The wording pins (b) are dropped. The mutation and inference tests (a) move into the v4.0 ONTOLOGY_DIRECTORY as data, not into tools/ code; their form is settled in Q2.

### 2026-12-05 · plan · Q2
**Asked by:** Claude
**Q:** [plan · design choice] To move the mutation and inference tests into data/ontology-acme-analytical-platform-v4.0/ as data, I need a form for them. The inference files (11 reasoner-only statements, some expecting 'Unknown') are already golden YAML; the 3 mutation tests are 'remove this exact text from ontology.owl.ttl, then item X of UAT file Y must FAIL'. Which form?
**Options offered:** reasoner/ folder (Recommended) — optional <dir>/reasoner/ with offline-only inference golden files and mutations.yaml (id, uat, remove, mustFail), run by the generic suite for every directory, not by the UAT hook or the script; a mutation whose text is gone fails with "update or delete this mutation"; adds FR-16 to the spec; Inferences as UATs — inference files become ordinary UAT files (also run live), mutations in <dir>/mutations.yaml; Test code in the dir — <dir>/tests/*.test.mjs, test:tools widened to data/**
**A:** reasoner/ folder (Recommended)
**Effect:** Spec 0015 gets FR-16 and AC-18 (optional `reasoner/` folder, run by the generic suite); FR-2 and FR-10 mention it. Plan: the ACME inference files and mutations move to `v4.0/reasoner/`.

### 2026-12-05 · plan · Q3
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0015 (docs/specs/0015-ontology-as-directory/plan.md + tasks.md, T1–T12)? In short: one module tools/ontology/ontology-dirs.mjs owns the directory rule and is used by the new pre-commit hook (ontology-uat, offline, staged directories only, always_run so deletion-only commits count), by the generic suite, and by 20_run_all_UAT.sh through its small CLI. The ACME mutation and inference tests move to v4.0/reasoner/ (spec now has FR-16/AC-18). The old folder is deleted only after npm test passes on v4.0. Root ADR-1024 amends ADR-1022 and becomes accepted with this approval.
**Options offered:** Approve — plan approved, ADR-1024 accepted, idea planned, indexes updated; Changes needed
**A:** Approve
**Effect:** Plan 0015 approved; ADR-1024 accepted; idea status `planned`; ideas and specs indexes updated.
