# Plan 0019 · Frames chosen by the user in the diagram and stored in the layout files

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-07

## Approach
Everything after "which frames are there?" already works: drawing, moving, resizing, auto-layout and draw.io copies all read the frame tree that `visibleGraph` returns. This plan replaces the source of that tree and adds the commands that change it. No component and no dependency between components is added.

1. **Choices (diagram-model).** What the user chose is a value of its own, `FrameChoices`: for each level, the frames made there and the members added there. `settleFrames(graph, choices)` is the one place that applies the rules of FR-4, FR-7, FR-8, FR-9 and FR-12, and reports what it dropped. `visibleGraph(graph, level, choices)` builds the tree and hides the arrows between owner and member ([ADR-1013](../../architecture/adr/1013-frames-from-the-users-choices-settled-across-levels.md)).
2. **File (document-codec).** Layout file v3 adds `made` and `members` to the `frames` entries. Versions 1 and 2 still open ([ADR-1012](../../architecture/adr/1012-layout-file-format-v3-with-frame-choices.md)).
3. **Placement (auto-layout).** `reframe` brings a layout in line with a changed tree: it converts boxes in place, moves entering shapes to a free spot inside and unticked shapes just outside, and leaves everything else alone.
4. **Commands (session).** `convertToFrame`, `convertToShape` and `setMember` change the choices of the shown level, settle them, and reframe the shown level and the more detailed ones in one undo step.
5. **Panel (app-shell).** A section "Frame" in the details panel with the button and the checklist. A session query delivers its whole content, including why something is disabled; the panel only draws it.
6. **`drawAs` goes** from the reader and from the ACME ontology. The ACME frames are made with the finished editor.

### Rules made precise
- **Link** (spec, Terms): an edge of the graph whose two ends are different, visible shapes and whose own level is at most the shown level. This is the edge filter of `visibleGraph` before frames.
- **Settling order:** levels 1 to 4; in a level first the made frames by IRI, then the members by owner IRI, then member IRI. An entry is dropped as
  - `stale`: the owner or member is not visible at that level, they have no link there, or the owner is not a frame there;
  - `conflict`: the member already has another parent, or the membership would close a cycle;
  - `redundant`: a less detailed level already makes this frame or has this member. This covers the edge case "a frame is made at level 2 that already exists at level 3".
- **What the user sees of it:** a `conflict` gives a message per level, for example "Level 3 (detailed): X left the frame A, because level 2 (basic) puts it in B". A `stale` entry found on open or reload is added to "m removed" of its own level. A `stale` entry caused by "Convert to shape" (FR-8) and a `redundant` one say nothing.
- **Converting in place:** to a frame, the box keeps its top-left corner and gets the size of an empty frame. To a shape, it keeps the frame's top-left corner and gets its usual size. The members stay (FR-2), so the shape can overlap the first of them; the spec asks for this.
- **Free spot inside a frame:** a shape that already lies inside with padding and overlaps nothing stays. Otherwise the candidates are the frame's top-left content corner and the places right of and below each member, 20 px apart (the existing `MARGIN`). Candidates that overlap any shape are left out, apart from the frames around the spot and the moved shape's own members. The one that makes the frame grow least wins, then the topmost, then the leftmost. If there is none, the existing spiral search decides.
- **Free spot outside:** the nearest place to the shape's old position along the border of the outermost frame that contained it, 20 px away, that overlaps nothing. If there is none, the next ring further out.
- **Routes:** moving uses `moveNodes`, so arrows behave as when the user drags the shape. Arrows that return get a new route; undo brings back the old one.
- **Files that don't match each other on load:** boxes are merged as today (ADR-1007's kind rule). A member whose box lies outside its kept frame is moved inside instead of stretching the frame. A shape whose membership was just dropped moves out.
- **Async commands:** an auto-layout that finishes after the frames changed is dropped. A level that was being built meanwhile is reframed to the current choices.
- **`drawAs` on a some/only restriction:** today every unknown statement on a restriction makes it undrawn, and `drawAs` is an exception. The exception stays as one line in `restrictions.ts`, without any effect on frames, so those arrows are still drawn (AC-14).

## Alternatives considered
- **Rewrite `frameLink` on the edges from the user's choices:** rejected. A choice joins two shapes, not one edge, and several links of both directions can join them (ADR-1013).
- **Keep the choices inside `Layout`:** rejected. It would make undo and saving easier, but every edit and every auto-layout would have to carry data it doesn't know (ADR-1012).
- **Bring the other levels in line only when they are shown:** rejected. Save could not write both files, and undo could not restore their positions (AC-10).
- **Load all four levels when a file opens:** rejected. It is simpler, but opening a file would show reports and unsaved marks for levels the user never looked at, unlike today. The more detailed levels are built on the first frame command instead.
- **Only the existing spiral search for free spots:** rejected as the first choice. It ignores how much the frame grows and scatters nine members around the centre. It stays as the fallback.
- **Write the ACME layout files with a script:** rejected, except for one step (T10). Text widths come from the browser, and making the frames with the real editor is also the acceptance test.

