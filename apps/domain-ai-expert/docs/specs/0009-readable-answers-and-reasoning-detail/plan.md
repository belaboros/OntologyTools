# Plan 0009 · Domain AI expert: readable answers, adjustable reasoning detail, a legend and a three-column full-width layout

- **Status:** implemented
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-03

## Approach

All of this is browser work in `chat-ui`, plus one small addition to the server's Markdown export. The server API, the stream events, the prompt, the tools, the reasoner and the citation check do not change. The answer and its citations (`AnswerEvent.text`, `citations[].start/end`) already carry everything the new view needs, and the session already sees every `tool_call` event it would need for the export.

1. **Markdown without HTML.** A new app component, `markdown-view` (`src/markdown/`), parses the answer with **`mdast-util-from-markdown` + the GFM table extension** (`micromark-extension-gfm-table`, `mdast-util-gfm-table`) into a syntax tree and renders that tree **directly to Preact elements**. Nothing is ever turned into an HTML string or passed to `innerHTML`, so model text cannot inject markup: `html` nodes are rendered as text, links are kept only for `http:`, `https:` and `mailto:` (with `target="_blank" rel="noopener noreferrer"`; any other link becomes plain text), and images become their alt text, so nothing is fetched ([domain-ai-expert/ADR-0005](../../architecture/adr/0005-markdown-rendered-from-a-syntax-tree.md)).
2. **Citations as slots.** Before parsing, every citation's `[start, end)` range is replaced by a sentinel of Unicode private-use characters (`U+E000`, the slot number, `U+E001`). Markdown does not interpret those characters, so the sentinel survives wherever the citation sits (a paragraph, a list item, a table cell, emphasis). When `markdown-view` renders a text node (or inline code) it splits the text on sentinels and calls the caller's `renderSlot(n)`, which returns the citation chip. A citation inside a link's URL or an image is restored as its raw text (spec edge case: formatting may be lost, but no raw `[[…]]` reaches the screen in prose). The `[[not-covered: …]]` marker is removed before parsing, as today.
3. **Streaming.** While text deltas arrive, the same renderer runs on the partial text (FR-2, AC-4). Complete `[[…]]` markers in the partial text are slots too, rendered as a neutral "pending" chip (no status yet); an unfinished trailing `[[…` is hidden. The parse is memoised per text, and re-rendering is coalesced to one per animation frame, so a long answer parses at most about 60 times a second.
4. **Citation chips by detail level.** A `DetailContext` holds the global detail level and a **generation** number that increases on every change. Each `Citation` keeps only "expanded at generation g"; it is expanded when `g` equals the current generation, so changing the level folds every chip back without an effect per chip (FR-4). Only chips read the context, and each answer's parse is memoised, so a level change re-renders chips, not Markdown (AC-21).
   - **Level 1:** a `<button class="chip {status}">` holding only `▸` (and `⚠` if any), in the status colour.
   - **Level 2:** the same button with the triple on one line (`white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%`), no status word, no badges.
   - **Level 3 / expanded:** today's chip (IRIs clickable, status word, badges), with the chain behind a `▸` toggle (`<details>`). A chip expanded by a click starts with a `▾` button that folds it back.
   - At levels 1 and 2 the button's accessible name is "`<status>` citation: `<triple>`" plus its warnings, and its `title` is the triple (FR-7). The `⚠` is a text character in a `span` with its own `title` and accessible name naming the warning(s) (FR-6).
