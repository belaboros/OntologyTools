# Plan 0027 · Live reload and a run of only the affected tests

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-22

## Approach
`dev/main.ts` reads the command line with the server's own parser and starts `dev/server.ts`: Vite's development server for the UI, with `/api` passed on to the normal server in a child process ([ADR-1021](../../architecture/adr/1021-dev-mode-with-vite-in-front-of-the-server.md)). `test:changed` is Vitest's `--changed`, which follows imports; `forceRerunTriggers` in `vite.config.ts` names the files that tests read by path.

## Verification map
| AC | Check |
|----|-------|
| AC-1, AC-3, AC-4, AC-5 | `test/unit/dev/dev-command.test.ts` |
| AC-2 | By hand in Chromium, 2026-12-22: style 0.1 s, component 0.3 s, server code 0.6 s from saving to the diagram being back |
| AC-6 | By hand, 2026-12-22: a change in `src/drawio/xml.ts` ran 15 of 118 test files in 2 s, one in `Toolbar.tsx` 8 files in 2 s, one in the design guide all 118 in 10 s |
