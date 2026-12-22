# Tasks 0026 · Run the browser tests automatically on every pull request

- **Plan:** [plan.md](plan.md)

- [x] T1 · [system] `e2e.yml`, the required check in `bootstrap-github.sh`, and their tests — covers AC-1, AC-2, AC-3 — check: `gate.test.mjs`
- [x] T2 · [apps] Get the first run green: fix real failures, look at each screenshot difference — covers AC-4, AC-5 — check: the pull request's run
- [x] T4 · [system] `mac-screenshots.yml` and the tag `@mac-screenshot` — covers AC-6 — check: `gate.test.mjs`
- [x] T3 · [system] Require `E2E tests` on `main` — covers AC-3 — check: read the protection back
- [x] T5 · [system] WebKit in Playwright's image and in two parts, Chromium without system packages ([ADR-1027](../../architecture/adr/1027-run-webkit-tests-in-playwrights-image.md)) — covers AC-8 — check: `gate.test.mjs`, the times of the pull request's run