5. **Steps chip.** `ToolCalls` becomes `Steps`: a grey `<details class="steps">` whose summary reads "N steps" ("1 step"). Its open state is held by the turn view: open while the turn has neither an answer nor an error, set to closed once when the turn completes, and toggled freely by the user after that (FR-9). No tool calls means no chip.
6. **Three columns.** A CSS grid fills the window (`height: 100vh`): `options | handle | chat (1fr) | handle | element`. Each column scrolls on its own; the question box stays at the bottom of the chat column. A folded panel is a 28 px strip with an unfold button. A handle is a `role="separator"` element, dragged with the pointer or moved with ←/→ (16 px a step) when focused. The pure rules (clamp, resize, fold, auto-fold) live in `src/ui/panes.ts`, adapted from the diagram editor's `pane-widths.ts` (spec 0002). They are copied, not shared, because apps never import from each other and a library for about 100 lines fails ADR-0015's "real shared code" bar.
7. **Settings in the browser.** `src/ui/settings.ts` reads and writes one localStorage key, `domain-ai-expert.settings`, holding detail level, teacher level, show technical, legend open, and each panel's width and folded flag. Every field is validated on its own; a missing or invalid field takes its default; storage that throws (blocked, full) is treated as absent, so settings live for the page's lifetime (FR-14, edge cases). Only what the user chooses is saved: auto-fold and the clamping to a small window are applied to what is shown, never written back.
8. **Export.** `session.ts` adds each `tool_call` event to the turn's transcript; `toMarkdown` writes a "Steps" list (tool name, input as JSON, and the error of a failed one) before each answer. The rest of the export is unchanged and does not depend on what the screen shows (FR-15).

### Sizes chosen at `/plan` (spec open questions)

| Value | Size |
|-------|------|
| Options panel: default · min · max width | 280 · 200 · 480 px |
| Element panel: default · min · max width | 420 · 280 · 720 px |
| Folded strip / resize handle | 28 px / 6 px |
| Chat minimum width | 480 px |
| Auto-fold below window width | 1000 px |

At 1000 px both panels at their minimums leave the chat 1000 − 200 − 280 − 12 = 508 px, so the chat minimum holds at the threshold. Between 1000 px and the width the chosen panel widths need, the shown widths are clamped (the element panel first, then the options panel) so the chat keeps 480 px.

**Auto-fold:** below 1000 px both panels are shown folded. A user who unfolds one while narrow keeps it open until the window crosses the threshold again. When the window grows past 1000 px, a panel unfolds unless the user folded it (that flag is saved).

## Alternatives considered

- **`marked` or `markdown-it` to an HTML string, cleaned with DOMPurify, set with `innerHTML`:** mature and fast, but the safety rests on a sanitiser configured right, and the chips are Preact components with handlers and state, so they would have to be mounted into placeholders after every render (portals or a second render pass), which also breaks streaming updates. Rejected for ADR-0005.
- **`markdown-it` tokens rendered to Preact ourselves:** safe with `html: false`, but its token stream is flat (open/close pairs) and would need rebuilding into a tree first, and it is three times larger than the mdast parser for features we do not use. Rejected.
- **Our own Markdown parser:** no dependency, but CommonMark lists, emphasis and tables have many edge cases, and the code would sit at the complexity limits. Rejected.
- **Full GFM (`micromark-extension-gfm`):** adds strikethrough, task lists, footnotes and autolink literals the spec does not ask for. Only the table extension is used; the others can be added later in one line.
- **Citation chips keyed by the detail level (remount on change)** instead of the generation number: simpler, but remounting 200 chips with their `<details>` is slower and drops focus. Rejected.
- **A shared `libs/ui-panes` library** for the pane rules used by both apps: would change `ontology-diagram-editor` and the system level for about 100 lines. Rejected for now; revisit if a third app needs resizable panes.
- **Settings in the server session:** spec non-goal (Q8).

## Components and files