## Components and files
Paths are relative to `apps/ontology-diagram-editor/` unless they start with `data/` or `tools/`.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/model/frame-choices.ts` | new | `LevelFrames`, `FrameChoices`, `settleFrames`, `definedAt` (the level where a frame or member is defined) |
| `src/model/links.ts` | new | `linksAt(graph, level)`: shapes and edges of a level before frames, used by `frame-choices.ts` and `levels.ts` |
| `src/model/frames.ts` | changed | Tree from settled choices; link resolution from `frameLink`, `linkEnds` and empty-owner rules go |
| `src/model/levels.ts` | changed | `visibleGraph(graph, level, choices?)` |
| `src/model/graph.ts` | changed | `DiagramEdge.frameLink` removed |
| `src/reader/draw-as.ts` | deleted | — |
| `src/reader/read.ts`, `restrictions.ts` | changed | No frame links; `drawAs` on a restriction is tolerated and ignored |
| `src/codec/layout-file.ts` | changed | Format v3, reads v1 – v3; returns and takes `LevelFrames` |
| `src/codec/levels.ts`, `merge.ts` | changed | Choices of all files; layouts for a given `FrameChoices`; a synchronous `fileLayout` for levels with a valid file |
| `src/autolayout/spots.ts` | new | Free spots: spiral (moved from `place-new.ts`), inside a frame, beside a frame |
| `src/autolayout/reframe.ts` | new | `reframe(layout, visible, change, options)` |
| `src/autolayout/memberships.ts` | new | `applyMemberships`: moves entered members inside and released shapes out; shared by `reframe` and loading |
| `src/autolayout/place-new.ts`, `place-frames.ts` | changed | Use `spots.ts`; members outside their kept frame are moved inside |
| `src/session/history.ts` | new | History steps, `undo`, `redo` (moved from `state.ts`, which is 290 lines) |
| `src/session/apply-frames.ts` | new | `applyFrames`: carries new choices to the layouts of the affected levels; shared by commands and undo/redo |
| `src/session/async.ts` | new | Auto-layout and the rebasing of async results (moved from `state.ts`) |
| `src/session/banners.ts` | new | Banner kinds and texts (moved from `state.ts`), `frame-conflict` |
| `src/session/frames.ts` | new | `convertToFrame`, `convertToShape`, `setMember` |
| `src/session/frame-panel.ts` | new | `framePanel(state)`: the content of the panel section |
| `src/session/state.ts`, `copy.ts`, `index.ts` | changed | `SessionState.frames`; opening, showing, reloading and saving with choices; banner kind `frame-conflict` |
| `src/ui/shell/FrameSection.tsx` | new | Button, checklist, reasons |
| `src/ui/shell/DetailsPanel.tsx`, `App.tsx`, `use-editor.ts`, `styles.css` | changed | Show the section for one selected shape; wire the commands |
| `design-guides/variant-b.yaml`, `test/fixtures/guides/*.yaml` | changed | One comment that names `drawAs` |
| `test/support/frames.ts` | new | Gives a test graph its frames: `choicesOf(level, { owner: [members] })` |
| `test/support/print-frames.ts` | new | Prints, per level, the frames of a file and its layout files as JSON, for tools tests (as `print-arrows.ts`) |
| `data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl` | changed | 9 `:drawAs` places removed: 1 definition, 8 statements (FR-15) |
| `data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl.L1.json` … `L4.json` | changed | v3 with the six frames (FR-16) |
| `tools/ontology/fixtures/acme-v3-subjects-*.json` (3) | changed | `drawAs` taken off the lists |
| `tools/ontology/acme-frames.test.mjs` | new | AC-15 (no `drawAs`) and AC-16 (frames of the table) |

## Data and interfaces
```ts
// diagram-model
interface LevelFrames { made: string[]; members: Record<string /* owner */, string[]> }   // defined at one level
type FrameChoices = Partial<Record<Level, LevelFrames>>
type DropReason = "stale" | "conflict" | "redundant"
interface DroppedFrame { level: Level; owner: string; member?: string; reason: DropReason; winner?: { owner: string; level: Level } }
settleFrames(graph, choices): { choices: FrameChoices; dropped: DroppedFrame[] }
visibleGraph(graph, level, choices: FrameChoices = {}): VisibleGraph                      // choices must be settled

