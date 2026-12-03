# 0009 · Domain AI expert: readable answers, adjustable reasoning detail, a legend, options on the right and a full-width layout

- **Status:** done
- **Scope:** domain-ai-expert
- **Captured:** 2026-12-03
- **Spec:** [spec 0009](../../apps/domain-ai-expert/docs/specs/0009-readable-answers-and-reasoning-detail/spec.md)

## Original idea

**2026-12-03 (first message):**

> Pain point 1:
> The response contain **text** parts, which are not user friendly.
> e.g.: prefer reading *.md files in VS Code via "Open as Preview"
>
> Pain point 2:
> The reasoning proof breaks the reading experience.
>
> Suggestion:
> Allow the user to control how much detail to see from the reasoning.
> e.g.:
> 1. just the triangle in a a colored rounded rectangle.
> 2. single-line short statement
> 3. full statement
>
>
> Pain point 3:
> The reasoning-levels are repeated.
> Suggestion: add a legend to explain the color coding:
> - "stated" in a green rounded rectangle
> - "inferred" in a blue rounded rectangle
> - ... in a red rounded rectangle
> - ...

**2026-12-03 (second message):**

> Extend idea 0009 with the option to move the options to the right side:
>  - choose another file 
>  - new conversation
>  - export
>  - teacher level
>  - show technical
>  - legend

**2026-12-03 (third message):**

> Extend idea 0009: utilize the full width of the window horizontally and grow/srink elastically.

Related: [idea 0008](0008-domain-ai-expert.md), [spec 0008](../../apps/domain-ai-expert/docs/specs/0008-domain-ai-expert/spec.md).

## Q&A log

<!--
Append one entry per question, oldest first. Never delete entries.

### YYYY-MM-DD · <stage: idea | spec | plan | implement | review | architecture | scaffold> · Q<n>
**Asked by:** Claude | user
**Q:** [<skill · stage>] <question exactly as asked>
**Options offered:** <list, or "free text">
**A:** <the answer, verbatim if it is the user's; a summary if it is Claude's>
**Effect:** <what changed because of it, e.g. "added FR-4 to spec">
-->

### 2026-12-03 · spec · Q1
**Asked by:** Claude
**Q:** [spec · scope] I think idea 0009 concerns only the domain-ai-expert app's browser UI (and maybe its system prompt and the Markdown export), with no libraries, datasets or base env variables touched and no other app depending on it. Is that the scope?
**Options offered:** App domain-ai-expert (Recommended) · System
**A:** App domain-ai-expert (Recommended)
**Effect:** Scope set to app `domain-ai-expert`; spec goes to `apps/domain-ai-expert/docs/specs/0009-readable-answers-and-reasoning-detail/`.

### 2026-12-03 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] Pain point 1 says the answer's text parts are not user friendly, like a .md file before 'Open as Preview'. Today the answer is shown as raw text, so any Markdown the model writes (**bold**, # headings, lists, tables) appears as literal symbols. What should 'readable' mean?
**Options offered:** (multi-select) Render Markdown (Recommended) · Ask model for structure · Labels not IRIs in prose
**A:** Render Markdown (Recommended)
**Effect:** FR for rendering the answer's Markdown; no system-prompt change and no label substitution in prose (non-goals).

### 2026-12-03 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] For the three reasoning-detail levels, what should level 2 'single-line short statement' show for a cited triple such as `:Dataset rdfs:subClassOf :PlatformResource` (inferred)?
**Options offered:** Labels in plain words · Triple, one line · Labels as a triple
**A:** Triple, one line
**Effect:** Level 2 shows the triple in today's notation on one line, without badges or chain, clipped with … if long.

### 2026-12-03 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the detail level be controlled?
**Options offered:** Global, per-chip expand (Recommended) · Global only · Per answer
**A:** Global, per-chip expand (Recommended)
**Effect:** One global detail setting in the options panel; clicking a chip expands that citation further.

### 2026-12-03 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] Which reasoning-detail level should a fresh page start with, and what should clicking a chip do?
**Options offered:** Start at 1; click opens full (Recommended) · Start at 2; click opens full · Start at 1; click steps up
**A:** Start at 1; click opens full (Recommended)
**Effect:** Default detail level 1; clicking a chip toggles that chip between the global level and full.

### 2026-12-03 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] What should the legend explain? (Today a chip can be stated/inferred/unverified and can carry 'unconfirmed' and 'depends on the inconsistency' badges; verdicts are True/False/Unknown/Partly.)
**Options offered:** (multi-select) Citation statuses · Badges · Verdicts · Chain rules
**A:** Citation statuses + introduce a foldable grey chip for the steps done: search, describe, check_statement. The Grey chip is open during the searching steps and folds automatically when the last step completed. The user may re-open it to check the specific search steps.
**Effect:** Legend covers the citation statuses (and the new grey steps chip). New FR: the tool-call list becomes a grey foldable "steps" chip, open while the answer is being worked out, folded automatically when it completes, re-openable.

### 2026-12-03 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] The element side panel (click an IRI to see its triples) already sits on the right. With the options also moving to the right, how should they share it?
**Options offered:** Options rail + element panel (Recommended) · One panel, two tabs · Element panel on the left
**A:** I would like to see one-one mock screen and choose from them
**Effect:** Follow-up question Q9 shows a mock screen per option.

### 2026-12-03 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] Should the chosen settings (detail level, teacher level, show technical, legend open/closed, any panel widths) survive a page reload or app restart?
**Options offered:** Yes, in the browser (Recommended) · No
**A:** Yes, in the browser (Recommended)
**Effect:** Settings persist in the browser's localStorage; nothing is written on the server.

