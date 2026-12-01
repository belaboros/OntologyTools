# ADR-0004: Store one layout file per visibility level, `<name>.owl.ttl.L<n>.json`, and derive missing levels

- **Status:** superseded by [ADR-0007](0007-layout-file-format-v2-with-frames.md)
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-11-30
- **Related:** spec 0002 (FR-7 – FR-11, NFR reliability), idea 0002 Q9 – Q11, Q13, Q21; plan 0002; supersedes [ADR-0003](0003-layout-file-format-v1.md)

## Context
Until now the app saved one layout per ontology, `x.owl.layout.json` (ADR-0003). Spec 0002 adds four visibility levels (1 core … 4 technical). Each level shows a different subset of the ontology, and each needs its own arrangement, saved next to the ontology and kept between sessions. The user chose the file names `<name>.owl.ttl.L1.json` … `L4.json` (Q9), chose to ignore the old `x.owl.layout.json` completely (Q13), and chose that a level without a file starts from the nearest level that has one (Q10, Q21). Saving must stay atomic, and one failed level must not affect the others.

## Decision
- **Path:** the full ontology file name plus `.L<n>.json`, `n` = 1–4 (`x.owl.ttl` → `x.owl.ttl.L1.json`). The server computes it from the ontology path and a `level` query parameter (1–4, else `400`); the client never sends a write path. No route reads, writes or deletes `x.owl.layout.json`.
- **Content:** the format-v1 schema of ADR-0003, unchanged (`format`, `version: 1`, `nodes`, `edges`, sorted keys, integer coordinates). A level's file holds only the elements visible at that level. No version bump: the schema is identical and the level is in the file name.
- **Loading a level** (`document-codec`): its own file merged against the level's visible graph as in ADR-0003; else derived from the nearest higher level with a valid file, then the nearest lower one (keep the entries of visible elements, place the rest without moving them); else auto-layout of the visible elements. Derived and auto-laid-out levels count as unsaved. A corrupt or unknown-version file is reported for its level and treated as missing; it is overwritten only when the user saves that level.
- **Saving:** every level with unsaved changes is written separately and atomically (temp file, `fsync`, `rename`); each level's success or failure is reported on its own.
- The merging rules of ADR-0003 (keep by key, re-route only what no longer fits, "n new, m removed") apply per level.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| One file with a `levels` map | One write, one file in git | One failure fails all levels; user asked for a file per level | Q9 |
| Format v2 with a `level` field | Detects a renamed or copied file | Migration code and a version bump for no user-visible gain | The server computes the name; the schema can stay |
| Keep `x.owl.layout.json` as level 4 or as fallback | Existing layouts reused | User chose to ignore it | Q13 |
| Fresh auto-layout for a level without a file | Simplest | Loses the arrangement the user made at a neighbouring level | Q10 |

## Consequences
- **Positive:** each audience's picture is saved and diffed on its own; partial save failures are contained; no migration code.
- **Negative / trade-offs:** up to four files next to each ontology; an existing `x.owl.layout.json` is silently ignored and stays on disk; the same element's position can drift apart between levels (intended).
- **Follow-up:** `api-contract` (`layoutPathFor(ttl, level)`, `level` parameter), `server` (level routes), `document-codec` (`levelLayout`), `session` (state per level); app `components.json` and `architecture.md` (context file names, open/save/switch-level flows); app `CLAUDE.md` rule about which files the server writes. Tests in `test/unit/codec/levels.test.ts` and `test/unit/server/layout-route.test.ts`.
