# ADR-1022: Keep ontology UAT sets beside the ontology, and run them through the app's eval command with paths from the caller

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-03
- **Related:** idea [0010](../../ideas/0010-departments-and-lab-budget.md) (Q15–Q17, Q19); spec and plan [0010](../../specs/0010-departments-and-lab-budget/plan.md); ADR-0010, ADR-0013, ADR-0016, ADR-1020, ADR-1021

## Context
Spec 0010 adds a UAT set (questions, statements with expected verdicts, required IRIs) for the ACME ontology in `data/ontology-acme-analytical-platform/UAT/`. It has to run in two ways. In `npm test` it runs free and offline: the domain-ai-expert reasoner checks every reference hypothesis on v3. On demand it runs live against Claude through `npm run eval -w apps/domain-ai-expert`.

`data/ontology-acme-analytical-platform/` is not a registered dataset. It has no contract and no owning app, and it is now committed (ADR-0016). The diagram editor writes layout files beside the ontologies, and both apps read any `.ttl` whose path the user gives them (`npm start <file.ttl>`). Rule 6 and ADR-0013 say that an app reads shared data only through a dataset contract. The reasoner that has to check the UAT lives inside the app (domain-ai-expert/ADR-1001), and tools must not import app code.

## Decision
We will:
1. Keep an ontology's UAT set **beside the ontology**, in `data/<folder>/UAT/`, in the domain-ai-expert golden format. It is committed with the ontology and is not a registered dataset.
2. Never hard-code a `data/` path in an app. The domain-ai-expert eval command **gets every file from its caller**: `--golden <file>`, `--ontology <file>` and `--pass-rate <percent>`. It also gets an `--offline` mode that checks a golden file against an ontology with the reasoner only. That mode needs no API key and makes no network call. This is the same pattern as `npm start <file.ttl>`.
3. Wire data to the app in **repo tooling**. A `node:test` suite in `tools/ontology/` (ADR-1020) starts the app's eval command **as a child process** with the data paths. It never imports app code. `dependency-cruiser` keeps checking that `tools/` imports no app.
4. Make suites on committed ontology data **fail, not skip**, when the file is missing (ADR-1020 point 4 still applies to git-ignored data).

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Register `ontology-acme-analytical-platform` as a dataset with a contract and an owning app | Fits ADR-0013 to the letter | No app writes the ontology (people edit it by hand). The editor's layout files would need a second owner. A contract for a hand-edited OWL file adds a lot of ceremony for little gain | Too heavy for a hand-edited reference file |
| A Vitest test inside domain-ai-expert that reads `../../data/…/UAT/*.yaml` and v3 | Simplest code | The app hard-codes a shared data path, which breaks rule 6, and its tests then depend on one ontology's content | Couples the app to one dataset |
| A `tools/` test that imports the app's reasoner (`.ts`) | No child process | Tools import app internals, which is a boundary that `lint:deps` should forbid. Any refactor of the app breaks the tools | Breaks the app's encapsulation |
| A UAT set inside the app (`apps/domain-ai-expert/eval/`) | Next to the existing golden set | The UAT belongs to the ontology, not the app. The user asked for it in `data/…/UAT/` (Q15) | Against the user's choice |

## Consequences
- **Positive:** the app stays free of data paths. The UAT is versioned with the ontology it tests. The same command runs offline (CI) and live (acceptance). Other ontologies can get UAT sets without any app change.
- **Negative / trade-offs:** `npm test` of `tools/` now needs the app's dependencies installed (`npm install` at the root already does this). The offline check runs the app's TypeScript through Node's type stripping, as the app's own `npm run eval` does. The eval command's options become an interface that repo tooling relies on.
- **Follow-up:** `apps/domain-ai-expert/CLAUDE.md` (eval options), `apps/domain-ai-expert/docs/architecture/` (golden-eval may depend on evidence-tools, reasoner and ontology-graph), `tools/ontology/README.md`, and the Conventions in the root `CLAUDE.md`. No change to the root `components.json`: the UAT folder is not a dataset, and `tools/` is not a component.
