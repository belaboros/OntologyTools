# Spec 0003 · Copy-paste the diagram into draw.io

- **Status:** approved
- **Scope:** app `ontology-diagram-editor`
- **Idea:** [0003-copy-paste-diagram-into-drawio](../../../../../docs/ideas/0003-copy-paste-diagram-into-drawio.md)
- **Last updated:** 2026-11-30
- **Builds on:** [spec 0001](../0001-ontology-drawing-app/spec.md) and [spec 0002](../0002-diagram-editor-visibility-levels-and-layout/spec.md) (both implemented). Where this spec changes one of their requirements, it says so.
- **Extended by:** [spec 0021](../0021-crossing-grid-dual-view/spec.md) FR-17: crossing grids are copied as containers with their bars and dots.

## Problem
An ontology author arranges a picture of the ontology in the diagram editor, per audience (spec 0002), but often has to put that picture into a draw.io diagram: to annotate it, combine it with other drawings, or hand it to people who work in draw.io. Today the only way out is an SVG export (spec 0001 FR-24), which draw.io treats as one picture: nothing in it can be moved or edited, and the link to the ontology is lost. Redrawing by hand is slow and drifts from the ontology.

## Goals
- Copy the current picture (or part of it) in the editor and paste it into the draw.io desktop app as native, editable draw.io shapes and connectors.
- Keep the layout exactly: positions, sizes, edge routes and label positions.
- Keep the look close: shape kinds, colours, dash styles and arrow heads.
- Keep the link to the ontology: every pasted shape and connector carries its IRI, kind and level as draw.io data.

## Non-goals
- Pasting into the draw.io web app, the VS Code extension, Confluence or other hosts. They may work, but they are not targets and are not tested (Q5).
- Pasting the other way (from draw.io into the editor), or keeping a pasted draw.io diagram in sync with the ontology.
- Saving a `.drawio` file, or a "copy as image" action (Q3, Q4). The SVG export of spec 0001 stays as it is.
- Pixel-identical output: fonts and text metrics may differ slightly in draw.io (Q9).
- Controlling where draw.io places the pasted group (Q10).
- Cut, Paste, Duplicate and Delete in the editor: they still do nothing (spec 0002 X-6).

## Users and scenarios
1. As an ontology author, I want to copy the whole picture of the level I am looking at and paste it into the draw.io desktop app, so that I can annotate it and combine it with other drawings without redrawing it.
2. As an ontology author, I want to select a few shapes and copy just them, with the edges between them, so that I can bring one area of the ontology into an existing draw.io diagram.
3. As a draw.io user receiving the pasted diagram, I want to see which ontology element each shape stands for (Edit Data), so that I can trace it back to the ontology.

## Functional requirements

### What is copied
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | Copy takes the **visible** elements of the current level (spec 0002 FR-3, FR-4; through `visibleGraph`), with their current layout in the session, including unsaved changes. | must |
| FR-2 | When one or more shapes are selected, Copy takes exactly the selected shapes and the visible edges whose both ends are selected. Edges with only one selected end are left out. | must |
| FR-3 | When nothing is selected, Copy takes every visible shape and every visible edge of the current level. | must |
| FR-4 | When an edge is selected (an edge is always selected alone, spec 0002 X-1), Copy puts nothing on the clipboard and shows a short message that an edge cannot be copied on its own; the clipboard keeps its previous content (Q7). | must |
| FR-5 | When the current level shows no elements, Copy puts nothing on the clipboard and shows a short message saying there is nothing to copy. | must |

### How it is triggered
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-6 | The toolbar has a **Copy for draw.io** button. | must |
| FR-7 | Ctrl/Cmd+C, while the diagram has focus, does the same as the button. This changes spec 0002 exception X-6 for Copy only. Ctrl/Cmd+C while the source pane or details panel has focus keeps the browser's normal text copy. | must |
| FR-8 | Copying changes nothing in the editor: not the layout, the selection, the unsaved state or the undo history of any level. | must |

