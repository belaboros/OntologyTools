# ADR-1026: Run the browser tests on Linux for every pull request, and the Mac screenshot tests nightly

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-22
- **Related:** spec [0026](../../specs/0026-run-browser-tests-in-ci/spec.md); follows the proposed template [ADR-0022](0022-e2e-tests-in-their-own-ci-job.md) except where stated; an exception to the one gate of [ADR-0019](0019-one-ci-gate-for-every-language.md)

## Context
The browser tests ran only by hand on the maintainer's Mac. Three of them compare screenshots with baselines made by Chromium on macOS, and are skipped on other systems.

The first version of this decision, never merged, ran everything on GitHub's Macs for each pull request. On 2026-12-22 GitHub twice had no free arm64 Mac and cancelled the job after 15 minutes. The maintainer needs fast feedback, so a pull request must not wait for a Mac.

## Decision
1. `.github/workflows/e2e.yml` runs the `e2e` script of every app on **Linux**, on `pull_request`, on `push` to `main` and on demand, in one job per app and browser. The diagram editor runs in Chromium and WebKit.
2. A last job, `E2E tests`, always reports. It is the only browser check that `main` requires, so adding an app doesn't change the protection.
3. **All apps run every time**, unlike ADR-0022 point 2: there are two apps, and the machines are free for a public repository.
4. `.github/workflows/mac-screenshots.yml` runs the tests tagged `@mac-screenshot` **every night** on a pinned macOS version, on GitHub's Intel Macs. It blocks nothing.
5. Speed limits in browser tests use `budget(ms)` too, with `PERF_BUDGET_FACTOR: "3"` in `e2e.yml` (ADR-1023). A shared machine took up to 92 ms for a drag step with a limit of 50 ms. Run by hand, the exact limits apply.
6. No secrets, and never `pull_request_target`.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| GitHub's Macs for each pull request | Screenshots checked before the merge | Slow, and arm64 Macs are often not available | Blocks merges at random |
| The maintainer's Mac as GitHub's machine | No queue; matches the baselines exactly | The repository is public, so a stranger's pull request could run code on it | Unsafe |
| Linux baselines for the screenshots | Checked on each pull request | A second set of pictures to refresh after each visual change | Not needed while the nightly run exists |

## Consequences
- **Positive:** a change that breaks an app in Chromium or WebKit can't be merged, and no pull request waits for a Mac.
- **Negative / trade-offs:** a change in how a diagram looks can reach `main` and is found the next morning. WebKit on Linux is not exactly Safari on a Mac. GitHub emails a failed nightly run only to the person who last changed its schedule.
- **Follow-up:** none. `main` requires `E2E tests` since 2026-12-22, and `tools/bootstrap-github.sh` sets it.
