# ADR-1021: Put Vite's development server in front of the normal server in development mode

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-22
- **Related:** spec 0027, idea 0027 (Q1), [plan 0027](../../specs/0027-live-reload-and-affected-tests/plan.md), [ADR-1001](1001-thin-local-server-browser-does-the-work.md)

## Context
The server serves the built UI, so every change needs a build and a restart. Vite, already used for the build, has a development server with live reload.

## Decision
We will add `npm run dev` in `dev/`, outside `src/`. Vite serves the UI from its sources and passes `/api` to the normal server, which runs unchanged as a child process on a free port. The command restarts it when its code or the design guide in use changes.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Vite as middleware inside the server | One process | The shipped server would know a development tool | Mixes development code into `src/server` |
| `vite build --watch` and a manual reload | No new code | Builds everything on each save; no reload | Slower, and the page stays old |
| Preact's hot replacement plugin | Keeps the page's state | A new package | The page is back in well under a second without it |

## Consequences
- **Positive:** the shipped server and `npm start` don't change.
- **Negative / trade-offs:** a component change reloads the page, so undo history and the selection are lost.
