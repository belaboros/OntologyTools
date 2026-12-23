# Shared runtime data

Default location of the shared datasets at runtime (`SHARED_DATA_DIR=data` in the root `.env`). Each dataset lives in `data/<dataset>/`, has exactly one owning app (its only writer) and is described by its contract in [libs/contracts/](../libs/contracts/README.md) (ADR-0013). Point `SHARED_DATA_DIR` somewhere else (an absolute path, a mounted volume) to share data between machines or containers.

## In git or not (ADR-0016)

The developer decides for each `data/<dataset>/` whether it is committed. `data/` is committed by default; a dataset that must stay out of git gets a `/data/<dataset>/` line at the end of the root [.gitignore](../.gitignore). The choice is `"git": "commit"` or `"git": "ignore"` on the dataset in [docs/architecture/components.json](../docs/architecture/components.json); `tools/monorepo/new.sh dataset` asks for it and adds the `.gitignore` line, and `tools/monorepo/system-map.sh` checks that the two agree.

- **ignore** if the data is large, holds personal or confidential data, changes on every run, or its owner can rebuild it. If unsure, ignore.
- **commit** if it is small, safe to publish and a fresh clone (or CI) needs it: seed data, reference lists, fixtures.

To change the choice later, edit `git` in `components.json` and the `.gitignore` line together; when switching to `ignore`, also run `git rm -r --cached data/<dataset>` (it stays in history).

## Ontology directories (spec 0015, ADR-1024)

Ontologies edited by hand live here too, one directory per version. They are committed, but they are not registered datasets (ADR-1022): no app writes them and they have no contract.

**Name.** A directory directly under `data/` whose name matches `ontology-<slug>-v<MAJOR>.<MINOR>` is an ONTOLOGY_DIRECTORY, for example `data/ontology-acme-analytical-platform-v4.0/`. `<slug>` is kebab-case; `MAJOR` and `MINOR` are non-negative integers. Other directories (`ontology-example/`) are ignored by everything below.

**Contents.**

| Path | Required | What it is |
|------|----------|------------|
| `ontology.owl.ttl` | yes, and it must parse as Turtle | The ontology |
| `UAT/*.yaml`, `UAT/*.yml` | at least one | UAT sets in the golden format of the domain-ai-expert ([apps/domain-ai-expert/eval/golden.yaml](../apps/domain-ai-expert/eval/golden.yaml)). Each runs against the `ontology.owl.ttl` of the same directory; no header line names the ontology. Other files in `UAT/` (a `README.md`) are ignored |
| `ontology.owl.ttl.L<n>.json` | no | The diagram editor's layout for level `n`, saved beside the file |
| `statements/` | no | The user's statements the ontology is built from, one `NNNN-slug.md` each, written by `/add-statement`, `/define-term`, `/define-relation`, `/change-term`, `/change-relation` and `/remove-relation` (ADR-1025). Not checked by the hook |
| `reasoner/` | no | Offline-only reasoner checks: every `*.yaml`/`*.yml` other than `mutations.yaml` is a golden file that must pass; `mutations.yaml` lists mutations (`id`, `uat`, `remove`: exact texts that must each occur once in `ontology.owl.ttl`, `mustFail`: item ids of that UAT). `npm test` removes the texts from a copy of the ontology and expects those items to fail. When a hand edit makes a mutation's text disappear, update or delete the mutation |

A directory without `ontology.owl.ttl`, with one that does not parse, or without a UAT file is invalid: the hook, the script and `npm test` report it with what is missing.

**The commit hook.** The `ontology-uat` hook in [.pre-commit-config.yaml](../.pre-commit-config.yaml) ([tools/ontology/uat-hook.mjs](../tools/ontology/uat-hook.mjs)) checks every ONTOLOGY_DIRECTORY that has a staged file (added, changed, renamed into it or deleted from it): it validates the directory and runs each of its UATs offline (reasoner only, no API key, no network). An invalid directory or a failing UAT item blocks the commit. Directories without staged changes, and directories the commit deletes entirely, are not checked. It runs no file under `reasoner/`. CI runs every hook on all files, so it checks every directory. `npm test` also runs every directory's UATs and `reasoner/` checks offline ([tools/ontology/ontology-uat.test.mjs](../tools/ontology/ontology-uat.test.mjs)).

**Running the UATs by hand.** From the repo root:

```sh
./scripts/20_run_all_UAT.sh --offline                                       # every ONTOLOGY_DIRECTORY, offline (free)
./scripts/20_run_all_UAT.sh --offline data/ontology-acme-analytical-platform-v4.0   # one or more directories
./scripts/20_run_all_UAT.sh --pick --offline                                # choose from a numbered list (numbers, or "all")
./scripts/20_run_all_UAT.sh data/ontology-acme-analytical-platform-v4.0     # live against Claude (costs money, needs ANTHROPIC_API_KEY)
```

The live run is the acceptance step; it is never run by the hook or CI. Exit codes: `0` all passed, `1` a UAT failed or a directory is invalid, `2` no `ANTHROPIC_API_KEY` (live), `64` bad usage or a bad pick. `./scripts/20_run_all_UAT.sh --help` lists the options.

**Version rules (guidance, not enforced by tooling).**

- **Breaking change → next MAJOR.** A change that makes an already-committed UAT fail is a breaking change. Do not edit the old UAT to make it pass: copy the directory to `…-v<MAJOR+1>.0/` (for example `ontology-acme-analytical-platform-v5.0/`), make the change and adapt the UATs there. The hook's message says so when it blocks a commit.
- **Non-breaking change → MINOR, optional.** A change that keeps every committed UAT passing may bump MINOR by renaming the directory in place: `git mv data/ontology-acme-analytical-platform-v4.0 data/ontology-acme-analytical-platform-v4.1`. So normally there is one directory per MAJOR version. When you rename or add a MAJOR, update the paths that name the current ACME version (the check defaults in [tools/ontology/acme-check.mjs](../tools/ontology/acme-check.mjs) and `tools/ontology/layout-0015.test.mjs`) in the same commit.

Older ACME versions (v1–v3 in the former flat folder) are in git history only.

## Sample user manuals

[user-manuals-maple-court/](user-manuals-maple-court/README.md) holds three short, invented user manuals with planted mis-alignments, an answer key and test questions. They are test material for applications that build an ontology from user manuals. The manuals are fictional and for educational purposes. The folder also holds the ontology built from them, with the decisions behind it, written by the [UserManual2Ontology prototype](../prototypes/usermanual2ontology-workbench/README.md). It is committed and, while the application is a prototype, not a registered dataset.
