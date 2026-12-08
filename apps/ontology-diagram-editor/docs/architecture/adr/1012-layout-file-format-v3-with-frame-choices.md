# ADR-1012: Store which frames and members a level defines in layout file format v3, and still read v1 and v2

- **Status:** superseded by [ADR-1014](1014-layout-file-format-v4-with-grids.md)
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-07
- **Related:** spec 0019 (FR-7, FR-11, FR-13), plan 0019; [ADR-1013](1013-frames-from-the-users-choices-settled-across-levels.md); restates and supersedes [ADR-1007](1007-layout-file-format-v2-with-frames.md)

## Context
The editor saves one layout file per visibility level, `<name>.owl.ttl.L<n>.json`. In format v2 (ADR-1007) a file holds the box of each frame, but not what is inside it: membership came from the annotation `drawAs` in the ontology.

Spec 0019 moves that choice to the user and to the layout files. A frame made at one level also applies at every more detailed level, which may add members but not remove any. So a file must say three things about a frame that is shown at its level: its box, whether the frame was **made at this level** or is inherited, and which members **this level** adds. Without the second fact, a level 3 file that only adds members to a level 2 frame could not be told from one that makes the frame itself. If the level 2 file were then deleted, the frame would wrongly stay.

## Decision
We will keep everything ADR-1007 and ADR-1004 decided about files (one per level, server-computed paths, derivation of missing levels from the nearest level, atomic saves, merging by key, kind-aware merging of boxes) and change the `frames` entries:

- **Format v3:** `{ "format": "ontology-diagram-editor/layout", "version": 3, "nodes": …, "edges": …, "frames": { "<owner IRI>": { "x", "y", "w", "h", "made"?: true, "members"?: ["<IRI>", …] } } }`.
  - `frames` has one entry for every frame **shown** at the level, inherited ones included, because position and size are separate per level.
  - `made` is `true` if the frame is defined at this level, and is left out otherwise.
  - `members` lists, sorted, the members defined at this level, and is left out when there are none. Inherited members are never repeated.
- **Bytes:** sorted keys, integer coordinates, 2-space indent, trailing newline, as before. Each member is on its own line, so a git diff shows one line per member.
- **Reading:** versions 1, 2 and 3. A v1 or v2 file defines no frames and no members. The frame boxes of a v2 file are kept as boxes, and are used only if a v3 file of a less detailed level makes that element a frame. Any other version or an invalid entry is reported and the file ignored, as before.
- **Writing:** always v3. Opening a v1 or v2 file does not by itself mark the level unsaved: the saved baseline is the file re-serialised as v3.
- **In memory** the two kinds of content stay apart. `Layout` remains geometry only, and `Layout.frames` still lists which boxes are frame boxes. What the level defines is a separate value, `LevelFrames` (ADR-1013). `serializeLayout(layout, levelFrames)` joins them and `parseLayout` returns both.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Each file repeats all members of every frame it shows | A file can be read on its own | The same fact in up to four files; an untick at level 2 leaves contradictions behind whenever one save fails | One place per fact |
| A separate section (`frameMembers`) beside `frames` | `frames` keeps its v2 shape | One frame is spread over two places in the file and in a diff | One entry per frame is easier to review |
| One extra file for all frames of the ontology | Levels can't contradict each other | A fifth file, a new server route, and frames no longer travel with their level; the idea asks for the `L*.json` files | Against the idea and spec FR-11 |
| Put `made` and `members` into the in-memory `Layout` | One value to save and to undo | Every edit and auto-layout that builds a new `Layout` would have to carry choices it knows nothing about | Geometry and choices change for different reasons |

## Consequences
- **Positive:** frames can be reviewed in git; each membership is stored once; old files keep opening with their plain shapes.
- **Negative / trade-offs:** a level 3 file can't be understood without the files of levels 1 and 2; an older editor reports "unknown version 3" and ignores the file; frames of a v2 file are lost until somebody makes them (spec 0019 non-goal: no import of `drawAs`).
- **Follow-up:** document-codec (`LAYOUT_VERSION = 3`, `parseLayout`, `serializeLayout`), app `CLAUDE.md` (rules that cite ADR-1007), `architecture.md`, ADR index.
