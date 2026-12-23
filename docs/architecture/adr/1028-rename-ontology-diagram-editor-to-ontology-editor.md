# ADR-1028: Rename the app ontology-diagram-editor to ontology-editor

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-23
- **Related:** idea [0033](../../ideas/0033-rename-ontology-diagram-editor-to-ontology-editor.md); renames the app of [ADR-1018](1018-add-ontology-diagram-editor-app.md)

## Context
The maintainer wants the shorter name `ontology-editor`. The old name is in the folder, the npm workspace, CI, the docs, and in data that outlives a release: every saved layout file names its format `ontology-diagram-editor/layout`.

## Decision
1. The app is `ontology-editor` in `apps/ontology-editor/`: folder, npm workspace, `components.json`, CI, messages and current docs. The environment variables `DIAGRAM_EDITOR_*` become `ONTOLOGY_EDITOR_*`; the old names have no effect any more.
2. The layout files keep the format name `ontology-diagram-editor/layout`, and the browser keeps its storage key, so saved layouts and pane widths still work.
3. Accepted ADRs, finished specs, ideas, saved sessions and old metrics keep the old name in their text, because they are history. `ontology-diagram-editor/ADR-NNNN` means the same decision as `ontology-editor/ADR-NNNN`. Links in ideas and specs point to the new folder.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Also rename the layout format | One name everywhere | A new format version, and every layout file changes | No use to anyone |

## Consequences
- **Positive:** a shorter name that also fits what the app may become.
- **Negative / trade-offs:** an `.env` file with a `DIAGRAM_EDITOR_*` variable has to be changed by hand. Two names in the repo's history, and links in ADR-1018 and ADR-1019 to the old folder no longer work.
