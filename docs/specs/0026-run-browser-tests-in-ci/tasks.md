# Tasks 0026 · Run the browser tests automatically on every pull request

- **Plan:** [plan.md](plan.md)

- [x] T1 · [system] `e2e.yml`, the required check in `bootstrap-github.sh`, and their tests — covers AC-1, AC-2, AC-3 — check: `gate.test.mjs`
- [ ] T2 · [apps] Get the first run green: fix real failures, look at each screenshot difference — covers AC-4, AC-5 — check: the pull request's run
- [x] T4 · [system] `mac-screenshots.yml` and the tag `@mac-screenshot` — covers AC-6 — check: `gate.test.mjs`
- [ ] T3 · [system] Apply the protection of `main` after the merge — covers AC-3 — check: read the protection back
