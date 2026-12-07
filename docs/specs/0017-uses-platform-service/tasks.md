# Tasks 0017 · Show which PlatformServices ProductTeams and Engineers use

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. Write each test first and see it fail, then make it pass. T2 and T3 are committed together, because T2's tests fail until T3.

- [x] T1 · [data] Record the checksums of the four layout files (`shasum data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl.L?.json`) here, before any other change. No task writes to these files — covers the layout non-goal — check: four checksums noted below this task
  - `a5401239ebd95b9cb41f6a5baa9f0633056a1388` L1
  - `39b917fa29649977723e5d232a4d16cfba017dc6` L2
  - `2c56169da7eedf7877ad5010f8e8e5df5df942c9` L3
  - `edae858dbcf07884eb4755e57291a26b62dd58e0` L4
- [x] T2 · [ontology-diagram-editor, tools] Write `apps/ontology-diagram-editor/test/support/print-arrows.ts` as in the plan. Write `tools/ontology/uses-platform-service.test.mjs` with the cases for AC-1, AC-3, AC-4 and AC-5; the AC-5 case starts the script as a child process — covers AC-1, AC-3, AC-4, AC-5 (red) — check: the script prints the `createdBy` arrows of the ACME ontology; AC-1, AC-3 and AC-5 fail because the property is missing; `npm run lint` and `npm run typecheck` pass
- [x] T3 · [data] Edit `ontology.owl.ttl`: the `:usesPlatformService` block after `:creates`, and the definitions of `:PlatformService` and `:allowsCreating`, with the Turtle of the plan — covers AC-1, AC-3, AC-4, AC-5 (green) — check: `node --test tools/ontology/uses-platform-service.test.mjs`
- [x] T4 · [data, tools] Add `UAT/uat-0017-uses-platform-service.yaml`, its row in `UAT/README.md`, and the AC-6 case in `uses-platform-service.test.mjs` (test first). Add the file to the exact list in `run-all-uat.test.mjs` — covers AC-2, AC-6 — check: `./20_run_all_UAT.sh --offline data/ontology-acme-analytical-platform-v4.0` and `npm run test:tools`
- [x] T5 · [data] Add `reasoner/inferences-0017.yaml` (I1 to I3) and `M4-0017-no-chain` in `reasoner/mutations.yaml` — covers AC-2, AC-7 — check: `node --test tools/ontology/ontology-uat.test.mjs`
- [x] T6 · [docs, all] Add the test to `tools/ontology/README.md` and the line about `print-arrows.ts` to `apps/ontology-diagram-editor/CLAUDE.md`. Run the one-time comparison with `0a62f8d` and the commands of AC-8, compare the layout checksums with T1, then run the full gate: `npm run lint`, `npm run typecheck`, `npm test`, `tools/monorepo/system-map.sh --check` — covers AC-4, AC-8 and all others — check: every command exits 0, the comparison shows exactly the lines the plan expects, and the results are recorded here
  - Results (2026-12-07):
    - Comparison with `0a62f8d`: 2 lines with `-` (the old definitions) and 10 with `+` (the new definitions, and 8 statements about `:usesPlatformService`), as planned.
    - AC-8: the UAT files of specs 0010, 0011 and 0013 are unchanged and pass offline; `check:departments` 9 of 9, `check:workload-budget` 8 of 8, `check:personal-engineer-budget` 8 of 8.
    - Offline UATs of v4.0: 4 sets passed, the new one 5 of 5.
    - `npm run lint`, `npm run typecheck`, `npm test` (321 + 682 workspace tests, 119 tool tests) and `tools/monorepo/system-map.sh --check`: exit 0.
    - The checksums of the four layout files equal those of T1.

After T6, for the user: place the new arrows in the editor and save, and run the live UAT (`./20_run_all_UAT.sh data/ontology-acme-analytical-platform-v4.0`, costs money).