All paths under `apps/domain-ai-expert/`.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `package.json`, root `package-lock.json` | changed | Add `mdast-util-from-markdown` 2.1.0, `mdast-util-gfm-table` 2.0.1, `micromark-extension-gfm-table` 2.1.2 (exact versions, as the other dependencies) |
| `tsconfig.json`, `tsconfig.server.json` | changed | Browser config includes `src/markdown/**` and `test/unit/markdown/**`; server config excludes them |
| `src/markdown/index.ts` | new | Public entry of `markdown-view`: `MarkdownView`, `withSlots`, types |
| `src/markdown/parse.ts` | new | `withSlots(text, ranges)` replaces ranges with sentinels; `parse(text)` → mdast with tables |
| `src/markdown/render.tsx` | new | mdast → Preact elements; text split on sentinels into `renderSlot(n)`; html as text; link scheme check; images as alt text; tables wrapped in a horizontally scrolling box |
| `src/ui/settings.ts` | new | Settings type, defaults, per-field validation, `loadSettings` / `saveSettings` with a storage that may be missing or throw |
| `src/ui/panes.ts` | new | Pure pane rules: sizes table, clamp to window, resize, fold/unfold, auto-fold state |
| `src/ui/detail.ts` | new | `DetailContext` (level, generation) |
| `src/ui/components/Layout.tsx` | new | Three-column grid, `ResizeHandle` (pointer + keyboard), folded strips, `usePanes` (window size, auto-fold, saving) |
| `src/ui/components/OptionsPanel.tsx` | new | File summary, Choose another file, New conversation, Export, Teacher level, Show technical, Detail level, Legend (replaces `Summary`/`Toolbar` of `Session.tsx`) |
| `src/ui/components/Legend.tsx` | new | Foldable legend: stated/green, inferred/blue, unverified/red, steps/grey, ⚠ |
| `src/ui/components/Citation.tsx` | new | One citation chip at level 1, 2 or 3, click to expand/fold, ⚠ mark, accessible name and title; pending chip while streaming |
| `src/ui/components/Steps.tsx` | new | The grey foldable steps chip (replaces `ToolCalls` in `TurnView.tsx`) |
| `src/ui/components/Answer.tsx` | changed | Answer text through `MarkdownView` with citation slots; flags, notices, verdict tables unchanged |
| `src/ui/components/TurnView.tsx` | changed | Steps chip with its open state; streaming text through `MarkdownView` |
| `src/ui/components/Chat.tsx` | changed | Holds settings (loaded, saved), detail context, element panel; closes the element panel on new conversation; lays out through `Layout` |
| `src/ui/components/Session.tsx` | changed | Keeps only the inconsistency banner shown above the chat |
| `src/ui/components/SidePanel.tsx` | changed | Becomes the right column's content; × closes it |
| `src/ui/styles.css` | changed | Grid layout, strips, handles, chip levels and colours, steps chip, legend, Markdown typography, table scroll |
| `src/session/markdown.ts` | changed | `TranscriptTurn.steps`; "Steps" list in the export |
| `src/session/session.ts` | changed | Records `tool_call` events in the turn's transcript |
| `test/fixtures/recordings/e2e-layout/01-markdown-answer.json` | new | Looping answer with a heading, list, table and a long restriction citation, for the layout e2e server |
| `playwright.config.ts` | changed | A third server (port 5191, file opened, replay dir `e2e-layout`) for the layout and options e2e tests |

## Data and interfaces

```ts
// src/markdown/index.ts (markdown-view)
export interface Range { start: number; end: number }
/** Text with each range replaced by a sentinel for slot i (ranges sorted, not overlapping). */
export function withSlots(text: string, ranges: readonly Range[]): string;
export function MarkdownView(props: { text: string; renderSlot: (i: number) => ComponentChild; class?: string }): VNode;

// src/ui/settings.ts
export type DetailLevel = 1 | 2 | 3;
export interface PanelSetting { width: number; folded: boolean }
export interface Settings {
  detailLevel: DetailLevel;            // default 1
  teacherLevel: 1 | 2 | 3;             // default 3 (as in spec 0008)
  showTechnical: boolean;              // default false
  legendOpen: boolean;                 // default true
  options: PanelSetting;               // default { width: 280, folded: false }
  element: PanelSetting;               // default { width: 420, folded: false }
}
export const SETTINGS_KEY = "domain-ai-expert.settings";
export function loadSettings(storage: Pick<Storage, "getItem"> | undefined): Settings;
export function saveSettings(storage: Pick<Storage, "setItem"> | undefined, s: Settings): void;

// src/ui/detail.ts
export const DetailContext: Context<{ level: DetailLevel; generation: number }>;

// src/session/markdown.ts
export interface TranscriptTurn { question: string; steps?: { name: string; input: unknown; error?: string }[]; answer?: AnswerEvent; error?: string }
```

Export, per turn, before the answer:

```markdown
Steps:
1. search `{"terms":["dashboard"],"limit":10}`
2. describe `{"iri":":Nope"}`: failed: No such element
```

No change to `src/api/**` (routes, requests, stream events).

## Architecture impact

