# Promotion diagrams: drawing style

- **Date:** 2026-11-30
- **Informs:** ideas [0005](../../../ideas/0005-environment-promotion-steps.md), [0006](../../../ideas/0006-draw-containers-from-annotation.md), [0007](../../../ideas/0007-diagram-design-guides.md)
- **Status:** evidence, not a decision

Two pages were drawn as hand-made SVG while discussing how to model promotion between environments:

1. *Environment Promotion Options*: one diagram each for Option 1 (`promotesTo` chain), Option 2 (promotion steps), Option 3 (promotion events) and Option 4 (`deployedIn`).
2. *Productionization Process Options*: Option 2 with Variant A (process individual and `hasStep` arrows), B (the same model drawn as a frame), C (P-Plan) and D (a class).

The user liked the arrangement and the shape style (idea 0007). These are the rules the pages followed. Screenshots: [Option 2](option-2-promotion-steps.png), [Variant B](variant-b-process-frame.png).

## Shapes

| Element | Shape | Text |
|---------|-------|------|
| Class | Rectangle, corner radius 2 | Name in monospace semibold 13 px, centered; second line in sans 11 px, muted: what it is (`defined class`, `⊑ :PromotionStep`) |
| Individual | Pill (corner radius = half the height) | Name (`:LAB_to_DEV`) on the first line, its type on the second (`a :PromotionStep`, `environment`) |
| Literal | Rectangle, radius 4, filled, no border | The literal in Turtle form (`"2026-11-12"^^xsd:date`) |
| Frame (container) | Large rectangle, radius 6, light tint fill, 1.6 px accent border, drawn behind its members | Name and type at the bottom-left, inside the frame |

Default box size 150 × 50 (wider for long names: 160–210). Border 1.5 px.

## Color carries meaning, not decoration

- **Grey** (border `#8a94a3`, fill `#eef0f3`): elements that already exist, or come from another option.
- **Teal** (border `#0e7490`, fill `#ddf1f6`): what this option adds.
- **Violet, dashed** (`#7c3aed`, dash 5 4): inferred by a reasoner.
- The dark theme has its own values (for example teal `#3cc0db` on `#0f2b34`), so both themes stay readable.

## Edges

- Straight lines clipped to the box borders, with a solid triangular arrowhead in the edge's color; quadratic curves only for inferred long jumps (the `precedes` arcs).
- Label: the property name in monospace 11.5 px, colored like the edge, with a halo in the background color so it stays readable where it crosses lines.
- Label position: the middle of the edge by default, offset 8 px above; for diagonal edges set beside the line (`anchor: start` or `end`), or near the target end when several edges leave one node.
- Long property names get a short label and a footnote: `from = :fromEnvironment · to = :toEnvironment`.

## Arrangement

- Layered rows, one row per role, read top to bottom: environments (y 55), steps (y 195), approvals (y 330). Each step sits halfway between the two environments it connects, so `from` and `to` form a symmetric V.
- A sequence runs left to right; ordering edges (`nextStep`, `isPrecededBy`) are short horizontal arrows between neighbours, with the label above the row.
- A node that relates to the whole row (the process) sits at the side or below, so its edges fan out without crossing the row's own edges.
- When the diagram gets crowded, elements that the variant does not change are hidden and a footnote says so.
- Footnotes in muted 11.5 px, bottom-right, for axioms that have no shape (`:hasStep ⊑ :hasPart`).
