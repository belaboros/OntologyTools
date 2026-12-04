# ADR-1018: Add the ontology-diagram-editor app

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-11-29
- **Related:** idea [0001](../../ideas/0001-ontology-drawing-app.md), spec [0001](../../../apps/ontology-diagram-editor/docs/specs/0001-ontology-drawing-app/spec.md), ADR-0010, ADR-0013

## Context
The first product of OntologyTools is a local tool that shows a hand-written OWL Turtle ontology as a diagram next to its source and keeps a hand-tuned layout in a file beside the ontology. The monorepo had no apps yet. We had to decide whether this is one app, an app plus a library, or something that touches shared data.

## Decision
We will add one app, `ontology-diagram-editor`, under `apps/ontology-diagram-editor/`. It has no library dependencies (`mayDependOn: []`) and reads or writes no shared dataset. It reads `.ttl` files the user picks under a start folder and writes only `<name>.layout.json` files next to them. Turtle parsing and the layout model stay inside the app until a second app needs them.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| App plus a `libs/` library for parsing and layout | Ready for reuse | Only one user today; library API frozen too early | ADR-0015: a library needs two users |
| Treat `data/ontology-*` as a shared dataset the app reads | Fits ADR-0013 | The app opens any file the user picks; there is no owner writing a dataset | Not a dataset relationship |

## Consequences
- **Positive:** the system stays simple; no cross-app coupling.
- **Negative / trade-offs:** extracting the reader later means moving code into `libs/` with a new ADR.
- **Follow-up:** root `components.json` entry (done by `tools/monorepo/new.sh`), system map regenerated, app docs and ADRs in `apps/ontology-diagram-editor/docs/`.
