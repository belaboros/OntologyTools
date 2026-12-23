# ADR-1018: Store the placed ends of an arrow as `placed` in layout file format v6, and still read v1 to v5

- **Status:** superseded by [ADR-1022](1022-layout-file-format-v7-with-right-angled-routes.md)
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-08
- **Related:** spec 0023 (FR-8, FR-12, FR-13), plan 0023; [ADR-1019](1019-placed-ends-fixed-to-the-outline.md); restates and supersedes [ADR-1016](1016-layout-file-format-v5-with-class-shapes.md)

## Context
The editor saves one layout file per visibility level, `<name>.owl.ttl.L<n>.json`. An arrow's entry under `edges` holds the points of its route and the offset of its label. The first and last point are where the arrow touches its two shapes. Until now the editor chose these two ends, and chose them again whenever a shape moved, so the file did not have to say where they came from.

Spec 0023 lets the user place an end. A placed end keeps its side of the shape and its relative position on that side when shapes move or change size, also after saving and reopening. The points alone cannot express this: they do not say whether the user or the editor chose an end, and a corner point does not say to which side it belongs.

## Decision
We will keep everything ADR-1016 decided (one file per level; the sections `nodes`, `edges`, `frames` and `grids`; sorted keys; integer coordinates; `bars` and `classShapes` of grids; merging by key and kind) with these changes:

```json
"edges": {
  "<edge key>": {
    "label": { "dx": 0, "dy": -10 },
    "placed": { "source": { "at": 0.25, "side": "top" } },
    "points": [[137, 40], [420, 260]]
  }
}
```

- `placed` has `source`, `target` or both. An end that is not listed is automatic. An arrow without placed ends has no `placed`, so its entry looks as in v5.
- `side` is `top`, `right`, `bottom` or `left`. `at` is the position along that side of the shape's box, from 0 to 1, from the left or from the top. It is rounded to 4 decimals when the end is placed, so the file holds exactly what the editor has in memory.
- `points` still holds the whole route, with both ends. If a placed end and its point contradict each other (a hand edit, or a shape with a new size), `placed` wins and the route is fitted.
- An unknown side, or an `at` that is not a number from 0 to 1, makes the file invalid, as other invalid entries do.
- **Reading:** versions 1 to 6. `placed` is ignored in versions 1 to 5, so every end in an older file is automatic.
- **Writing:** always v6. Opening an older file does not by itself mark the level unsaved.
- A level without a file still starts from the file of another level, and takes over its placed ends together with the boxes, routes and label offsets.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Only a flag per end; side and position follow from the point | Smallest change | Rounding to whole units adds up over several size changes; a corner has no definite side | The end would drift from 25% (spec 0023 AC-7) |
| Store `placed` and leave the two ends out of `points` | No value stored twice | Two forms of `points`; an automatic end that stayed in place after the other one was dragged would be lost | FR-5 and FR-13 need that end |
| Store offsets in pixels from a corner | Whole numbers | Not relative: a wider shape moves a middle end off the middle | FR-8 |
| Keep v5 and add the key | No version bump | An older editor would accept the file and silently delete the choices when it saves | `CLAUDE.md` asks for a bump for this reason |

## Consequences
- **Positive:** untouched arrows keep their entries byte for byte; old files open as before; undo and the unsaved mark need no extra code, because they compare the serialized layout.
- **Negative / trade-offs:** a placed end is stored twice, as a relative position and as a point. An older editor reports "unknown version 6" and ignores the file.
- **Follow-up:** document-codec (`LAYOUT_VERSION = 6`, `layout-file.ts`), app `CLAUDE.md`, `architecture.md`.
