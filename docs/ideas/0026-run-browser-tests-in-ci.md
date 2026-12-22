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
