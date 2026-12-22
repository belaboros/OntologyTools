# 0026 · Run the browser tests automatically on every pull request

- **Status:** in-progress
- **Scope:** system
- **Captured:** 2026-12-22
- **Spec:** [spec 0026](../specs/0026-run-browser-tests-in-ci/spec.md)

## Original idea

> I want you to be able to run the tests automatically.
> What are the options to achieve it?

## Q&A log

### 2026-12-22 · idea · Q1
**Asked by:** Claude
**Q:** [idea · approach] Shall I set up option 1 and make a pull request wait for these tests before it merges?
**Options offered:** 1. GitHub's Mac machines (recommended): every pull request runs Chromium, Safari's engine and the three macOS screenshot tests; free for public repositories; the screenshots may need refreshing once · 2. GitHub's Linux machines: also run Safari's engine, but skip the three screenshot tests · 3. The user's own Mac through Remote Control: free and matches the current screenshots, but not fully automatic
**A:** "Set up option 1"
**Effect:** Spec 0026 describes option 1 and counts as approved by this answer. Claude added the browser tests of `domain-ai-expert`, which use recorded replies and cost nothing.

### 2026-12-22 · implement · Q2
**Asked by:** Claude
**Q:** [implement · deviation] Which one do you want? (Asked after the user wrote that the way of working is not productive: "I miss fast feedback", "after each small modifications I need to wait long", "GitHub has capacity issues and cannot allocate mac machines to run my E2E tests".)
**Options offered:** A. Claude works on the user's Mac, and GitHub checks on Linux (recommended): unit tests and both browser engines on Linux for each pull request, which merges by itself when they pass; the three Mac screenshot tests run nightly and never block · B. Claude works in the cloud, with the same GitHub checks · C. Claude works on the user's Mac, which also runs the GitHub tests
**A:** "Let's set-up option A."
**Effect:** Spec 0026, its plan and ADR-1026 changed from macOS to Linux plus a nightly Mac run. Live reload in the diagram editor is separate work.
