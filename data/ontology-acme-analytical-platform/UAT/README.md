# UAT sets for the ACME ontology

User acceptance tests for changes to the ACME analytical platform ontology. Each file is a set of questions and statements, with the answers the domain-ai-expert must give about the ontology. The files use the golden format of [apps/domain-ai-expert/eval/golden.yaml](../../../apps/domain-ai-expert/eval/golden.yaml). They are run through the app's eval command, which gets the file paths from the caller (root [ADR-1022](../../../docs/architecture/adr/1022-uat-sets-beside-the-ontology-run-through-the-app-command.md)). This folder is committed, but it is not a registered dataset.

Each UAT file names the ontology it runs against on its first line: `# ontology: <file.owl.ttl>`, a file in the folder above `UAT/`. To run every UAT set under `data/*/UAT/` and get a summary per set (questions passed, failed and total), run from the repo root:

```sh
./20_run_all_UAT.sh            # live against Claude, every item must pass (costs money)
./20_run_all_UAT.sh --offline  # free: reasoner-only check, no API key
```

| File | Spec | Ontology |
|------|------|----------|
| [uat-0010-departments-and-lab-budget.yaml](uat-0010-departments-and-lab-budget.yaml) | [0010](../../../docs/specs/0010-departments-and-lab-budget/spec.md): departments, team membership, the CollectiveLabBudget | [acme-analytical-platform-v3.owl.ttl](../acme-analytical-platform-v3.owl.ttl) |
| [uat-0011-workload-budget.yaml](uat-0011-workload-budget.yaml) | [0011](../../../docs/specs/0011-workload-budget/spec.md): the WorkloadBudget, funded PlatformResources, Approval1 | [acme-analytical-platform-v3.owl.ttl](../acme-analytical-platform-v3.owl.ttl) |
| [uat-0013-personal-engineer-budget.yaml](uat-0013-personal-engineer-budget.yaml) | [0013](../../../docs/specs/0013-personal-engineer-budget/spec.md): engineers, the PersonalEngineerBudget (LearningBudget), team and personal PlatformResources | [acme-analytical-platform-v3.owl.ttl](../acme-analytical-platform-v3.owl.ttl) |

## Offline check (free, part of `npm test`)

This check uses the app's reasoner only. It does not call Claude and needs no API key. It checks that every IRI an item names exists in the ontology, and that each statement's reference hypothesis gives the expected verdict. Run from the repo root, one command per set:

```sh
node apps/domain-ai-expert/src/eval/main.ts --offline \
  --golden data/ontology-acme-analytical-platform/UAT/uat-0010-departments-and-lab-budget.yaml \
  --ontology data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl
node apps/domain-ai-expert/src/eval/main.ts --offline \
  --golden data/ontology-acme-analytical-platform/UAT/uat-0011-workload-budget.yaml \
  --ontology data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl
node apps/domain-ai-expert/src/eval/main.ts --offline \
  --golden data/ontology-acme-analytical-platform/UAT/uat-0013-personal-engineer-budget.yaml \
  --ontology data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl
```

`npm test` runs the same checks through [tools/ontology/uat-0010.test.mjs](../../../tools/ontology/uat-0010.test.mjs), [tools/ontology/uat-0011.test.mjs](../../../tools/ontology/uat-0011.test.mjs) and [tools/ontology/uat-0013.test.mjs](../../../tools/ontology/uat-0013.test.mjs). Exit code: 0 when every item passes, 1 otherwise (including a file that cannot be read or parsed).

## Live run against Claude (costs money, on demand)

This is the acceptance step. It asks Claude every item through the domain-ai-expert, with `ANTHROPIC_API_KEY` from the root `.env`. Every item must pass. The live run is never part of CI. Run from the repo root, one command per set:

```sh
tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- --golden data/ontology-acme-analytical-platform/UAT/uat-0010-departments-and-lab-budget.yaml --ontology data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl --pass-rate 100
tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- --golden data/ontology-acme-analytical-platform/UAT/uat-0011-workload-budget.yaml --ontology data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl --pass-rate 100
tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- --golden data/ontology-acme-analytical-platform/UAT/uat-0013-personal-engineer-budget.yaml --ontology data/ontology-acme-analytical-platform/acme-analytical-platform-v3.owl.ttl --pass-rate 100
```

| Exit code | Meaning |
|-----------|---------|
| 0 | Every item passed |
| 1 | At least one item failed |
| 2 | `ANTHROPIC_API_KEY` is not set |
| 64 | Bad command line |

Claude's answers vary from run to run. If one item fails, run it again on its own before you change the model. Add `--only <id>` to the command above, for example `--only S3` or `--only Q2-how-budget-works` (0010), `--only S5` (0011), or `--only S4` (0013). Keep the pass rule at 100 %.