### What lands on the clipboard
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-9  | The clipboard receives the copied elements in a form that the draw.io desktop app (reference version below) pastes, with Cmd+V into an open diagram, as native shapes and connectors, the same as when pasting content copied inside draw.io. No image is pasted. | must |
| FR-10 | Each copied shape becomes one draw.io vertex with the same width and height and the same position relative to the other copied shapes as in the editor. Its text is the label the editor shows. | must |
| FR-11 | Each copied edge becomes one draw.io connector whose source and target are the vertices of its two end shapes (so it stays attached when they are moved in draw.io). It keeps the editor's orthogonal route: its bend points sit at the same relative positions as in the editor. Its label is a label of that connector, at the same relative position as in the editor. | must |
| FR-12 | Shapes and connectors look like the editor as closely as draw.io allows: the same shape outline per node kind (class, individual, external), fill and stroke colours, dashed or solid lines, arrow heads per edge kind, and label colour. Font family and text metrics may differ (Q9). | must |
| FR-13 | Each vertex and connector carries draw.io data properties (shown by draw.io's Edit Data, not drawn on the canvas): `iri` (the element's IRI; for an edge, the IRI of the property, or of `rdfs:subClassOf` / `rdf:type` for subclass and `a` edges), `kind` (the node or edge kind as the editor names it) and `level` (the effective level, spec 0002 FR-1). An edge also carries `source-iri` and `target-iri`. _[Spec 0004](../0004-draw-hasvalue-restrictions/spec.md) FR-9 adds the edge kind `value`._ | must |
| FR-14 | The relative layout is kept; where the pasted group lands on the draw.io page is up to draw.io (Q10). | must |

### Feedback
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-15 | After a successful copy, a short message shows how many shapes and edges were copied, e.g. "Copied 12 shapes and 15 edges for draw.io". It disappears by itself. | must |
| FR-16 | If the browser refuses clipboard access, an error message says that copying failed and why (as far as the browser tells); nothing else changes. | must |

### Reference draw.io version
The target is the **draw.io desktop app for macOS**, the release current on 2026-11-30, with default settings. `/plan` records the exact version, the clipboard format it accepts, and the mapping of the editor's styles to draw.io styles in `drawio-paste-reference.md` next to this spec. A later draw.io release does not change this app's behaviour unless this spec is updated.

## Apps and shared data affected
- **App:** `ontology-diagram-editor` only (Q1).
- **Datasets:** none. Nothing new is read or written on disk; the result goes to the system clipboard only.
- **Libraries:** none.
- **Base env variables:** none.
- **Server:** unchanged. The conversion and the clipboard write happen in the browser.
- **Within the app:** a new conversion from the visible graph and its layout to draw.io content, and a toolbar button and shortcut in the UI. Spec 0002 exception X-6 changes for Copy (FR-7). `/plan` decides whether this needs an app ADR (e.g. if a new dependency is added).

## Non-functional requirements
- **Speed:** copying the 200-element fixture at level 4 completes within 1 s.
- **Privacy and security:** no network calls (spec 0001 NFR still holds: nothing leaves localhost). The clipboard holds only what the editor shows plus the data properties of FR-13.
- **Platform:** macOS, current Chrome and Safari (as spec 0001); the paste target is the draw.io desktop app on macOS.
- **Determinism:** copying the same selection of the same layout twice gives identical clipboard content.

