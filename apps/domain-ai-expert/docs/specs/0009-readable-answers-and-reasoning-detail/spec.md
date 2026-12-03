# Spec 0009 · Domain AI expert: readable answers, adjustable reasoning detail, a legend and a three-column full-width layout

- **Status:** implemented
- **Scope:** app `domain-ai-expert` (Q1)
- **Idea:** [0009-readable-answers-and-reasoning-detail](../../../../../docs/ideas/0009-readable-answers-and-reasoning-detail.md)
- **Last updated:** 2026-12-03

## Problem
The domain AI expert (spec 0008) gives well-founded answers, but they are hard to read. The model writes Markdown, and the UI shows it as raw text with literal `**`, `#` and `-`, like a `.md` file before "Open as Preview". Every citation is shown in full inline, as a triple with its status word and badges, so the evidence breaks up the sentences it supports. The status words repeat on every chip without ever being explained once. The tool calls are a list of raw JSON above each answer. The page is a fixed 60 rem column with the options in a row above the chat, so a wide window is mostly empty. The ontology author wants to read an answer as easily as a previewed Markdown file and to choose how much of the evidence they see.

## Goals
- Answers read like rendered Markdown.
- The user chooses how much citation detail to see, from a coloured marker to the full triple and its chain, and can open any single citation in full.
- One legend explains the citation colours and marks, instead of repeating words on every chip.
- The steps the expert took are visible while it works and out of the way when it is done.
- The page uses the whole window width: options on the left, chat in the middle (elastic), element details on the right.

## Non-goals
- Changing what the expert answers: no change to the system prompt, the tools, the reasoner, the citation check or the verdicts.
- Replacing IRIs with labels in the answer prose or in the triples (Q2, Q3).
- Changing the content of the exported Markdown, other than adding the steps (Q14).
- Settings stored on the server, or shared between browsers (Q8).
- A mobile or touch-first layout. Narrow windows stay usable (FR-12) but are not designed for.
- Explaining verdicts, badges or reasoner rules in the legend (Q6).

## Users and scenarios
1. As the ontology author, I ask a question and read the answer as formatted text with headings, lists and tables, each claim followed by a small coloured marker instead of a full triple.
2. As the author, I wonder why one claim holds, click its marker, and see the full triple, its status and, one click further, the reasoning chain. Clicking again folds it back.
3. As the author checking evidence closely, I switch the detail level to 3 and see every citation in full, for all answers.
4. As a newcomer to the app, I open the legend in the options panel and learn what green, blue, red, grey and the warning mark mean.
5. As the author, I watch the grey steps chip list the searches while the answer is worked out, see it fold when the answer arrives, and reopen it later to check what was searched.
6. As the author on a wide monitor, I see options, chat and element details side by side, widen the element panel by dragging its edge, and fold the options panel when I need room. Next time I open the app, the panels and settings are as I left them.

