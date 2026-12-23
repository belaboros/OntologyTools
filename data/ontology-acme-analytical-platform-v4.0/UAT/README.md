# UAT sets for the ACME ontology v4.0

User acceptance tests for the ACME analytical platform ontology, version 4.0. Each file is a set of questions and statements, with the answers the domain-ai-expert must give about the ontology. The files use the golden format of [apps/domain-ai-expert/eval/golden.yaml](../../../apps/domain-ai-expert/eval/golden.yaml). They are run through the app's eval command, which gets the file paths from the caller (root [ADR-1022](../../../docs/architecture/adr/1022-uat-sets-beside-the-ontology-run-through-the-app-command.md), amended by [ADR-1024](../../../docs/architecture/adr/1024-one-directory-per-ontology-version-gated-by-its-uats.md)).

This folder belongs to the ONTOLOGY_DIRECTORY `data/ontology-acme-analytical-platform-v4.0/`. Every UAT file here runs against [../ontology.owl.ttl](../ontology.owl.ttl), the ontology of the same directory. The layout, the pre-commit hook that runs these UATs and the version rules are described in "Ontology directories" in [data/README.md](../../README.md).

| File | Spec |
|------|------|
| [uat-0010-departments-and-lab-budget.yaml](uat-0010-departments-and-lab-budget.yaml) | [0010](../../../docs/specs/0010-departments-and-lab-budget/spec.md): departments, team membership, the CollectiveLabBudget |
| [uat-0011-workload-budget.yaml](uat-0011-workload-budget.yaml) | [0011](../../../docs/specs/0011-workload-budget/spec.md): the WorkloadBudget, funded PlatformResources, Approval1 |
| [uat-0013-personal-engineer-budget.yaml](uat-0013-personal-engineer-budget.yaml) | [0013](../../../docs/specs/0013-personal-engineer-budget/spec.md): engineers, the PersonalEngineerBudget (LearningBudget), team and personal PlatformResources |
| [uat-0017-uses-platform-service.yaml](uat-0017-uses-platform-service.yaml) | [0017](../../../docs/specs/0017-uses-platform-service/spec.md): who uses the PlatformServices |

Reasoner-only checks that are not acceptance tests (inferences, and mutations that show which axiom a UAT item depends on) live in [../reasoner/](../reasoner/). They run offline in `npm test`, never live.

## Run them with the script

From the repo root:

```sh
./scripts/20_run_all_UAT.sh --offline data/ontology-acme-analytical-platform-v4.0   # free: reasoner-only check, no API key
./scripts/20_run_all_UAT.sh data/ontology-acme-analytical-platform-v4.0             # live against Claude, every item must pass (costs money)
./scripts/20_run_all_UAT.sh --offline                                               # every ONTOLOGY_DIRECTORY
./scripts/20_run_all_UAT.sh --pick                                                  # choose directories from a numbered list
```

The script prints, per UAT file, `PASSED`, `FAILED` or `ERROR` with the questions passed, failed and total.

## Offline check (free, part of the commit hook and `npm test`)

This check uses the app's reasoner only. It does not call Claude and needs no API key. It checks that every IRI an item names exists in the ontology, and that each statement's reference hypothesis gives the expected verdict. The `ontology-uat` pre-commit hook runs it when a commit changes this directory; `npm test` runs it for every ONTOLOGY_DIRECTORY through [tools/ontology/ontology-uat.test.mjs](../../../tools/ontology/ontology-uat.test.mjs). One file by hand, from the repo root:

```sh
node apps/domain-ai-expert/src/eval/main.ts --offline \
  --golden data/ontology-acme-analytical-platform-v4.0/UAT/uat-0010-departments-and-lab-budget.yaml \
  --ontology data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl
```

Exit code: 0 when every item passes, 1 otherwise (including a file that cannot be read or parsed).

## Live run against Claude (costs money, on demand)

This is the acceptance step. It asks Claude every item through the domain-ai-expert, with `ANTHROPIC_API_KEY` from the root `.env`. Every item must pass. The live run is never part of the commit hook or CI. One file by hand, from the repo root:

```sh
tools/env/with-env.sh domain-ai-expert -- npm run eval -w apps/domain-ai-expert -- --golden data/ontology-acme-analytical-platform-v4.0/UAT/uat-0010-departments-and-lab-budget.yaml --ontology data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl --pass-rate 100
```

| Exit code | Meaning |
|-----------|---------|
| 0 | Every item passed |
| 1 | At least one item failed |
| 2 | `ANTHROPIC_API_KEY` is not set |
| 64 | Bad command line |

Claude's answers vary from run to run. If one item fails, run it again on its own before you change the model. Add `--only <id>` to the command above, for example `--only S3` or `--only Q2-how-budget-works` (0010), `--only S5` (0011), or `--only S4` (0013). Keep the pass rule at 100 %.
