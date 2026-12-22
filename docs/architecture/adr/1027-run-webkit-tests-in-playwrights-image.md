# ADR-1027: Run the WebKit tests in Playwright's image, in two parts

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-22
- **Related:** spec [0026](../../specs/0026-run-browser-tests-in-ci/spec.md); changes how the jobs of [ADR-1026](1026-run-browser-tests-on-linux-and-mac-screenshots-nightly.md) are set up

## Context
Every pull request waits for the browser tests. On PR 41 the WebKit job took 18 minutes. The tests themselves took 3. The other 15 went to `playwright install --with-deps webkit`, which downloads 221 MB of system packages from Ubuntu's package server. That server sent 273 KB/s, against 39 MB/s an hour earlier.

## Decision
1. No browser job installs system packages.
2. WebKit runs in Playwright's own image, `mcr.microsoft.com/playwright:v<version>-noble`, which has the browser and its packages. The workflow takes the version from the app's `@playwright/test`, so an update of the package updates the image too.
3. Chromium runs on GitHub's machine, which already has what it needs. Only the browser is downloaded.
4. The WebKit tests are split over two machines with Playwright's `--shard`.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Cache the browser only | Simple | The system packages are the slow part, and are not in that cache | Doesn't fix the cause |
| Cache the system packages | No image | 221 MB to keep in step with the machine's own packages | Fragile |
| The image pinned by its digest | Exact content | Every Playwright update needs a second change by hand | The jobs have no secrets and can only read, so a version tag is enough |
| WebKit only at night | Fastest | Loses a check before the merge | The coverage is wanted |

## Consequences
- **Positive:** the time no longer depends on Ubuntu's package server, and the slowest tests take about half as long.
- **Negative / trade-offs:** the image is about 1 GB to download, now from Microsoft's registry. `@playwright/test` must be an exact version.
- **Follow-up:** none.
