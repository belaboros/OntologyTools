# Architecture Decision Records

These are the **root** (system-level) ADRs; decisions that concern a single app live in `apps/<app>/docs/architecture/adr/` and are cited as `<app>/ADR-NNNN` (ADR-0011). Read them in order. Each ADR records one decision: its context, the options considered and the consequences. An accepted ADR is never edited. To change a decision, write a new ADR that supersedes it, and update the old one's status line only.

New ADRs are created with `/adr` from [../../templates/adr.md](../../templates/adr.md).

**Numbering (ADR-0020):** `0001`–`0999` come from the project template and are updated only by `copier update`. The project's own ADRs, root and app, are numbered from `1000` up.

## Template ADRs (0001–0999)

| ADR | Decision | Status | Date |
|-----|----------|--------|------|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions as ADRs | accepted | 2026-11-09 |
| [0002](0002-specification-driven-development.md) | Develop through specifications | accepted | 2026-11-09 |
| [0003](0003-documentation-layout.md) | Keep all project documentation under `docs/` | superseded by [0011](0011-two-level-documentation-and-architecture.md) | 2026-11-09 |
| [0004](0004-diagrams-as-mermaid.md) | Write diagrams as Mermaid in Markdown | accepted | 2026-11-09 |
| [0005](0005-modularity-metrics.md) | Measure modularity with complexity and coupling metrics and store snapshots | accepted | 2026-11-09 |
| [0006](0006-enforce-modularity-per-language.md) | Enforce modularity rules per language, gated at the language's introduction | accepted; CI step superseded by [0019](0019-one-ci-gate-for-every-language.md) | 2026-11-09 |
| [0007](0007-session-history-as-curated-transcripts.md) | Save session history as curated transcripts in `docs/sessions/` | superseded by [0014](0014-save-each-session-once-with-subagent-output.md) | 2026-11-09 |
| [0008](0008-security-checks-for-a-public-repository.md) | Layered security checks for a public repository | accepted | 2026-11-09 |
| [0009](0009-github-repository-protection.md) | Protect `main` and enable GitHub's security features | accepted; branch protection and approvals superseded by [0025](0025-choose-a-branching-strategy-per-project.md) | 2026-11-09 |
| [0010](0010-monorepo-of-loosely-coupled-applications.md) | Develop loosely related applications together in one monorepo | accepted; layout superseded by [0015](0015-libraries-in-libs-folder.md) | 2026-11-13 |
| [0011](0011-two-level-documentation-and-architecture.md) | Document the system at the root and each app in its own folder | accepted | 2026-11-13 |
| [0012](0012-layered-environment-configuration.md) | Layer environment configuration: a base `.env` plus one per app | accepted | 2026-11-13 |
| [0013](0013-shared-data-through-owned-datasets-and-contracts.md) | Share data through owned datasets with versioned contracts | accepted; contract location superseded by [0015](0015-libraries-in-libs-folder.md), data out of git by [0016](0016-commit-or-ignore-each-data-folder.md) | 2026-11-13 |
| [0014](0014-save-each-session-once-with-subagent-output.md) | Save each session once, on demand or at its end, including subagent output | accepted; on-demand command and hook superseded by [0018](0018-ask-before-saving-a-session.md) | 2026-11-20 |
| [0015](0015-libraries-in-libs-folder.md) | Keep libraries and dataset contracts in `libs/` | accepted | 2026-11-20 |
| [0016](0016-commit-or-ignore-each-data-folder.md) | Decide per dataset whether `data/<dataset>/` is committed or git-ignored | accepted | 2026-11-20 |
| [0017](0017-finish-feature-branches-with-one-command.md) | Finish a feature branch with one command, and never delete `main` | accepted; the command superseded by [0025](0025-choose-a-branching-strategy-per-project.md) | 2026-11-20 |
| [0018](0018-ask-before-saving-a-session.md) | Ask before saving a session at its end; save on demand with the bb-session-tools plugin | accepted; always asking superseded by [0026](0026-choose-per-project-whether-sessions-are-saved.md) | 2026-11-29 |
| [0019](0019-one-ci-gate-for-every-language.md) | One CI gate for every language: the pre-commit job, with each language's toolchain set up | accepted | 2026-12-04 |
| [0020](0020-number-adrs-by-owner.md) | Number ADRs by owner: the template uses 0001–0999, the project 1000 and up | accepted | 2026-12-04 |
| [0021](0021-default-guardrails-per-language.md) | Set up a fixed list of deterministic guardrails per language, and validate against it | accepted | 2026-12-04 |
| [0022](0022-e2e-tests-in-their-own-ci-job.md) | Run e2e tests in their own CI job, per affected app, with one required check | proposed | 2026-12-04 |
| [0023](0023-enforce-complexity-and-coupling-metrics.md) | Enforce complexity and coupling metrics with deterministic gates, and never let them get worse | proposed | 2026-12-04 |
| [0024](0024-split-checks-into-pre-commit-pre-push-and-ci.md) | Split the language checks into pre-commit, pre-push and CI layers, when commits get slow | proposed (deferred) | 2026-12-04 |
| [0025](0025-choose-a-branching-strategy-per-project.md) | Choose a branching strategy per project, and let one file decide it | accepted | 2026-12-07 |
| [0026](0026-choose-per-project-whether-sessions-are-saved.md) | Choose per project whether sessions are saved at their end, and start with "don't save" | accepted | 2026-12-07 |
| [0027](0027-keep-always-loaded-instructions-small.md) | Keep the always-loaded instructions small | accepted | 2026-12-08 |

