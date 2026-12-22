# ADR-1026: Run every app's browser tests on macOS in CI, behind one required check

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-22
- **Related:** spec [0026](../../specs/0026-run-browser-tests-in-ci/spec.md); follows the proposed template [ADR-0022](0022-e2e-tests-in-their-own-ci-job.md) except where stated; an exception to the one gate of [ADR-0019](0019-one-ci-gate-for-every-language.md)

## Context
The browser tests ran only by hand on the maintainer's Mac. Three of them compare screenshots with baselines made by Chromium on macOS, and are skipped on other systems. ADR-0022 proposes a CI job for browser tests, but leaves the machine open and tests only the apps a pull request touches.

## Decision
1. `.github/workflows/e2e.yml` runs the `e2e` script of every app on `pull_request`, on `push` to `main` and on demand, in one job per app.
2. The jobs run on a **pinned macOS version**, not `macos-latest`, so the screenshots change only when we change the version.
   They use GitHub's Intel Macs (`macos-26-intel`), which are also free for public repositories. On 2026-12-22 GitHub twice had no free arm64 Mac and cancelled the job after 15 minutes ("not acquired by Runner of type hosted … capacity constraints"). [Other projects](https://github.com/orgs/community/discussions/211885) have reported the same since November 2026. A required check must not depend on that.
3. **All apps run every time**, unlike ADR-0022 point 2. There are two apps, and the machines are free for a public repository.
4. There is no nightly run, unlike ADR-0022 point 1, because every change already runs everything.
5. A last job, `E2E tests`, always reports. It is the only browser check that `main` requires, so adding an app doesn't change the protection.
6. No secrets, and never `pull_request_target`.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Linux machines | Faster to start | The three screenshot tests are skipped, or need a second set of baselines | Loses checks we already have |
| arm64 Macs (`macos-26`) | The same processor type as the maintainer's Mac | Often no free machine, see above | Would block merges at random |
| The maintainer's Mac | Matches the baselines exactly | Must be awake; blocks nothing | Not automatic |
| Only the affected apps (ADR-0022) | Fewer minutes | Change detection to build and maintain | Not worth it for two apps |

## Consequences
- **Positive:** a change that breaks an app in Chromium or WebKit can't be merged.
- **Negative / trade-offs:** each pull request waits for the browser tests. If the repository becomes private, macOS minutes cost money. GitHub can run out of Intel Macs too; then the job has to be started again. Fonts on a developer's Mac may differ slightly from the pinned version.
- **Follow-up:** run `tools/bootstrap-github.sh` once after the merge.
