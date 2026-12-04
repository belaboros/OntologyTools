# ADR-1001: Use a thin local Node server and do all ontology work in a TypeScript browser app

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-11-29
- **Related:** spec 0001 (FR-1, FR-2, FR-15, FR-19, NFR security), idea 0001 Q4, Q9, Q18; root ADR-1018

## Context
The app runs on one computer with its UI in a browser (Q4). A browser page cannot learn a file's real path, write next to it, or watch it for changes, so a local server is required (Q9). Everything else (parsing Turtle, extracting the diagram, layout, editing) could run either on the server or in the browser. The spec also requires that nothing leaves localhost and that only files under a start folder are served.

## Decision
We will write the app in **TypeScript end-to-end** (Q18):
- A **thin Node.js server** (built-in `http`, no web framework) bound to `127.0.0.1`, which serves the built UI and a small JSON + server-sent-events API: list a folder, read a `.ttl`, read and atomically write its sibling layout file, and push change events. Every path is resolved with `realpath` and must stay under the start folder; requests with a foreign `Host` header are refused.
- A **browser app** in Preact, bundled by Vite, that parses Turtle with **N3.js** (also used for line-mapped tokens and highlighting) and does extraction, layout, editing and undo itself.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Python server (rdflib) + TS UI | Strong RDF tooling | Two languages and two quality gates; the parsed graph must cross an API | User chose TS end-to-end (Q18) |
| Parse and lay out on the server | Browser only renders | ELK and N3 in Node, geometry code duplicated or every drag round-trips | No gain at ~200 elements |
| Express/Fastify server | Routing helpers | Extra dependency for six routes | Built-in `http` is enough |
| Desktop shell (Electron, Tauri) | Native file dialogs | Heavy; not asked for | Q4 chose a browser UI |

## Consequences
- **Positive:** one language; the interesting logic is pure TypeScript, tested in Vitest without a server; the server's attack surface is a handful of sandboxed routes.
- **Negative / trade-offs:** the browser holds the full model; very large ontologies would be slow (a non-goal).
- **Follow-up:** `/add-language js-ts` (root ADR for the gate); components `api-contract` and `server` in the app's `components.json`; `DIAGRAM_EDITOR_PORT` and `DIAGRAM_EDITOR_OPEN_BROWSER` in the app's `.env.example`.