- **System level** (root `docs/architecture/components.json`, then `tools/monorepo/system-map.sh`):
  - apps / libraries / datasets added: none
  - new `reads` / `writes` / `mayDependOn` edges: none
  - dataset contract changes: none
  - base environment variables added or changed: none
- **App level** (`apps/domain-ai-expert/docs/architecture/components.json` and `architecture.md`):
- **Components added/changed:**
  - new `markdown-view` (`src/markdown/**`, public `src/markdown/index.ts`): "Renders untrusted Markdown text as Preact elements, never as HTML, with a caller-drawn slot for each marked range."
  - `chat-ui` responsibility rewritten so it reads as one job: "Shows the file picker and, for a loaded session, the three-column view of options, conversation and element details, keeping the view settings in the browser."
  - `session`: responsibility unchanged (the export already is its job); it now keeps each turn's steps.
- **New dependencies between components:** `chat-ui → markdown-view` (markdown-view depends on no app component; it is the most stable of the two, I = 0). Acyclic.
- **ADRs:** [domain-ai-expert/ADR-0005](../../architecture/adr/0005-markdown-rendered-from-a-syntax-tree.md) · render the model's Markdown from a syntax tree into Preact elements, never as HTML. No root ADR: nothing another app can see changes.
- **Diagrams:** `architecture.md` §3 gains `markdown-view` in the Browser box with `ui --> md`; §1/§5 mention the Markdown rendering and the three-column view; §4 is regenerated by `/arch-metrics`.
- **App environment variables:** none.
- **New languages:** none (TypeScript, TSX and CSS are registered).

## Verification map

