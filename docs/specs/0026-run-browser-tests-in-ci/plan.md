# Plan 0026 · Run the browser tests automatically on every pull request

- **Status:** done
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-22

## Approach
`.github/workflows/e2e.yml` runs one Linux job per app and browser, and a last job, `E2E tests`, that reports the result. `.github/workflows/mac-screenshots.yml` runs the tests tagged `@mac-screenshot` every night. The decision is [ADR-1026](../../architecture/adr/1026-run-browser-tests-on-linux-and-mac-screenshots-nightly.md). `tools/bootstrap-github.sh` adds the check to the protection of `main`. A screenshot that differs on GitHub's Mac is looked at before its baseline changes.

## Verification map
| AC | Check |
|----|-------|
| AC-1, AC-2, AC-3, AC-6, AC-7 (factor), AC-8 (setup) | `tools/quality/gate.test.mjs` › "browser tests in CI" |
| AC-3 (applied) | `gh api repos/belaboros/OntologyTools/branches/main --jq .protection` lists `E2E tests` |
| AC-4 | The log of the pull request's run |
| AC-5 | The artifacts of a failed run |
| AC-6 (passes) | The log of a run on GitHub's Mac |