### 2026-12-03 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] Here is one mock screen per layout for the options and the element panel (both on the right, full window width). Which one do you want?
**Options offered:** A · Options rail + panel (options at the far right, element panel between chat and options) · B · One panel, two tabs (Options / Element on the right) · C · Element panel left (options right, element panel left of the chat) — each with an ASCII mock screen
**A:** Element panel on the right. The new panel on the left. Chat pannel in the middle. The middle pannel should grow-shrink as needed.
**Effect:** Three columns: new options panel on the left, chat in the middle (elastic), element panel on the right. Confirmed in Q10 because the original idea said "move the options to the right side".

### 2026-12-03 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] Your layout puts the options panel on the LEFT (options | chat | element panel), while the original idea said 'move the options to the right side'. Just to be sure: options on the left?
**Options offered:** Options left · Options right of element
**A:** Options left
**Effect:** Options panel on the left; supersedes "right side" in the original idea (the original wording stays as written).

### 2026-12-03 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the two side panels behave as the window changes size?
**Options offered:** (multi-select) Collapsible (Recommended) · Drag to resize · Auto-fold when narrow · Element panel hidden until used
**A:** Collapsible (Recommended), Drag to resize, Auto-fold when narrow, Element panel hidden until used
**Effect:** Side panels fold to a strip, resize by dragging (width remembered), fold automatically below a window width, and the element panel appears only once an IRI is clicked and closes with ×.

### 2026-12-03 · spec · Q12
**Asked by:** Claude
**Q:** [spec · clarifying question] At detail levels 1 and 2 the 'unconfirmed' and 'depends on the inconsistency' badges would be hidden. These warn that evidence is weak. How should they show?
**Options offered:** Small marker on chip (Recommended) · Only when opened · Answer-level note
**A:** Small marker on chip (Recommended)
**Effect:** A warning mark on the chip at every level, with a tooltip; the legend explains it.

### 2026-12-03 · spec · Q13
**Asked by:** Claude
**Q:** [spec · clarifying question] At level 3 ('full statement'), should the reasoning chain of an inferred citation be shown open, or stay one more click away?
**Options offered:** Chain one click away (Recommended) · Chain open
**A:** Chain one click away (Recommended)
**Effect:** Level 3 shows the full triple and badges; the chain opens with a toggle.

### 2026-12-03 · spec · Q14
**Asked by:** Claude
**Q:** [spec · clarifying question] Should the Markdown export follow the on-screen detail level?
**Options offered:** Always full (Recommended) · Follow detail level
**A:** Always full (Recommended)
**Effect:** Export unchanged in content (full citations and chains), plus the steps of each turn.

### 2026-12-03 · spec · Q15
**Asked by:** Claude
**Q:** [spec · clarifying question] Where should the loaded file's summary go (file name, triple counts, ignored imports, the inconsistency notice with its chain)?
**Options offered:** Top of the options panel (Recommended) · Keep above the chat · All in the options panel
**A:** Top of the options panel (Recommended)
**Effect:** File name, counts and ignored imports at the top of the options panel; the inconsistency notice stays a banner above the chat.

### 2026-12-03 · spec · Q16
**Asked by:** Claude
**Q:** [spec · clarifying question] Where should the legend live, and how is it shown?
**Options offered:** Foldable section in options (Recommended) · Popover from a ? button · Always-visible strip
**A:** Foldable section in options (Recommended)
**Effect:** Legend is a foldable section at the bottom of the options panel, open on first visit, state remembered.

### 2026-12-03 · spec · Q17
**Asked by:** Claude
**Q:** [spec · approval] Spec 0009 (app domain-ai-expert) is drafted. Goals: answers rendered as Markdown; a global citation detail level (1 coloured ▸ marker, default · 2 one-line triple · 3 full triple + badges, chain one click away), with click-to-open-full on any chip; ⚠ mark for unconfirmed / inconsistency-dependent evidence; a foldable legend; a grey steps chip that is open while working and folds when done; three columns (options left · elastic chat · element panel right, hidden until an IRI is clicked); panels foldable, drag-resizable, auto-folding when narrow; settings kept in localStorage. Export stays full and adds the steps (could). Non-goals: no change to the prompt, tools, reasoner or verdicts; no labels replacing IRIs. 22 acceptance criteria; no open questions at spec level (renderer choice and panel widths are left to /plan). Approve it?
**Options offered:** Approve · Change something
**A:** Approve
**Effect:** Spec 0009 set to approved; idea set to specified.

### 2026-12-03 · plan · Q18
**Asked by:** Claude
**Q:** [plan · plan approval] Plan 0009 is drafted, along with proposed app ADR-0005. Markdown: the answer is parsed with mdast-util-from-markdown plus the GFM table extension and turned straight into Preact elements, never into HTML. Raw HTML shows as text, only http/https/mailto links are kept, and images show as their alt text. Citations become slots inside that tree, so they keep working in list items and table cells. Detail levels use a context with a generation counter, so changing the level folds every chip. The steps chip is a grey <details> that folds itself when the turn ends. Layout: a full-height 3-column grid with fold strips and drag or arrow-key handles. Settings live in one localStorage key, checked field by field. The export gains a Steps list. Sizes: options panel 280 px (200–480), element panel 420 px (280–720), chat at least 480 px, both panels fold below a 1000 px window. The API and stream events stay as they are. There are 16 tasks, and every acceptance criterion is matched to a test. Approve the plan and ADR-0005?
**Options offered:** Approve · Change something
**A:** Approve
**Effect:** Plan 0009 set to approved; domain-ai-expert/ADR-0005 accepted; idea set to planned; indexes updated.