Component tests use the existing jsdom setup and `fake-client.ts`; e2e tests use Playwright against the real server with the replay client.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `test/unit/markdown/render.test.tsx` › "renders headings, emphasis, lists, tables and code as elements"; `test/unit/ui/answer-markdown.test.tsx` › "shows a recorded answer as Markdown, with no literal ** # or leading - " |
| AC-2 | `test/unit/ui/answer-markdown.test.tsx` › "puts citations inside a list item and a table cell as chips with their status" |
| AC-3 | `test/unit/markdown/render.test.tsx` › "shows script, img onerror and javascript: links as text"; `answer-markdown.test.tsx` › "no script runs and no javascript: href" (spy on `window.alert`, no `<script>`/`<img>` in the DOM, no `href` starting `javascript:`) |
| AC-4 | `test/unit/ui/streaming.test.tsx` › "renders a streamed bullet list as a list before the answer arrives" |
| AC-5 | `test/unit/ui/citation-levels.test.tsx` › "level 1: marker only", "level 2: one-line triple, no status or badges", "level 3: triple, status, badges, chain behind a toggle" |
| AC-6 | `test/e2e/layout.spec.ts` › "a long level-2 citation is clipped with … on one line" (chip height ≤ 1.5 × line height, `scrollWidth > clientWidth`, `text-overflow: ellipsis`) |
| AC-7 | `citation-levels.test.tsx` › "a click opens one chip in full and a second click folds it; a level change resets every chip" |
| AC-8 | `citation-levels.test.tsx` › "unconfirmed and inconsistency-dependent citations carry ⚠ with a naming tooltip at levels 1, 2 and 3" |
| AC-9 | `citation-levels.test.tsx` › "level-1 chips have an accessible name with triple and status, and the triple as title" |
| AC-10 | `test/e2e/options.spec.ts` › "the legend is open on a first visit, lists the five entries, and stays folded after a reload" |
| AC-11 | `test/unit/ui/steps.test.tsx` › "the steps chip is open while the turn runs, folds to '3 steps' on the answer, and reopens with inputs and the error" (replaces `tool-calls.test.tsx`, keeping its cap-notice check) |
| AC-12 | `steps.test.tsx` › "the steps chip folds when the turn ends in an error" |
| AC-13 | `test/e2e/layout.spec.ts` › "three columns fill 1600 px; at 1200 px the chat narrows and the panels keep their widths" |
| AC-14 | `test/e2e/options.spec.ts` › "the options panel lists its controls in order and each works" (choose another file, new conversation, export download, teacher level and show technical sent with the question, detail level changes chips); `test/e2e/inconsistency.spec.ts` › extended: notice is above the chat, outside the options panel |
| AC-15 | `layout.spec.ts` › "folding the options panel leaves a strip and widens the chat; unfolding restores it" |
| AC-16 | `layout.spec.ts` › "dragging the element panel's edge by 100 px changes it by 100 px and the chat by −100 px" (plus `test/unit/ui/panes.test.ts` for the clamping) |
| AC-17 | `layout.spec.ts` › "below 1000 px both panels fold and unfold again when widened; a user-folded panel stays folded" (plus `panes.test.ts` › auto-fold rules) |
| AC-18 | `layout.spec.ts` › "the element panel appears on an IRI click, changes on another, and closes with ×" |
| AC-19 | `test/unit/ui/settings.test.ts` › "round-trips every field", "falls back per field on invalid values", "works without storage or when it throws"; `options.spec.ts` › "settings survive a reload and a browser restart" (second context created from the first one's `storageState`) |
| AC-20 | `test/unit/session/export.test.ts` › "adds each turn's steps with their inputs and errors" (existing checks for citations, statuses and chains stay) |
| AC-21 | `test/unit/ui/detail-perf.test.tsx` › "changing the detail level re-renders 20 answers with 200 citations in under 100 ms" (timed with `performance.now()` around the change inside `act`) |
| AC-22 | `npm test -w apps/domain-ai-expert`, `npm run e2e -w apps/domain-ai-expert`, `npm run lint -w apps/domain-ai-expert` all pass; spec 0008 UI tests updated (chips opened before their text/IRIs are checked, tool calls inside the steps chip), none removed |

## Risks and mitigations

- **Sentinel characters in the model's own text** (U+E000/U+E001 are private-use and never produced in practice) → `withSlots` strips any existing occurrences before inserting its own; a unit test covers it.
- **Citation offsets refer to the raw text** while the not-covered marker is removed → slots are inserted first, on the raw text, and the not-covered marker is removed after, from the sentinel text.
- **Re-parsing on every delta** could lag on very long answers → parse memoised by text and renders coalesced to one per animation frame; the streaming test runs with the replay chunking.
- **jsdom has no layout**, so widths, clipping and auto-fold cannot be checked in component tests → those ACs are e2e; the width arithmetic is unit-tested in `panes.test.ts`.
- **E2e replay is a shared queue** per server process (recordings are served in file-name order) → the new e2e tests use their own server and replay folder whose single recording loops, so they never shift the answers the spec 0008 e2e tests expect.
- **Nested interactive elements** (IRI buttons inside a chip button) are invalid → at levels 1 and 2 the chip is a single button with no buttons inside; IRIs become clickable once the chip is expanded (level 3), which the updated side-panel test does first.
- **New dependencies** → exact versions, `npm run audit` in the quality gate; they are small, ESM, with no install scripts.

## Changes during implementation

Small differences from the text above, found while building; none changes the spec.

- **Resize handles sit inside their panel's inner edge**, not in their own grid columns. The grid is `options | chat (1fr) | element`, so the three column widths add up to exactly the window width (AC-13), and the chat-minimum arithmetic has no 12 px of handles: at 1000 px both panels at their minimums leave the chat 1000 − 200 − 280 = 520 px.
- **A citation in a link's URL or an image's URL** is shown as its chip after the link text (the link is dropped), rather than as raw text, so the spec's edge case ("the citation still becomes a chip … no raw `[[…]]`") holds there too.
- **The test replay hook keeps the `loop` flag** of the last recording in its folder (`src/server/model.ts`, tested in `test/unit/server/replay-hook.test.ts`), which the looping `e2e-layout` recording needs. Test-only; no change for a real model.
- **A level-2 chip inside a table cell is capped at 30 rem**, because a table cell grows with its content and would otherwise never clip (AC-6).
- **`Answer` is memoised and `onElement` is stable**, so a detail-level change re-renders only the chips (found by `/review-spec`).

## Out of scope for this plan

- Labels instead of IRIs in prose or triples (spec non-goal, Q2/Q3).
- Strikethrough, task lists, footnotes and autolink literals (not in "CommonMark plus tables").
- A shared panes library with `ontology-diagram-editor`.
- Mobile or touch-first layout.
