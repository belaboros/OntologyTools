# Spec 0007 · Design guides for diagrams: shapes and lines

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0007-diagram-design-guides](../../../../../docs/ideas/0007-diagram-design-guides.md)
- **Last updated:** 2026-12-02
- **Builds on:** [spec 0001](../0001-ontology-drawing-app/spec.md), [spec 0003](../0003-copy-paste-diagram-into-drawio/spec.md) (draw.io export) and [spec 0006](../0006-draw-containers-from-annotation/spec.md) (frames). Where this spec changes one of their requirements, it says so.

> **Replaced in part (2026-12-08):** [spec 0023](../0023-movable-edge-connection-points/spec.md) replaces the part of FR-6 about where a straight edge ends, for ends that the user placed. All other ends still follow FR-6.

> **Replaced in part (2026-12-22):** [spec 0025](../0025-npm-diagram-components/spec.md) removes the choice of line shape in FR-6. Arrows are always straight, and a guide with the key `lineShape` is refused. On the canvas, some guide values no longer have an effect, such as the arrow size and the halo of FR-5; spec 0025 lists them.

## Problem
The diagrams the editor draws look messy: small one-line boxes, colours that carry no meaning, and orthogonal lines with several bends where one straight line would do. The user liked the look of *Variant B* on the research page [Productionization Process Options](../../../../../docs/research/02_ProductionizationProcessAlternatives/Productionization%20Process%20Options.html) (its rules are in the [style note](../../../../../docs/research/notes/ontology-diagram-style/2026-11-30-promotion-diagrams.md)): pill-shaped individuals with their name and type on two lines, square classes, light fills, straight arrows in the colour of the shape they start from.

The look is hard-coded today, in several places: the canvas CSS (`ui/diagram/style.ts`), the arrowheads (`ui/diagram/shapes.tsx`), the box sizes (`autolayout/elk.ts`), the frame margins (`layout/frames.ts`), and a separate copy of the same values for the draw.io export (`drawio/styles.ts`), which has already drifted from the canvas. Changing the look means editing code in five files.

The idea says there will be several design guides to choose from. This spec does the first step: it moves every visual value into one design guide file and ships one guide, Variant B.

## Goals
- The diagram looks like Variant B: shapes, text, colours and lines.
- Every visual property of shapes and lines comes from one design guide file in YAML. The canvas and the draw.io export both read it.
- The guide file format can hold several guides later, so a picker can be added without changing the format.

## Non-goals
- Picking a guide in the UI or on the command line, or shipping more than one guide (later spec).
- Layout rules: layered rows, a step halfway between the two environments it connects, label placement beside diagonal lines, footnotes (follow-up spec). This spec only moves today's layout spacing values into the guide.
- A dark theme for the canvas (the guide holds one, light colour set).
- Colour that means "new" or "highlighted", as on the research page.
- Curved lines (the `precedes` arcs of the research page).
- Drawing literals as shapes (the editor does not draw literals today).
- Moving positions in saved layouts.

## Users and scenarios
1. As an ontology author, I open my ontology and see a diagram that reads like Variant B. Each individual shows its name and its type, and each class shows its name and its superclass. A line has the colour of the shape it starts from.
2. As an ontology author, I copy the diagram into draw.io (spec 0003), and it looks the same there: the same shapes, colours, lines and arrows.
3. As the developer of the editor, I change a colour, a font size, a margin or the line shape in the guide file. After a restart, both the canvas and the draw.io export use the new value, and no code has changed.
4. As the developer, I make a mistake in the guide file. The editor tells me which file and which key is wrong, instead of drawing something broken.

