# Spec 0026 · Run the browser tests automatically on every pull request

- **Status:** implemented
- **Scope:** system
- **Idea:** [0026-run-browser-tests-in-ci](../../ideas/0026-run-browser-tests-in-ci.md)
- **Last updated:** 2026-12-22

## Problem
CI runs the unit tests but not the browser tests. Those run only when someone starts them on a Mac, so a change can reach `main` with a broken editor, above all in Safari's engine.

## Goals
- Every pull request runs the browser tests, can't be merged while they fail, and merges by itself when they pass.
- No pull request waits for a Mac.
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
| FR-1 | Every pull request, every push to `main` and a manual start run the browser tests on Linux. | must |
| FR-2 | Every app with an `e2e` script is tested: `ontology-diagram-editor` in Chromium and WebKit, and `domain-ai-expert` in Chromium. | must |
| FR-3 | One check, `E2E tests`, fails when any app fails, and `main` requires it. | must |
| FR-4 | A failed run keeps its traces and screenshot differences for at least 7 days. | must |
| FR-5 | The three Mac screenshot tests run every night on GitHub's Macs and never block a pull request. | must |
| FR-6 | Speed limits in browser tests are three times as wide in CI (ADR-1023), and exact when run by hand. | must |

## Apps and shared data affected
CI and `tools/bootstrap-github.sh`. In the apps, at most tests and screenshot baselines change. No dataset, contract, library or environment variable changes.

## Non-functional requirements
- **Security:** the rules of ADR-0008; fork pull requests get no secrets.
- **Cost:** none, because the repository is public.

- **Speed:** a slow Ubuntu package server does not delay the browser tests, and they take no longer than the other checks of a pull request, about 3 minutes.

## Acceptance criteria
- [x] AC-1 (FR-1): the workflow starts for every pull request, with no path filter and no secrets.
- [x] AC-2 (FR-2): the workflow holds every app with an `e2e` script, and the editor runs in both browsers on Linux.
- [x] AC-3 (FR-3): `E2E tests` always reports, and is a required check on `main`.
- [x] AC-4 (FR-2): a run on a pull request passes in both browsers.
- [x] AC-5 (FR-4): a failed run has a downloadable artifact with the traces and pictures.
- [x] AC-6 (FR-5): every screenshot test is part of the nightly run on a pinned macOS version, and the three tests pass there. _Passed on 2026-12-22 on `macos-26-intel`, with the baselines unchanged._
- [x] AC-7 (FR-6): the CI job sets the factor, and every speed limit in the browser tests goes through `budget`.
- [x] AC-8 (Speed): no job installs system packages, WebKit's tests are split into parts that together hold every test, and a pull request's browser tests finish in about 3 minutes.

## Edge cases and failure modes
- A new app with an `e2e` script that is missing from the workflow fails AC-2's test.
- A new macOS version on GitHub's machines can change fonts. The version is pinned, so this happens only when someone changes it.

## Open questions
_None._