## Functional requirements
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-1  | The answer text is rendered as Markdown (CommonMark plus tables): headings, emphasis, bullet and numbered lists, tables, inline code and code blocks, block quotes and links. Raw HTML in the model's text is shown as text, never interpreted. Citations keep working wherever they appear in the Markdown, including inside list items and table cells (Q2). | must |
| FR-2  | Streaming text is rendered as Markdown too, as it arrives; an unfinished construct (e.g. an open `**`) may show raw until it is closed. | should |
| FR-3  | A global **detail level** for citations, chosen in the options panel, default **1** (Q4, Q5): **1** a small rounded marker in the status colour with a ▸ and nothing else; **2** the cited triple in today's notation on one line, in the status colour, without status word or badges, clipped with "…" when wider than the line; **3** the full triple, its status word and its badges, with the reasoning chain behind a ▸ toggle (Q13). The level applies to every answer on the page, including earlier ones. | must |
| FR-4  | Clicking a citation at level 1 or 2 shows that citation as at level 3; clicking it again returns it to the global level. Changing the global level resets every citation to it (Q5). | must |
| FR-5  | Status colours: **stated** green, **inferred** blue, **unverified** red, each as a rounded rectangle, at every level. | must |
| FR-6  | A citation that is **unconfirmed** or **depends on the inconsistency** carries a warning mark (⚠) at every level; hovering or focusing the mark names the warning(s). At level 3 the badges show as today (Q12). | must |
| FR-7  | At levels 1 and 2 every citation still has an accessible name containing its triple and status, and a hover tooltip showing the triple. | must |
| FR-8  | A **legend**, a foldable section at the bottom of the options panel, explains in one line each: stated (green), inferred (blue), unverified (red), the grey steps chip and the ⚠ mark. It is open on the first visit; its open/closed state is remembered (Q6, Q16). | must |
| FR-9  | The tool calls of a turn are shown as one grey foldable **steps chip** ("N steps"), listing each step's tool name (search, describe, neighbours, check_statement, …), its input and, if it failed, the error. It is open while the turn is being worked out, folds automatically when the turn completes (answer or error), and the user can reopen and fold it again (Q6). | must |
| FR-10 | Layout of a loaded session: three columns filling the window width: **options panel** on the left, **chat** in the middle, **element panel** on the right. The chat takes all remaining width and grows and shrinks with the window (Q9, Q10, idea third message). | must |
| FR-11 | The options panel holds, top to bottom: the file summary (file name, stated/inferred triple and element counts, ignored imports), Choose another file, New conversation, Export, Teacher level, Show technical, Detail level, Legend (Q15, idea second message). The inconsistency notice with its chains stays as a banner above the chat (Q15). | must |
| FR-12 | Side panels: each can be folded to a thin strip and unfolded again; each can be resized by dragging its inner edge, within a minimum and maximum width; below a window width set at `/plan` both fold automatically, and unfold again when the window is wide enough, unless the user folded them. The chat column never becomes narrower than a minimum set at `/plan` while a panel is unfolded by auto-layout (Q11). | must |
| FR-13 | The element panel is hidden until an IRI is clicked; it then shows that element (FR-16 of spec 0008) and has a × that hides it again. Clicking another IRI replaces its content (Q11). | must |
| FR-14 | Detail level, teacher level, show technical, legend open/closed, each side panel's width and folded state are stored in the browser's localStorage and restored on reload and after an app restart. Nothing is written on the server. Invalid or missing stored values fall back to the defaults (Q8). | must |
| FR-15 | The Markdown export keeps its full content whatever the screen shows (every citation with status, badges and full chain) and adds each turn's steps (tool name and input) (Q14). | could |

## Apps and shared data affected
- **This app only:** the browser UI of `domain-ai-expert` (layout, answer rendering, citation chips, steps chip, legend, settings storage) and its Markdown export.
- No dataset read or written changes, no libraries, no contract changes, no base or app env variables, no other app. The server API and stream events stay as they are unless `/plan` finds a reason to add to them (additive only).
- A Markdown renderer may become a new UI dependency; `/plan` chooses it (and records an app ADR if it does).

## Non-functional requirements
- **Security:** model text is untrusted. Rendering Markdown must not execute script or inject HTML: raw HTML is escaped, and links only allow `http`, `https` and `mailto`, opening in a new tab with `rel="noopener noreferrer"`.
- **Accessibility:** colour is never the only carrier of meaning: status is in each citation's accessible name, the ⚠ mark is text, and the legend names each colour. Chips, the steps chip, fold buttons and resize handles are keyboard-operable.
- **Performance:** switching the detail level re-renders a conversation of 20 answers with 200 citations in under 100 ms; streaming Markdown keeps up with the token stream without visible lag.
- **No regression:** every acceptance criterion of spec 0008 still passes (its UI tests are updated to the new layout where needed, not weakened).