## Functional requirements
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-1  | The app ships a design guide file in YAML, `variant-b`, and uses it as the default guide. The canvas, the auto-layout and the draw.io export take every value listed in FR-2 … FR-7 from the guide; none of these values is hard-coded anywhere else. | must |
| FR-2  | **Shape properties.** Classes, individuals (owl:Thing instances), external terms and frames each have their own values: the outline (rectangle with a corner radius, or pill), fill colour, line colour, line width, optional dash pattern, minimum width, height and inner margins. Text has its own values for each line: font family, size, weight and colour. Frames also have the padding around their members and the position of their label. | must |
| FR-3  | **Colours by kind.** There is exactly one fill colour and one line colour each for individuals and classes, plus one pair for external terms. A frame takes the colours of its owner's kind: the guide has one frame fill, line colour and pair of label text colours for each of class, individual and external owners (idea Q18), so a class frame is grey like a class and an individual frame teal like an individual in `variant-b`. The frame outline, padding, label and fonts are shared. An edge's line, arrowhead and label are drawn in the line colour of its **source** shape (for a frame, its kind's frame line colour). | must |
| FR-4  | **Two text lines.** An individual shows its name on line 1 and `a <type>` on line 2. Several types are joined with `, `, and an individual with no named type shows `individual`. A class shows its name on line 1 and `⊑ <superclass>` on line 2 (joined with `, ` if it has several), or `class` if it has none. An external term keeps one line. Frames keep their two lines from spec 0006. A box is as wide as the longer line plus its margins, but never narrower than the minimum width. Each type or superclass is shown as its label, the same way the editor shows names today. | must |
| FR-5  | **Line properties.** Every edge has a line width, a label font (family, size, colour taken from FR-3) and a halo around the label. Each edge kind (subclass, property, some, only, type, assertion, value) sets its own arrowhead shape (`triangle`, `hollow-triangle`, `open`, `none`), arrowhead size and optional dash pattern. Variant B: a filled triangle by default, a hollow triangle for subclass, a dashed line for rdf:type. | must |
| FR-6  | **Line shape.** One setting, `lineShape`, chooses `straight` or `orthogonal` for all edges; `variant-b` uses `straight`. A straight edge without bend points is a single segment between the two box borders, on the line that joins the two box centres. A straight edge with bend points the user placed goes through them in straight segments. With `orthogonal`, every segment is horizontal or vertical, as today. Spec 0001's orthogonal-only rule now applies only when `lineShape` is `orthogonal`. _Changed by [spec 0016](../0016-draw-union-domains-and-ranges/spec.md) FR-7: opening or reloading a layout keeps a saved route as it is while both its boxes are unchanged and the route is still valid._ | must |
| FR-7  | **Spacing.** The spacing values that auto-layout and the edge router use now come from the guide: the space between nodes, between layers, between an edge and a node, and between edges, plus the lane step and the snap grid. | should |
| FR-8  | **Validation.** At startup the guide is checked against its schema. A missing file, a YAML syntax error, an unknown or missing key, or a bad value (for example a colour that is not a colour, or a negative width) stops the start with a message that names the file, the key and the reason. | must |
| FR-9  | **draw.io export.** The export uses the guide values for each kind: fill and line colours, line width, corner radius or pill, fonts, both text lines, arrowhead shape and size, dash pattern and line shape (`straight` gives draw.io straight edges; `orthogonal` gives draw.io orthogonal edges). This changes spec 0003's styling, not its structure. | must |
| FR-10 | **Existing layouts.** When a saved layout is opened, its positions and the bend points the user placed are kept. Box sizes are recalculated from the guide, as they are today when a label changes. Boxes may overlap until the user runs auto-layout. The layout file format does not change. | must |
| FR-11 | The selection highlight (colour and width) comes from the guide. | could |

## Apps and shared data affected
This app only: `ontology-diagram-editor`. No dataset is read or written, and no contract, library or base environment variable changes. The guide files ship inside the app. The YAML parser will be a new dependency of the app; `/plan` records it in an app ADR.

## Non-functional requirements
- **Speed:** the guide is read once, at startup. Drawing a diagram is no slower than today.
- **One source:** a test fails if a hex colour or a font size is hard-coded again in the canvas, layout or draw.io code.
- **Readability:** the guide has comments and is grouped into `shapes`, `lines`, `spacing` and `canvas` (grid, selection, rubberband and alignment-guide colours; added by plan 0007, idea Q15), so the user can edit it by hand.

## Acceptance criteria
- [x] AC-1 (FR-1, FR-8): The app contains `variant-b.yaml`, and it passes the schema check. A unit test loads it, and the values it returns are the ones in the file.
- [x] AC-2 (FR-1, NFR one source): A check (a test or a lint rule) finds no hex colour, `font-size` or stroke width written directly in `src/ui/diagram`, `src/autolayout`, `src/layout` or `src/drawio`, except in the guide loader's schema.
- [x] AC-3 (FR-2, FR-3): When the test ontology is drawn with `variant-b`, every class box has the guide's class corner radius, fill and line colour, and every individual box is a pill (corner radius = half its height) with the individual fill and line colour. A frame's fill, line colour and line width match the guide's frame values for its owner's kind (class or individual).
- [x] AC-4 (FR-3): An rdf:type edge from an individual to a class is drawn with the individual line colour on the line, the arrowhead and the label. A subclass edge between two classes is drawn in the class line colour.
- [x] AC-5 (FR-4): Individual `:LAB_to_DEV` shows two text lines, its label `promotion LAB → DEV` and `a PromotionStep` (the label of its type; idea Q16). A class with a superclass shows `⊑ <superclass>`, a class without one shows `class`, and an external term shows one line. Each line uses its own font size and colour from the guide. A name longer than the minimum width makes its box wider, and the text does not spill over the border.
- [x] AC-6 (FR-5): The subclass arrowhead is a hollow triangle, the rdf:type edge uses the guide's dash pattern, and other edges end in a filled triangle. If a test guide changes the arrowhead size or the line width, the drawn marker and stroke change with it.
- [x] AC-7 (FR-6): With `straight`, an edge without bend points is a single segment. Both its ends lie on the box borders, on the line between the two centres (within 1 px). With `orthogonal`, every segment of every edge is horizontal or vertical.
- [x] AC-8 (FR-7): If a test guide changes the node spacing and the layer spacing, those values reach the auto-layout options, and the router uses the lane step from the guide.
- [x] AC-9 (FR-8): Start the app with a guide that has a missing key, then with one that has a bad colour. Each time the start stops with a non-zero exit code and a message that names the file, the key and the reason.
- [x] AC-10 (FR-9): The draw.io XML exported from the test ontology has class, individual and frame cells whose fill colour, stroke colour, stroke width and rounding match the guide. Its edges have the guide's end arrow, size and dash, and with `straight` they are not orthogonal.
- [x] AC-11 (FR-10): Open a layout saved before this change. Every node keeps its x and y, and every user-placed bend point is still there. Width and height follow the guide, and the layout file's version is unchanged.
- [x] AC-12 (FR-1 … FR-6): An end-to-end screenshot of the ACME ontology v4 promotion steps, drawn with `variant-b`, becomes the new baseline. The user compares it with Variant B on the research page and approves it before the baseline is committed.

## Edge cases and failure modes
- **Very long name or type list:** the box grows to the longer line. Lines are not wrapped or cut.
- **Self-loop or boxes that overlap:** with `straight` there is no straight segment between the borders, so the loop route from today is used.
- **Several edges between the same two shapes:** with `straight` they would lie on top of each other. They are spread apart as parallel lines by the lane step.
- **Edge from an external term:** it takes the external term's line colour (FR-3 with the external pair).
- **Edge drawn as a frame (spec 0006):** no edge is drawn, so it has no colour. The frame uses the frame colours of its owner's kind.
- **Guide sets a font that the browser does not have:** the browser uses its fallback font. Box widths are measured with the font that is actually drawn, so the text still fits.
- **draw.io cannot draw a value** (for example a dash pattern): the export uses draw.io's closest equivalent. The test documents the mapping.

## Open questions
- None. Moved to a follow-up spec: layout rules for shapes and lines, picking a guide, a dark theme.