// document-codec
parseLayout(text): { ok: true; layout: Layout; frames: LevelFrames } | { ok: false; problem: string }
serializeLayout(layout: Layout, frames?: LevelFrames): string

// auto-layout
interface FrameChange { entered: string[]; released: { member: string; from: string }[] }
reframe(layout, visible: VisibleGraph, change: FrameChange, options): Layout              // same object if nothing differs

// session
interface SessionState { /* … */ frames: FrameChoices }                                    // settled, all levels
interface HistoryStep { layout: Layout; frames?: FrameStep }                               // FrameStep: choices of the level, dropped, other levels' layouts before/after
convertToFrame(state, key, options): SessionState
convertToShape(state, key, options): SessionState
setMember(state, { frame, member, inside }, options): SessionState
undo(state, options): SessionState;  redo(state, options): SessionState
interface FramePanel {
  key: string; isFrame: boolean
  convert: { enabled: boolean; reason?: string }
  members: { key: string; label: string; relations: string[]; inside: boolean; enabled: boolean; reason?: string }[]   // empty unless isFrame
}
framePanel(state): FramePanel | undefined                                                  // undefined unless exactly one visible shape is selected
```

Layout file v3, one entry at level 3 (an inherited frame with one added member; a frame made here also has `"made": true`):
```json
"frames": {
  "http://analytical.platform.acme.org#PlatformResource": {
    "h": 300,
    "members": [
      "http://analytical.platform.acme.org#TeamPlatformResource"
    ],
    "w": 520,
    "x": -36,
    "y": 200
  }
}
```

**Panel texts.** Relations, from the owner's point of view: `subclass` / `superclass`, `instance` / `type`, and for the other kinds the arrow's label with its direction (`has step some →`, `← created by`). Reasons: "No other shape has a link to Budget at this level." · "In the frame Team." · "Contains this frame." · "Defined at level 2 (basic)."

## Architecture impact
- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none
  - new `reads` / `writes` / `mayDependOn` edges: none
  - dataset contract changes: none (the ACME files are not a registered dataset)
  - base environment variables added or changed: none
- **App level** (`docs/architecture/components.json` and `architecture.md`):
- **Components added/changed:** none added. Changed responsibilities, each still one sentence, updated with the code in T11:
  - diagram-model: "… and the visible part of a graph at a level with **the frames the user chose**"
  - auto-layout: "… or new elements **and changed frames** around a kept layout"
  - document-codec: "… and turns a layout **with the level's frame choices** back into layout-file text"
  - session: "… (source, graph, shown level, **the frame choices of all levels**, a layout …)"
  - app-shell: "… details panel **with the frame controls** …"
- **New dependencies between components:** none. session → auto-layout, session → diagram-model and app-shell → session exist.
- **ADRs:** [ontology-diagram-editor/ADR-1012](../../architecture/adr/1012-layout-file-format-v3-with-frame-choices.md) (layout file v3, supersedes ADR-1007), [ontology-diagram-editor/ADR-1013](../../architecture/adr/1013-frames-from-the-users-choices-settled-across-levels.md) (choices, settling, changes across levels; supersedes the first point of ADR-1008)
- **App environment variables:** none
- **New languages:** none

## Verification map
Unit tests: `npm test -w apps/ontology-diagram-editor`; e2e: `npm run e2e -w apps/ontology-diagram-editor`. Paths are relative to `apps/ontology-diagram-editor/test/` unless they start with `tools/`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 (FR-1) | `unit/session/frame-commands.test.ts` › "AC-1 convert to a frame"; `unit/shell/frame-section.test.tsx` › "AC-1 no link: disabled with the reason" |
| AC-2 (FR-2) | `unit/session/frame-commands.test.ts` › "AC-2 convert to a shape", with and without a parent frame |
| AC-3 (FR-3) | `e2e/frame-choices.spec.ts` › "AC-3 checklist with mouse and keyboard", › "AC-3 dragging changes no membership" |
| AC-4 (FR-4) | `unit/session/frame-panel.test.ts` › "AC-4 reasons"; `unit/session/frame-commands.test.ts` › "AC-4 nested frames" |
| AC-5 (FR-5) | `unit/model/frames.test.ts` › "AC-5 every arrow kind, both directions" and "AC-5 arrows that stay"; `unit/session/frame-panel.test.ts` › "AC-5 hidden relations are listed" |
| AC-6 (FR-6) | `unit/autolayout/reframe.test.ts` › "AC-6 enter", "AC-6 leave", "AC-6 a frame takes its members along", in a crowded layout, with both line shapes; every route stays valid |
| AC-7 (FR-7) | `unit/model/frame-choices.test.ts` › "AC-7 inherited and added"; `unit/session/frame-levels.test.ts` › "AC-7 levels"; `unit/session/frame-panel.test.ts` › "AC-7 names the defining level" |
| AC-8 (FR-8) | `unit/session/frame-levels.test.ts` › "AC-8 untick" and "AC-8 convert back"; `unit/session/frame-levels.test.ts` › "a shape that is no member is drawn outside the frame" |
| AC-9 (FR-9) | `unit/model/frame-choices.test.ts` › "AC-9 second parent" and "AC-9 cycle"; `unit/session/frame-levels.test.ts` › "AC-9 message" and "AC-9 contradicting files" |
| AC-10 (FR-10) | `unit/session/frame-history.test.ts` › "AC-10 one undo restores both levels", "other level edited in between", "redo", "an older layout of level 3 is brought in line"; `unit/shell/save-levels.test.tsx` › "AC-10 Save writes levels 2 and 3" |
| AC-11 (FR-11) | `unit/codec/layout-file.test.ts` › "v3 round trip", "v1 and v2 read without frames made", "unknown version 4"; `e2e/frame-choices.spec.ts` › "AC-11 save and reopen" (also compares the bytes of the `.ttl` and of a second save) |
| AC-12 (FR-12) | `unit/session/reload.test.ts` › "AC-12 last link removed" and "AC-12 new subclass stays outside"; `unit/codec/levels.test.ts` › "AC-12 stale member counted on open"; `unit/session/frame-levels.test.ts` › "a shape that is no member is drawn outside the frame" |
| AC-13 (FR-13) | `unit/codec/levels.test.ts` › "AC-13 only a level 2 file"; `unit/session/frame-levels.test.ts` › "a shape that is no member is drawn outside the frame" |
| AC-14 (FR-14) | `unit/reader/draw-as.test.ts` › "AC-14 no effect on any level; listed as an annotation" |
| AC-15 (FR-15) | `tools/ontology/acme-frames.test.mjs` › "AC-15"; `./20_run_all_UAT.sh --offline`, the three `npm run check:…` commands, `npm test`. Once, in T9: the triples of the new file equal those of `git show 487264c:…` without `:drawAs`, compared as graphs with blank nodes |
| AC-16 (FR-16) | `tools/ontology/acme-frames.test.mjs` › "AC-16 frames and members of the table". Once, in T10: a scratch script prints arrows per level (10, 22, 46, 68), other frames, reports and changed boxes against `487264c` |
| AC-17 | The existing frame tests in `unit/model`, `unit/layout`, `unit/autolayout`, `unit/diagram-view`, `unit/drawio`, `unit/session` and `e2e/frames.spec.ts`, `design-guide.spec.ts`, `drawio-cli.spec.ts`, `perf.spec.ts` pass with frames from choices or a v3 file. The two screenshots are not refreshed |
| NFR speed | `unit/session/frame-commands.test.ts` › "tick at level 4 of acme-v5 within budget(200)"; `e2e/perf.spec.ts` stays green |
| NFR keyboard | The keyboard half of AC-3 |
| NFR git diff | `unit/codec/layout-file.test.ts` › "one line per member, sorted" |
| Quality gate | `npm run lint`, `npm run typecheck`, `npm test`, `pre-commit run --all-files`, `/arch-metrics` |

## Risks and mitigations
- **Many tests get their frames from `drawAs` or `frameLink`** (about 12 files) → they move to `test/support/frames.ts` in T3, the same task that removes the old source. Their assertions on drawing and layout don't change; a changed assertion there is a regression. Tests of the `drawAs` rules themselves (spec 0006 FR-1 – FR-5) are deleted, since the spec replaces those rules.
- **The reader snapshot of spec 0016 (`no-unions.test.ts`) contains `frameLink: true` 7 times** and says that a difference is a regression → in T3 exactly those 7 lines are deleted by hand, never with `--update`; the diff must show nothing else.
- **The frame screenshots must stay the same although `acme-v5.owl.ttl` no longer makes frames** → the e2e helper writes a v3 level 2 file that makes the two frames and presses Auto-layout, which gives ELK the same graph as before. If a picture differs all the same, the user checks it before it is refreshed.
- **Between T3 and T10 the ACME v2 files open without their two frames** → nobody saves ACME in between, and T3 to T10 reach `main` together.
- **A frame grows over shapes that are not members in a crowded diagram** → allowed by the spec, and the spot that grows the frame least is chosen. For ACME, T10 drags the new frames to free space.
- **Complexity limits** (CC ≤ 10) in settling and undo → one small function per rule; `state.ts` is split before it grows.

## Out of scope for this plan
- Everything in the spec's non-goals.
- Deriving a level that has no file from the unsaved layout of a neighbour. It is derived from the neighbour's file, as today.
- A nicer arrangement of the ACME diagrams than "no new overlaps"; the user arranges them (idea Q9).
