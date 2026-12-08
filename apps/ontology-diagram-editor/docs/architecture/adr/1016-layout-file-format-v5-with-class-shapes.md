# ADR-1016: Store a grid's choice of class shapes as `classShapes` in layout file format v5, and still read v1 to v4

- **Status:** superseded by [ADR-1018](1018-layout-file-format-v6-with-placed-ends.md)
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-08
- **Related:** spec 0022 (FR-4, FR-10, FR-12, FR-13), plan 0022; [ADR-1017](1017-headings-as-arranged-members-of-a-grid.md); restates and supersedes [ADR-1014](1014-layout-file-format-v4-with-grids.md)

## Context
The editor saves one layout file per visibility level, `<name>.owl.ttl.L<n>.json`. Format v4 (ADR-1014) has a section `grids` for crossing grids: an owner drawn as a frame, in which the parts of one class are columns and the parts of another class are rows (the bars). The names of the two classes stand as grey text at the grid's edges, and the classes also have their own boxes outside.

Spec 0022 lets the user choose, per grid, to draw the two class shapes inside the grid in place of the grey text. They are then called headings. The choice belongs to the level that defines the grid and applies at every more detailed level. Grids in existing files must open with grey text, at the same place and size.

Like bars, headings have no geometry of their own: their boxes follow from the grid's box. And like bars, they must be known to the file of every level that shows them. Otherwise each opening would report the two classes as new, because they have no entry in `nodes`.

## Decision
We will keep everything ADR-1014 decided (one file per level; the sections `nodes`, `edges`, `frames` and `grids`; sorted keys; integer coordinates; `rank`; `order` only if the user changed it; merging by key and kind) with these changes:

```json
"grids": {
  "<owner IRI>": {
    "x": 0, "y": 0, "w": 0, "h": 0,
    "bars": ["<IRI of a bar or heading>", "…"],
    "classShapes": true,
    "columns": { "class": "<IRI>" },
    "rows": { "class": "<IRI>" }
  }
}
```

- `classShapes: true` stands next to `columns` and `rows`, so only in the file of the **defining** level. It is left out for grey text; `false` is read as left out.
- `bars` lists, sorted, **everything that is arranged in the grid** at this level: the columns and rows, and with class shapes also the two classes. As before, it is used only for the "n new, m removed" report and to recognise what has left the grid. It never decides what is drawn.
- Headings have no entry in `nodes`. Their boxes are computed when the level is built.
- **Reading:** versions 1 to 5. `classShapes` is ignored in a v4 file, so every older grid opens with grey text.
- **Writing:** always v5. Opening an older file does not by itself mark the level unsaved.
- **In memory** `Layout.grids` keeps its type (grid → arranged shapes), and `GridChoice` gets an optional `classShapes`.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Keep v4 and add the key | No version bump; no changed tests | An older editor would accept the file, report both classes as new, and delete the choice when it saves | Silent loss; `CLAUDE.md` asks for a bump for this reason |
| A second list `headings` beside `bars` at every level | Says exactly what each shape is | `Layout.grids` and every function that reads it must handle two lists, although all of them treat the two alike; a second place that can contradict `columns` and `rows` | Which shapes are the headings already follows from the two classes |
| Rename `bars`, for example to `inside` | The name fits its content | A changed key in every saved grid and a second reading branch | Not worth it for a list that only the report uses |
| Store the headings' boxes in `nodes` | No change of `bars` | Boxes that a resize changes and a hand edit can break | Same reasons as for bars in ADR-1014 |
| Store the choice at every level | Each file is complete | Levels could contradict each other | FR-10: the choice belongs to the defining level |

## Consequences
- **Positive:** one new line in the defining level's file and two in each list; old files open as before; merging, reporting and undo need no new kind of entry.
- **Negative / trade-offs:** `bars` is a slightly narrow name for what it holds. An older editor reports "unknown version 5" and ignores the file.
- **Follow-up:** document-codec (`LAYOUT_VERSION = 5`, `grid-entries.ts`, `layout-file.ts`), app `CLAUDE.md`, `architecture.md`, ADR index, status line of ADR-1014.
