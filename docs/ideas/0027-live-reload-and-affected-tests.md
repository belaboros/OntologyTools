# 0027 · See changes at once: live reload and a run of only the affected tests

- **Status:** done
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-12-22
- **Spec:** [spec 0027](../../apps/ontology-diagram-editor/docs/specs/0027-live-reload-and-affected-tests/spec.md)

## Original idea

> What I want:
>
> * fast iterations
> * see the impact of my changes as quickly as possible
> * But it would be good to keep the automation and reliability provided by GitHub actions
>
>
> Propose me options how to achieve it.

## Q&A log

### 2026-12-22 · idea · Q1
**Asked by:** Claude
**Q:** [idea · approach] Which one do you want? (All three options start by adding live reload to the diagram editor.)
**Options offered:** A. Claude works on the user's Mac and runs only the affected tests; GitHub checks pull requests on Linux, and the Mac screenshot tests run nightly (recommended) · B. Claude works in the cloud, GitHub checks on Linux · C. Claude works on the user's Mac, which also runs the GitHub tests
**A:** "Let's set-up option A."
**Effect:** Spec 0027 describes the local part of option A and counts as approved by this answer. The GitHub part belongs to spec 0026.
