# ADR-0020: Ontology checks are Node scripts in `tools/ontology/`, tested with `node:test`

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-11-30
- **Related:** idea [0005](../../ideas/0005-environment-promotion-steps.md) (Q12, Q13, Q15); spec and plan [0005](../../specs/0005-environment-promotion-steps/plan.md); ADR-0010, ADR-0015, ADR-0016, ADR-0019

## Context
Spec 0005 adds a new version (v4) of the ACME analytical platform ontology, a Turtle file in `data/ontology-acme-analytical-platform/`. That folder is not a registered dataset: it has no contract and no owning app, and it is git-ignored until its owner decides to commit it (ADR-0016, idea Q13). The spec asks for one command that checks the file: that every new class, property and individual is there, that nothing from v3 was lost, and that the stated order of the steps agrees with a property chain. The check needs a Turtle parser (N3.js, chosen in Q12) and has to be tested itself (AC-9).

Nothing else uses the check, the spec rules out app changes, and the data has no owner app, so the check belongs neither in an app nor in a library. The repo already keeps its own scripts in `tools/` as plain `.mjs` (for example `tools/quality/js-ts/metrics.mjs`), and the root `npm test` so far only runs the workspaces' tests.

## Decision
We will:
1. Put ontology checks in `tools/ontology/` as plain Node `.mjs` scripts with JSDoc, no build step, sharing helpers through `tools/ontology/turtle.mjs`.
2. Declare `n3` as a root devDependency, pinned to the version the diagram editor pins (2.13.12), so `tools/` does not rely on npm hoisting a workspace's dependency.
3. Test them with Node's built-in `node:test` (`tools/**/*.test.mjs`), run by `npm run test:tools`, and make the root `npm test` run the workspaces' tests and then `test:tools`.
4. Let a test suite that needs git-ignored data **skip with a message** when the data is absent (CI, fresh clones), instead of failing. Once the data is committed, the suite runs in CI with no code change.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Check inside the diagram editor (Vitest) | Test runner and N3.js already there | Spec rules out app changes; the editor would own data it does not write | Breaks app boundaries (ADR-0010) |
| New library `libs/ontology-checks` | Reusable; boundary-checked as a component | `/scaffold` and a `components.json` entry for one script no app imports | Too early; revisit when a second check appears |
| SHACL or SPARQL (rdf-validate-shacl, Comunica) | Declarative | New dependencies; cannot express the v3 hash, v3 ⊆ v4 or the chain agreement, so code is needed anyway | Two mechanisms instead of one |
| Vitest at the root for tools | Same runner as the app | A new root dependency and config for a few `.mjs` tests | `node:test` ships with Node 22 |
| Fail (not skip) when the data is absent | Never silently skipped | CI and fresh clones would always fail | The data is git-ignored by the owner's choice |

## Consequences
- **Positive:** the ontology check runs with one command, offline, and its test runs with every `npm test`; no app or component changes.
- **Negative / trade-offs:** while the data folder is git-ignored, CI only proves that the suite skips; the cases run on the author's machine (and in `/review-spec`). `n3` is declared twice (root and editor), kept on the same version so npm dedupes it.
- **Follow-up:** root `package.json` (`n3`, `check:promotion-steps`, `test:tools`, `test`); `tools/ontology/README.md`; the commands in the root `CLAUDE.md` Conventions. No `components.json` or `architecture.md` change: `tools/` is repo tooling, not a component, and `npm run lint:deps` keeps checking it for cycles. If a second ontology check appears, move `tools/ontology/turtle.mjs` into a library.
