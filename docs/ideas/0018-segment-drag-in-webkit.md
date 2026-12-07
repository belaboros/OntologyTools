# 0018 · Bug: dragging a line segment does nothing in WebKit (Safari's engine)

- **Status:** captured
- **Scope:** TBD (mentions: ontology-diagram-editor)
- **Captured:** 2026-12-07
- **Spec:** _none yet_

## Original idea

> I want to postpone fixing this bug.
> Can you create an idea of a bug?

Context (not part of the idea; written by Claude from the e2e run on 2026-12-07 that led to it):

- **Symptom:** in Playwright's WebKit, dragging the middle segment of a selected orthogonal line leaves its route unchanged. The same tests pass in Chromium.
- **Failing tests**, both in [edit.spec.ts](../../apps/ontology-diagram-editor/test/e2e/edit.spec.ts):
  - "drag segment": the route's points after the drag equal those before it (`expect(points).not.toEqual(before)`).
  - "undo/redo with buttons and shortcuts": a click times out after 30 s. Probably the same bug: without the segment drag there is one step fewer to undo, so the fourth click waits on a disabled Undo button. Not confirmed.
- **Reproduce** (from `apps/ontology-diagram-editor`): `npx playwright test --project=webkit test/e2e/edit.spec.ts`. Both tests failed in 5 of 5 repeats on `487264c`.
- **Since when:** unknown. Both also fail on `2fb68b6`, so the trackpad fix ([PR #14](https://github.com/belaboros/OntologyTools/pull/14)) did not cause them.
- **Not known yet:** the cause, and whether real Safari is affected or only Playwright's WebKit. To check by hand: drag a line segment in Safari, with a design guide that uses orthogonal lines.
- **Why it went unnoticed:** possibly because `npm run e2e` runs only Chromium by default, and the two checks on PR #14 (secret scan, pre-commit hooks) include no e2e job.
- **Related:** [spec 0001](../../apps/ontology-diagram-editor/docs/specs/0001-ontology-drawing-app/spec.md) (the tests cover its AC-11 – AC-14).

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

### 2026-12-07 · idea · Q1
**Asked by:** Claude
**Q:** [Claude] Should I find the cause of the WebKit segment-drag failure?
**Options offered:** free text
**A:** "I want to postpone fixing this bug. Can you create an idea of a bug?"
**Effect:** This idea was captured; the cause was not investigated.
