# 0025 · Use the diagram editor and edge layouter from npm, drop the orthogonal layouter

- **Status:** specified
- **Scope:** ontology-diagram-editor
- **Captured:** 2026-12-22
- **Spec:** [spec 0025](../../apps/ontology-diagram-editor/docs/specs/0025-npm-diagram-components/spec.md)

## Original idea

> Change OntologyTools to use the DiagramEditor and DiagramLayouter components via npmjs.com
> from https://github.com/belaboros/DiagramLayout/
>
> Discard the orthogonal layouter from OntologyTools.

## Q&A log

### 2026-12-22 · spec · Q1
**Asked by:** Claude
**Q:** [spec · approval] Approve the spec for switching the ontology editor to the npm packages?
**Options offered:** Approve with package 0.2.0 as it is (Recommended): I plan and build it now. You lose clicking grid dots, IRI tooltips, and bend points when a shape outside a frame moves · Add the missing features first: I add those three to DiagramLayout first. You release a new npm version, then I switch OntologyTools with nothing lost · Change the spec: tell me what should be different; the spec stays a draft
**A:** "Approve with package 0.2.0 as it is"
**Effect:** Spec 0025 approved with its accepted differences. The option said that Claude plans and builds it now, so the plan gets no separate approval question.

### 2026-12-22 · implement · Q2
**Asked by:** Claude
**Q:** [implement · scope] Accept losing four Alt-key gestures as well?
**Options offered:** Accept for now (Recommended) · Add them to DiagramLayout first: the switch stays unmerged until a new release
**A:** "Accept for now"
**Effect:** Spec 0025 lists the four gestures (draw.io scenarios S6, S7, S37 and S44) under "Accepted differences". The pull request may be merged.
