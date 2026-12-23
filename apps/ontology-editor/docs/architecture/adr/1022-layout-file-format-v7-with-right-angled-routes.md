# ADR-1022: Store right-angled routes as `bends` in layout file format v7, and still read v1 to v6

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-23
- **Related:** spec 0030 (FR-6, FR-7), plan 0030; restates and supersedes [ADR-1018](1018-layout-file-format-v6-with-placed-ends.md)

## Context
Until now every route of the app was a straight line, or a line with bend points from an older file. Spec 0030 adds right-angled routes, with rounded or sharp bends. The points alone don't say which kind a route is: a right-angled arrow between two aligned shapes is a straight line too, and nothing in the points says whether bends are drawn rounded. The app needs both to draw an arrow as before and to route it again the same way.

## Decision
We will keep everything ADR-1018 decided with these changes:

```json
"edges": {
  "<edge key>": {
    "bends": "rounded",
    "points": [[137, 40], [137, 90], [420, 90], [420, 260]]
  }
}
```

- `bends` is `rounded` or `sharp`, and marks a right-angled route from the router. A route without it is drawn and routed as before, and its entry looks as in v6. Another value makes the file invalid.
- The corners of a route with `bends` belong to the router, not to the user: they are replaced when the arrow is routed again.
- The file doesn't hold the radius, which is a constant of the package `diagram-editor`.
- **Reading:** versions 1 to 7. `bends` is ignored in versions 1 to 6.
- **Writing:** always v7. Opening an older file does not by itself mark the level unsaved.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Take it from the points: all lines horizontal or vertical | No change of the format | Wrong for straight arrows between aligned shapes; says nothing about rounding | FR-6 and FR-7 need both |
| One setting for the whole file | Smaller file | Arrows inside a frame that stays as it is, and new ones, are straight beside right-angled ones | Both kinds occur in one level |
| Keep v6 and add the key | No version bump | An older app would accept the file and silently delete the key when it saves | Same reason as in ADR-1018 |

## Consequences
- **Positive:** untouched straight arrows keep their entries byte for byte; undo and the unsaved mark need no extra code.
- **Negative / trade-offs:** an older app reports "unknown version 7" and ignores the file.
- **Follow-up:** document-codec (`LAYOUT_VERSION = 7`, `layout-file.ts`), app `CLAUDE.md`, `README.md`, `architecture.md`.
