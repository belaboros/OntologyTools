# Spec 0032 · Start scripts with live reload

- **Status:** implemented
- **Scope:** system
- **Idea:** [0032-start-scripts-with-live-reload](../../ideas/0032-start-scripts-with-live-reload.md); its messages are the user's approval
- **Last updated:** 2026-12-23

## Goal
One start script per app at the root of the repo, for daily work and for working on the code. The scripts that run all tests are in `scripts/`.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | `10_run_OntologyEditor.sh` and `11_run_DomainAiExpert.sh` start with live reload. With the word `no-live-reload`, before or after the other arguments, they start the app as before. All other arguments work in both modes. `12_dev_OntologyEditor.sh` is removed. | must |
| FR-2 | With live reload, a saved code change shows at once: a change of the page reloads it, a change of the server's code restarts the server and then reloads the page. | must |
| FR-3 | A comment in each script explains `no-live-reload`. | must |
| FR-4 | `20_run_all_UAT.sh` and `21_run_all_E2E.sh` are in `scripts/` and run from any folder. | must |

## Design
- **ontology-editor:** `npm run dev` exists already ([spec 0027](../../../apps/ontology-editor/docs/specs/0027-live-reload-and-affected-tests/spec.md)).
- **domain-ai-expert:** gets `npm run dev` with the same design (`ontology-editor/ADR-1021`): Vite in front of the normal server. The code is a copy in `dev/`, because apps don't import from each other. Port 5174 or the next free one.

## Limits
- A restart of the server of domain-ai-expert ends the open chats, because they are only in its memory. Use `no-live-reload` for a long chat while the code changes.

## Acceptance criteria
- [x] AC-1 (FR-1): each script starts in both modes with its other arguments. Check: by hand, 2026-12-23.
- [x] AC-2 (FR-2): `npm run dev` of domain-ai-expert serves the sources with live reload and passes the API through. Check: `apps/domain-ai-expert/test/unit/dev/dev-command.test.ts`.
- [x] AC-3 (FR-2): a saved server file restarts the server. Check: the same file.
- [x] AC-4 (FR-1): stopping the command stops its server; a bad command line gives 64. Check: the same file.
- [x] AC-5 (FR-4): the UAT script passes from its new place. Check: `tools/ontology/run-all-uat.test.mjs`.