## Project ADRs (1000 and up)

| ADR | Decision | Status | Date |
|-----|----------|--------|------|
| [1018](1018-add-ontology-diagram-editor-app.md) | Add the ontology-diagram-editor app | accepted; renamed to `ontology-editor` by [1028](1028-rename-ontology-diagram-editor-to-ontology-editor.md) | 2026-11-29 |
| [1019](1019-introduce-js-ts-and-its-quality-gate.md) | Introduce TypeScript/JavaScript and its quality gate | accepted; CI job superseded by [0019](0019-one-ci-gate-for-every-language.md) | 2026-11-29 |
| [1020](1020-ontology-checks-as-node-scripts-in-tools.md) | Ontology checks are Node scripts in `tools/ontology/`, tested with `node:test` | accepted | 2026-11-30 |
| [1021](1021-add-domain-ai-expert-app.md) | Add the domain-ai-expert app | accepted | 2026-12-03 |
| [1022](1022-uat-sets-beside-the-ontology-run-through-the-app-command.md) | Keep ontology UAT sets beside the ontology, and run them through the app's eval command with paths from the caller | accepted | 2026-12-03 |
| [1023](1023-speed-limits-in-tests-scale-by-a-ci-factor.md) | Speed limits in unit tests scale by a CI factor | accepted | 2026-12-04 |
| [1024](1024-one-directory-per-ontology-version-gated-by-its-uats.md) | Keep each ontology version in its own directory, and block commits that break its UATs (amends 1022) | accepted | 2026-12-05 |
| [1025](1025-build-ontologies-from-statements.md) | Build ontologies from statements, with the statement file in place of a spec | accepted | 2026-12-07 |
| [1026](1026-run-browser-tests-on-linux-and-mac-screenshots-nightly.md) | Run the browser tests on Linux for every pull request, and the Mac screenshot tests nightly | accepted | 2026-12-22 |
| [1027](1027-run-webkit-tests-in-playwrights-image.md) | Run the WebKit tests in Playwright's image, in two parts (changes the setup of 1026) | accepted | 2026-12-22 |
| [1028](1028-rename-ontology-diagram-editor-to-ontology-editor.md) | Rename the app ontology-diagram-editor to ontology-editor | accepted | 2026-12-23 |
