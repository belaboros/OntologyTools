# Spec 0027 · Live reload and a run of only the affected tests

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0027-live-reload-and-affected-tests](../../../../../docs/ideas/0027-live-reload-and-affected-tests.md)
- **Last updated:** 2026-12-22

## Problem
Every code change needs a full build and a restart of the app before it can be seen, and the unit tests always run in full.

## Goals
- A saved code change shows in the open app within a second or two.
- One command runs only the unit tests that a change affects.

## Non-goals
- Any change to `npm start`, which still builds and serves `dist/ui`.
- The checks on GitHub (spec 0026).
- Choosing the affected end-to-end tests: they use the built app, so their imports don't show what a change affects.
- Keeping undo history and the selection over a reload.

## Users and scenarios
1. As the maintainer, I keep the app open while I or Claude change the code, and see each change after it is saved.
2. As Claude, I check a small change with the tests it affects, and leave the full run to the commit hook and CI.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | `npm run dev`, or `./12_dev_OntologyEditor.sh`, starts the app from its sources with the same arguments and environment as `npm start`, on port 5173 or the next free one. | must |
| FR-2 | Saving a UI file updates the open page; the same ontology file opens again. | must |
| FR-3 | Saving server code or the design guide in use restarts the server and reloads the page. | must |
| FR-4 | A broken server or guide does not end the command: it says so and starts again after the next save. At the first start it ends with the app's exit code. | must |
| FR-5 | Stopping the command leaves no process behind. | must |
| FR-6 | `npm run test:changed` runs only the unit tests that the uncommitted changes affect. A change to a file that tests read by path runs them all. | must |

## Apps and shared data affected
This app only, plus the start script `12_dev_OntologyEditor.sh` at the root.

## Non-functional requirements
- **Security:** the page is served on `127.0.0.1` only, and only `src/` and the packages can be read through it. The API keeps the server's sandbox.
- **No new packages.**

## Acceptance criteria
- [x] AC-1 (FR-1): the command serves the source page with live reload, passes the API through, and opens the file given.
- [x] AC-2 (FR-2): in a browser, a saved style and a saved component show without a manual reload, and the same diagram is open again.
- [x] AC-3 (FR-3): a saved guide restarts the server.
- [x] AC-4 (FR-4): a broken guide is survived while running, and gives exit code 78 at the start; a bad command line gives 64.
- [x] AC-5 (FR-5): the server process is gone after the command is stopped.
- [x] AC-6 (FR-6): a change in one component runs a part of the unit tests; a changed design guide runs all of them.

## Edge cases and failure modes
- Unsaved diagram changes: the browser asks before a reload leaves the page, as it does in the normal app. Staying keeps the changes and the old code.
- The normal app can run at the same time, because the ports differ.

## Open questions
_None._