## Acceptance criteria
- [ ] AC-1 (FR-1): Given a recorded answer whose text contains a heading, bold text, a bullet list, a numbered list, a table and a code span, when it is shown, then each renders as the matching HTML element and no literal `**`, `#` or leading `- ` remains (component test).
- [ ] AC-2 (FR-1): Given an answer with citations inside a list item and a table cell, when it is shown, then each citation renders as a chip in that item or cell with its correct status (component test).
- [ ] AC-3 (FR-1, NFR security): Given an answer containing `<script>`, an `<img onerror>` tag and a `javascript:` link, when it is shown, then no script runs, the tags appear as text, and the link is not clickable as `javascript:` (component test).
- [ ] AC-4 (FR-2): Given a stubbed stream that sends a bullet list in several deltas, when the deltas arrive, then the partial text is shown as a list before the answer event (component test).
- [ ] AC-5 (FR-3, FR-5): Given an answer with one stated, one inferred and one unverified citation, when the detail level is 1, then each chip shows only a ▸ marker in green, blue or red and no triple text; at level 2 each shows its triple on one line without status word or badges; at level 3 each shows the triple, status word and badges, and the inferred one's chain is hidden until its ▸ toggle is used (component test).
- [ ] AC-6 (FR-3): Given a level-2 citation whose triple is wider than its line, then it is clipped with "…" and does not wrap (e2e test, visual check of the element's height).
- [ ] AC-7 (FR-4): Given level 1, when a chip is clicked, then it shows as level 3 while the others stay at level 1; when clicked again it returns to level 1; when the global level changes to 2, every chip shows level 2 (component test).
- [ ] AC-8 (FR-6): Given a citation marked unconfirmed and one marked depends-on-inconsistency, then at levels 1, 2 and 3 each carries a ⚠ mark whose tooltip names its warning (component test).
- [ ] AC-9 (FR-7): Given level 1, then each chip's accessible name contains its triple and its status word, and its `title` contains the triple (component test).
- [ ] AC-10 (FR-8): Given a first visit (empty localStorage), then the legend is open and lists stated/green, inferred/blue, unverified/red, steps/grey and ⚠; when folded and the page reloaded, it stays folded (e2e test).
- [ ] AC-11 (FR-9): Given a stubbed model that makes three tool calls, one failing, before answering, when the turn runs, then the grey steps chip is open and lists each call as it arrives; when the answer arrives, it is folded and shows "3 steps"; when clicked, it lists the three calls with their inputs and the failed one's error (component test).
- [ ] AC-12 (FR-9): Given a turn that ends in an error, then the steps chip folds as well (component test).
- [ ] AC-13 (FR-10, FR-11): Given a loaded session in a 1600 px wide window, then the options panel is at the left edge, the chat is in the middle and the chat's width plus the panels' widths equal the window width; resized to 1200 px, the chat narrows and the panels keep their widths (e2e test).
- [ ] AC-14 (FR-11): Given a loaded session, then the options panel contains, in this order, the file name and counts, Choose another file, New conversation, Export, Teacher level, Show technical, Detail level and Legend, and each control works as before (e2e test). Given an inconsistent fixture, the inconsistency notice is shown above the chat (e2e test).
- [ ] AC-15 (FR-12): Given an unfolded options panel, when its fold button is pressed, then it becomes a thin strip and the chat widens; pressing again restores it (e2e test).
- [ ] AC-16 (FR-12): Given the element panel is open, when its inner edge is dragged 100 px, then its width changes by 100 px (clamped to its min/max) and the chat width by −100 px (e2e test).
- [ ] AC-17 (FR-12): Given both panels unfolded, when the window is narrowed below the auto-fold width, then both fold; widened again, they unfold. A panel the user folded stays folded when widened (e2e test).
- [ ] AC-18 (FR-13): Given a fresh session, then no element panel is shown; when an IRI is clicked, it appears with that element's triples; when another IRI is clicked, its content changes; when × is pressed, it disappears (e2e test).
- [ ] AC-19 (FR-14): Given the user sets detail level 2, teacher level 1, show technical on, folds the options panel and widens the element panel, when the page is reloaded and when the app is restarted, then all these are restored. Given a corrupted stored value, the defaults are used and no error is shown (e2e test + unit test of the settings store).
- [ ] AC-20 (FR-15): Given a conversation with tool calls, citations and a chain, when exported at detail level 1, then the Markdown contains every question, answer, citation with status, chain, and each turn's tool calls with their inputs (unit test of the exporter).
- [ ] AC-21 (NFR performance): Given a conversation of 20 recorded answers with 200 citations in total, when the detail level is changed, then the re-render completes in under 100 ms (timed component test).
- [ ] AC-22 (NFR no regression): The full test suite of the app, including all spec 0008 tests (updated to the new layout), passes.

## Edge cases and failure modes
- **Model writes no Markdown:** plain paragraphs render as paragraphs, as before.
- **Citation splits a Markdown construct** (e.g. inside `**…**` or a link text): the citation still becomes a chip; the surrounding formatting may be lost for that construct but no raw `[[…]]` is shown.
- **`[[not-covered: …]]` marker:** still removed from the rendered text and shown as the not-covered notice.
- **Very long tables:** the table scrolls horizontally inside the answer instead of widening the chat.
- **Answer with no tool calls:** no steps chip is shown.
- **localStorage unavailable** (blocked or full): settings work for the page's lifetime and fall back to defaults on reload, without an error.
- **Stored panel width larger than the current window allows:** clamped to the maximum that leaves the chat its minimum width.
- **Element panel open when a new file is chosen or a new conversation starts:** the element panel closes (its content may refer to the old file).
- **Verdict tables and the "contains unverified evidence" flag:** unchanged in content; they keep their place under and above the answer text.

## Open questions
- None at spec level. For `/plan`: the Markdown renderer (library or own), the panels' default/min/max widths, the auto-fold window width and the chat's minimum width.
