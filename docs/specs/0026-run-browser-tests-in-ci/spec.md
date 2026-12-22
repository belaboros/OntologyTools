# Spec 0026 · Run the browser tests automatically on every pull request

- **Status:** approved
- **Scope:** system
- **Idea:** [0026-run-browser-tests-in-ci](../../ideas/0026-run-browser-tests-in-ci.md)
- **Last updated:** 2026-12-22

## Problem
CI runs the unit tests but not the browser tests. Those run only when someone starts them on a Mac, so a change can reach `main` with a broken editor, above all in Safari's engine.

## Goals
- Every pull request runs the browser tests, and can't be merged while they fail.
- Claude can read a failure and its screenshots without the user's Mac.

## Non-goals
- Tests that call Claude or need an API key.
- The four tests that need the draw.io desktop app; they stay skipped in CI.
- Screenshot baselines for Linux or WebKit.

## Users and scenarios
1. As the maintainer, I see on the pull request whether the apps still work in Chromium and WebKit.
2. As Claude, I read the failed test, its trace and its screenshot difference, and fix the cause.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | Every pull request, every push to `main` and a manual start run the browser tests on GitHub's macOS machines. | must |
| FR-2 | Every app with an `e2e` script is tested: `ontology-diagram-editor` in Chromium and WebKit, with its three screenshot tests, and `domain-ai-expert` in Chromium. | must |
| FR-3 | One check, `E2E tests`, fails when any app fails, and `main` requires it. | must |
| FR-4 | A failed run keeps traces and screenshot differences for 7 days. | must |

## Apps and shared data affected
CI and `tools/bootstrap-github.sh`. In the apps, at most tests and screenshot baselines change. No dataset, contract, library or environment variable changes.

## Non-functional requirements
- **Security:** the rules of ADR-0008; fork pull requests get no secrets.
- **Cost:** none, because the repository is public.

## Acceptance criteria
- [x] AC-1 (FR-1): the workflow starts for every pull request, with no path filter and no secrets.
- [x] AC-2 (FR-2): the workflow holds every app with an `e2e` script, and the editor runs in both browsers on a pinned macOS version.
- [ ] AC-3 (FR-3): `E2E tests` always reports, and is a required check on `main`.
- [ ] AC-4 (FR-2): a run on a pull request passes, and its log shows the three screenshot tests as run, not skipped.
- [ ] AC-5 (FR-4): a failed run has a downloadable artifact with the traces and pictures.

## Edge cases and failure modes
- A new app with an `e2e` script that is missing from the workflow fails AC-2's test.
- A new macOS version on GitHub's machines can change fonts. The version is pinned, so this happens only when someone changes it.

## Open questions
_None._
