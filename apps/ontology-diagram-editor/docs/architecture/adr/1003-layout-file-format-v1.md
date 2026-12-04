# ADR-1003: Store layouts as sorted-key `<name>.layout.json` (format v1) and merge them by IRI

- **Status:** superseded by [ADR-1004](1004-layout-file-per-visibility-level.md)
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-11-29
- **Related:** spec 0001 (FR-15 – FR-19, NFR reliability), idea 0001 Q5, Q6, Q13; ADR-1002

## Context
The layout is saved next to the ontology (Q5), committed to git with it, and must survive small changes to the ontology (Q6). Saving must be atomic and the file must diff well. The user may edit the `.ttl` in another editor while the app is open.

## Decision
- **Path:** strip `.ttl` from the ontology's name and append `.layout.json` (`x.owl.ttl` → `x.owl.layout.json`); computed by the server, never sent by the client.
- **Content:** `{ format: "ontology-diagram-editor/layout", version: 1, nodes: { <IRI>: {x, y, w, h} }, edges: { "<kind> <subject> <predicate> <object>": { points: [[x, y], …], label?: {dx, dy} } } }`. Keys sorted at every level, integer coordinates, 2-space indent, trailing newline. Node sizes are stored so a reopened diagram is identical across browsers.
- **Writing:** temp file in the same folder, `fsync`, `rename`; the temp file is removed on failure.
- **Merging:** on open and reload, entries whose keys still exist are kept (routes re-validated and re-routed only if their boxes changed size), new elements are placed without moving others, unknown keys are dropped on the next save, and the user sees "n new, m removed" (nodes plus edges). A renamed IRI is a remove plus an add. An unknown format or version, or invalid JSON, is reported and ignored until the user saves.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Layout inside the `.ttl` as annotations | One file | The app must write the ontology; spec forbids it | Q5 |
| A standard diagram format (GraphML, draw.io) | Other tools open it | No IRI keys or orthogonal-route semantics; noisy diffs | Q5 |
| Arrays instead of IRI-keyed objects | Smaller | Reordering creates diff noise; merging by key is harder | Sorted keys diff best |
| Float coordinates | Exact drag positions | Noisy diffs | Integer pixels are precise enough |

## Consequences
- **Positive:** stable diffs; exact restore; partial layouts survive ontology edits.
- **Negative / trade-offs:** a format change needs a version bump and a migration in `document-codec`.
- **Follow-up:** `document-codec` component owns the format; tests in `test/unit/codec/`.
