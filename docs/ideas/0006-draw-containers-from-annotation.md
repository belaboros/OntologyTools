# 0006 · Draw annotated part-whole links as containers

- **Status:** captured
- **Scope:** TBD (mentions: ontology-diagram-editor, data/ontology-acme-analytical-platform)
- **Captured:** 2026-11-30
- **Spec:** _none yet_

## Original idea

2026-11-30, the question that led to it:

> What are the options to introduce a named "productionization" process and show it visually on the diagram of option 2?

2026-11-30, the choice:

> I. like Option 2 with variant B.
>
> What is needed to be able to visualize it in the ontology?

2026-11-30, the idea:

> IDEA: Variant B
> * explicit display annotation: hasStep :drawsAs "container"
> * the user can annotate some of the content in the ontology to be displayed as a rectangle to hold its components

Context:
- "Option 2" is the promotion-step model of idea [0005](0005-environment-promotion-steps.md). "Variant B" has the same ontology as Variant A: a `:Productionization` individual of a new `:Process` class, `:hasStep` (a sub-property of the existing `:hasPart`) to the three steps, and `:nextStep` between them. B draws the `:hasStep` links as a frame named after the process around the steps, instead of as arrows.
- In chat Claude wrote the annotation as `:drawAs "container"`; the idea above says `:drawsAs`. The spec settles the name.
- Today the editor has no frames or groups: the graph is flat ([graph.ts](../../apps/ontology-diagram-editor/src/model/graph.ts)) and ELK lays it out flat. The precedent for an annotation the editor reads is `level`, matched by local name in any namespace ([levels.ts](../../apps/ontology-diagram-editor/src/reader/levels.ts)).
- An annotation is better than the convention "every sub-property of `:hasPart` is a frame", because `:AcmeAnalyticalPlatform :hasPart :LAB , :DEV , :ACC , :PRD` would then also become a frame.
- Components Claude listed as affected: diagram-model, ontology-reader, `visibleGraph`, layout model and document-codec (format version bump and app ADR, ADR-0003/0004), layout-editing, auto-layout (ELK compound nodes), diagram-view, drawio-export (draw.io containers).
- Open point raised: what belongs inside the frame. Only the `hasStep` targets are members; in the picture the approvals sit inside too.

Diagrams of variants A–D: [docs/research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md](../research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md).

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

### 2026-11-30 · idea · Q1
**Asked by:** user
**Q:** What are the options to introduce a named "productionization" process and show it visually on the diagram of option 2?
**Options offered:** free text
**A:** Claude published a page with four variants: (A) a `:Productionization` process individual with `:hasStep ⊑ :hasPart` and `:nextStep` (recommended; `:nextStep` can be inferred with a property chain `toEnvironment ∘ inverse(fromEnvironment)`); (B) the same model drawn as a frame (needs an editor feature); (C) the P-Plan vocabulary (`p-plan:Plan`, `isStepOfPlan`, `isPrecededBy`); (D) a `:ProductionizationStep` class only.
**Effect:** none yet.

### 2026-11-30 · idea · Q2
**Asked by:** Claude
**Q:** [Claude] Should I add Option 2 with Variant A (optionally with the P-Plan link) to `acme-analytical-platform-v3.owl.ttl`, or would you rather go a different way?
**Options offered:** free text
**A:** I. like Option 2 with variant B.
**Effect:** Variant B chosen.

### 2026-11-30 · idea · Q3
**Asked by:** user
**Q:** What is needed to be able to visualize it in the ontology?
**Options offered:** free text
**A:** Claude answered: (1) the Variant A Turtle in the ontology; (2) a display hint naming the property to draw as a frame, either the convention "sub-properties of `:hasPart`" or an explicit annotation (recommended); (3) a new editor feature touching the components listed above. Suggested order: add the Turtle now, then `/idea` and `/spec` for the frames.
**Effect:** none yet.

### 2026-11-30 · idea · Q4
**Asked by:** Claude
**Q:** [Claude] Should I do step 1 now and add the Turtle to `acme-analytical-platform-v3.owl.ttl`, with the `:drawAs "container"` hint on `:hasStep`?
**Options offered:** free text
**A:** Let's create both ideas. (followed by the three IDEA blocks, captured as 0005, this idea and 0007)
**Effect:** The ontology was not changed; captured as ideas 0005, 0006 and 0007.
