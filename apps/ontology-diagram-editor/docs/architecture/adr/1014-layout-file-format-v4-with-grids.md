# ADR-1014: Store crossing grids in a `grids` section of layout file format v4, with the bars by name only, and still read v1 to v3

- **Status:** superseded by [ADR-1016](1016-layout-file-format-v5-with-class-shapes.md)
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-07
- **Related:** spec 0021 (FR-8, FR-9, FR-11, FR-15, FR-16), plan 0021; [ADR-1015](1015-grids-as-frames-with-arranged-members.md); restates and supersedes [ADR-1012](1012-layout-file-format-v3-with-frame-choices.md)

## Context
The editor saves one layout file per visibility level, `<name>.owl.ttl.L<n>.json`. Format v3 (ADR-1012) holds the boxes of plain shapes, the routes of arrows, and the frames shown at the level with what the level defines of them.

Spec 0021 adds the crossing grid: a whole (the owner) drawn as a frame in which the parts of one class are columns and the parts of another class are rows. Columns and rows are called bars. A grid is defined at one level and also shown at every more detailed one, where it has its own position and size.

Two things differ from a frame:

- **The bars have no geometry of their own.** Their boxes follow from the grid's box, their order and their names.
- **The user chooses two classes, not members.** Which parts are bars follows from the ontology, so a file that stored only the classes could not tell a new part from one that was always there. The "n new, m removed" report needs that (FR-8).

## Decision
We will keep everything ADR-1012 decided (one file per level, `nodes`, `edges` and `frames` as they are, sorted keys, integer coordinates, one line per list entry, merging by key and kind) and add a section `grids`:

```json
{
  "format": "ontology-diagram-editor/layout", "version": 4, "nodes": {}, "edges": {}, "frames": {},
  "grids": {
    "<owner IRI>": {
      "x": 0, "y": 0, "w": 0, "h": 0,
      "bars": ["<IRI>", "…"],
      "columns": { "class": "<IRI>", "order": ["<IRI>", "…"] },
      "rows": { "class": "<IRI>" },
      "rank": 2
    }
  }
}
```

- `grids` has one entry for every grid **shown** at the level, inherited ones included. `frames` does not list grids.
- `bars` lists, sorted, the bars shown at this level. It is used for the report and to recognise a former bar. It never decides what is a bar.
- `columns` and `rows` are there only if the grid is **defined** at this level; both or neither. `order` is there only if the user has changed the order of that direction, and is the one list that is not sorted.
- `rank` says in which order the grids of one level were made, and decides which of two grids gets a part that belongs to both. It is left out when it is 1, so a file with one grid has none.
- Bars have no entry in `nodes`. Their boxes are computed when the level is built.
- **Reading:** versions 1 to 4. Earlier versions have no grids. A key in both `nodes` and `grids` makes the file invalid, as for frames. A key in both `frames` and `grids` is accepted, because the spec wants the frame kept and the grid reported (edge cases); the settling rules of ADR-1015 do that. A key in both `nodes` and a `bars` list counts as a plain shape.
- **Writing:** always v4. Opening an older file does not by itself mark the level unsaved, as before.
- **In memory** geometry and choices stay apart. `Layout.grids` maps each grid to its bars. The bars' boxes are in `Layout.nodes`, so that routes can use them, and `serializeLayout` leaves them out. The choices are the new optional part `grids` of `LevelFrames`.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Store the bars' boxes | No computing on load; the report works as for other shapes | Eight or more boxes change in git for each resize; a hand edit can break the alignment that the spec guarantees | The boxes say nothing that the grid's box does not |
| Store only the classes, not `bars` | Smallest file | A part added or removed while the editor was closed is not reported | Fails FR-8 |
| Always store the order | `bars` and `order` become one list | The grid no longer follows the ontology's order until the user changes it | The user decided otherwise (idea Q16) |
| A `grid` object inside the `frames` entries | One section | A v3 rule ("`made` and `members`") and a v4 rule in one entry, with invalid mixtures; a shape that is both can't be expressed | Two sections are easier to check and to read |
| `grids` as a list in the order they were made, instead of `rank` | No extra key | All other sections are objects with sorted keys; a git merge of two lists is harder | `rank` is needed only for the second grid of a level |

## Consequences
- **Positive:** moving or resizing a grid changes up to four numbers in a diff; a new part shows as one new line; old files keep opening with their shapes and frames.
- **Negative / trade-offs:** a bar's exact box depends on the width of its names, so it can differ by a few pixels between browsers (widths are rounded up to the guide's grid step to make this rare). An older editor reports "unknown version 4" and ignores the file.
- **Follow-up:** document-codec (`LAYOUT_VERSION = 4`, `parseLayout`, `serializeLayout`, kinds in `merge.ts`), diagram-model (`Layout.grids`), app `CLAUDE.md`, `architecture.md`, ADR index.