## Acceptance criteria
Fixture names below are examples; the plan names the real fixtures and tests.
- [ ] AC-1 (FR-1, FR-3): Given `acme-v2.owl.ttl` at level 1 with nothing selected, when Copy for draw.io is pressed, then the clipboard content holds one vertex per shape drawn at level 1 and one connector per edge drawn at level 1, and nothing for elements hidden at level 1 (e.g. `:Status` and its members).
- [ ] AC-2 (FR-1): Given a shape was moved and not saved, when Copy is pressed, then the copied vertex is at the moved position (relative to the others), not the saved one.
- [ ] AC-3 (FR-2): Given shapes A and B selected, with edges A–B and A–C (C unselected), when Copy is pressed, then the clipboard holds exactly the vertices A and B and the connector A–B.
- [ ] AC-4 (FR-4): Given an edge is selected and the clipboard holds the text "before", when Copy is pressed, then the clipboard still holds "before" and a message says an edge cannot be copied on its own.
- [ ] AC-5 (FR-5): Given a level that shows no elements and the clipboard holds "before", when Copy is pressed, then the clipboard still holds "before" and a message says there is nothing to copy.
- [ ] AC-6 (FR-6, FR-7): Given the diagram has focus, when Ctrl/Cmd+C is pressed, then the clipboard content is identical to what the button produces; given the source pane has focus and some source text is selected, when Ctrl/Cmd+C is pressed, then the clipboard holds that source text.
- [ ] AC-7 (FR-8): Given unsaved changes, a selection and an undo history, when Copy is pressed (button and shortcut), then the layout, the selection, the unsaved markers and the undo/redo stacks of every level are unchanged.
- [ ] AC-8 (FR-9): Given the clipboard content from AC-1, when it is loaded by the reference draw.io desktop app through its command line (e.g. as a diagram file exported to SVG or PNG), then it loads without error and the export contains every shape and edge label.
- [ ] AC-9 (FR-10, FR-14): Given the clipboard content from AC-1, then for every pair of copied shapes the difference between their vertex positions equals the difference between their positions in the editor, and every vertex has the shape's width and height and its label text.
- [ ] AC-10 (FR-11): Given the clipboard content from AC-1, then every connector names the vertices of its two end shapes as source and target, its bend points (shifted by the same offset as the vertices) equal the editor's route points, and its label is a child label of that connector at the editor's label position.
- [ ] AC-11 (FR-12): Given a fixture with a class, an individual, an external node and one edge of each edge kind, then each copied vertex and connector has the draw.io style that `drawio-paste-reference.md` maps its kind to (outline, fill, stroke, dash, arrow heads, label colour).
- [ ] AC-12 (FR-13): Given the clipboard content from AC-1, then the vertex of `:PlatformService` has data `iri` = its full IRI, `kind` = `class`, `level` = `1`, and every connector has `iri`, `kind`, `level`, `source-iri` and `target-iri`.
- [ ] AC-13 (FR-15): Given AC-1, then a message reports the number of shapes and edges copied, matching the counts in the clipboard, and it disappears without user action.
- [ ] AC-14 (FR-16): Given clipboard permission is denied in the browser, when Copy is pressed, then an error message says copying failed, and the layout, selection and unsaved state are unchanged.
- [ ] AC-15 (NFR speed, determinism): Given the 200-element fixture at level 4 with nothing selected, when Copy is pressed, then the clipboard is written within 1 s; copying again gives identical content.
- [ ] AC-16 (NFR privacy): Given a network monitor during copy, then no request leaves localhost.
- [ ] AC-17 (FR-9 – FR-13, manual): A written checklist in `drawio-paste-reference.md`, run by hand once per release of this feature: copy `acme-analytical-platform-v2.owl.ttl` at level 4 and a two-shape selection at level 1; paste each with Cmd+V into a new diagram in the reference draw.io desktop app; check that the shapes and connectors are native and editable, that moving a shape keeps its connectors attached, that the layout and look match the editor, and that Edit Data on a shape shows its IRI, kind and level. The result and date are recorded in that file.

## Edge cases and failure modes
- **Label with special characters** (`<`, `&`, quotes, non-Latin letters): pasted as the same text, not interpreted as markup.
- **Multi-line or long labels:** wrapped as in the editor, within the same shape size.
- **Edge whose route has no bend points** (straight line): pasted as a straight connector between the same points.
- **Several edges between the same two shapes:** each is its own connector with its own route and label.
- **An edge from a shape to itself:** copied with its route like any other edge.
- **Selection includes shapes that become hidden** (level switch): they have already left the selection (spec 0002), so they are not copied.
- **Copy while a drag is in progress:** not possible; the shortcut and button act only when no drag is active.
- **Very large selection:** no limit beyond the NFR size of spec 0001; the 200-element fixture is the tested size.
- **Clipboard API not available** (insecure context, old browser): treated as refused (FR-16).
- **Pasting into a non-draw.io target** (text editor, mail): whatever that target does with the clipboard content; not specified.

## Open questions
_None. All questions were asked and answered in the idea's Q&A log (Q1–Q11). Defaults chosen without a question and listed for approval: hidden elements and edges with one unselected end are never copied (FR-1, FR-2); an empty level gives a message instead of an empty paste (FR-5); Ctrl/Cmd+C in the source pane keeps the normal text copy (FR-7); copying never changes editor state (FR-8); the data property names `iri`, `kind`, `level`, `source-iri`, `target-iri` (FR-13); the reference draw.io desktop version, clipboard format and style mapping are recorded by `/plan`; NFR speed 1 s; edge cases above._
