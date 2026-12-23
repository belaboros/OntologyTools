# Spec 0001 · Ontology drawing application

- **Status:** implemented
- **Scope:** app `ontology-diagram-editor` (new app, scaffolded by `/plan` on 2026-11-29)
- **Idea:** [0001-ontology-drawing-app](../../../../../docs/ideas/0001-ontology-drawing-app.md)
- **Last updated:** 2026-11-30

## Problem
People who write OWL ontologies in Turtle (`*.owl.ttl`) by hand have no quick way to see them as a diagram on their own machine. Generic RDF viewers lay the graph out automatically every time, so a carefully arranged picture is lost on the next open, and edges and labels often overlap. The user wants to open an ontology, see source and diagram side by side, tidy the diagram by hand, and get the same picture back next time.

## Goals
- Open a `*.owl.ttl` file on the local computer and see its Turtle source and a diagram of it side by side.
- Get a readable diagram in one click (auto-layout of nodes and orthogonal edges).
- Refine the diagram by hand: move nodes, move edge segments, move edge labels.
- Save the layout next to the ontology, so reopening shows exactly the same picture, even after the ontology has changed a bit.

## Non-goals
- Editing the ontology. The source pane is read-only and the app never writes the `.ttl` file.
- Following `owl:imports` or loading several ontology files into one diagram.
- Reasoning or inferring triples; only what is written in the file is drawn.
- Large ontologies (thousands of elements), filtering, collapsing or hiding parts of the diagram.
- Pinning nodes during auto-layout; free (non-orthogonal) or curved edges.
- PNG export, printing, collaboration, multi-user access, running on a remote server.
- File formats other than Turtle (RDF/XML, OWL/XML, JSON-LD).

## Users and scenarios
1. As an ontology author, I want to start the app with a `.owl.ttl` path (or pick the file in the app) and see its source next to a diagram, so that I can check the structure I wrote.
2. As an ontology author, I want to press auto-layout and get nodes and right-angled edges arranged without overlaps, so that I have a good starting picture in seconds.
3. As an ontology author, I want to drag nodes, edge segments and edge labels, so that arrows do not cross or hide each other and the picture tells my story.
4. As an ontology author, I want to save the layout next to the ontology and see the same picture when I reopen it, so that my manual work is kept and can be committed to git with the ontology.
5. As an ontology author who edits the `.ttl` in my usual editor while the app is open, I want the diagram to update and keep my layout for what did not change, so that I can keep both open while I work.
6. As an ontology author, I want to click a node and see its lines in the source (and the other way round), plus its annotations in a details panel, so that I can move between picture and text quickly.

## Functional requirements
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-1  | The app runs locally: a command starts a local server bound to localhost only, and the UI opens in the browser. | must |
| FR-2  | The user opens a file by giving its path at start-up, or by choosing it in an in-app file browser that lists folders and `*.ttl` files under a start folder (default: the current working directory) and does not allow leaving it. | must |
| FR-3  | The window has two panes side by side: the Turtle source on the left (read-only, with line numbers and syntax highlighting) and the diagram on the right. | must |
| FR-4  | Every `owl:Class` with an IRI is drawn as a node; every `rdfs:subClassOf` between two named classes is drawn as an edge from subclass to superclass with a hollow-triangle arrow head. | must |
| FR-5  | Every `owl:ObjectProperty` with both `rdfs:domain` and `rdfs:range` naming classes is drawn as a labelled edge from the domain class to the range class. A property without a domain or range, or whose domain/range is not a named class, is not drawn as an edge and is listed in the details panel of the ontology. _Changed by [spec 0016](../0016-draw-union-domains-and-ranges/spec.md): a union of named classes as domain or range is drawn as one edge per member._ | must |
| FR-6  | Every `owl:Restriction` on a named class with `owl:someValuesFrom` or `owl:allValuesFrom` pointing to a named class is drawn as a labelled edge from the restricted class to the filler class; the label is the property label plus the quantifier (`some` / `only`). Other restrictions (cardinality, `hasValue`, unions/intersections as fillers) are not drawn and appear in the details panel of the class. _Changed by [spec 0004](../0004-draw-hasvalue-restrictions/spec.md) FR-4: a hasValue restriction marked with a level is drawn as a `<property> value` edge._ | must |
| FR-7  | Every individual (an IRI typed `owl:NamedIndividual`, or typed with a class or `owl:Thing` and not itself a class or property) is drawn as a node visibly different from class nodes. An `rdf:type` to a named class other than `owl:Thing` is drawn as an edge labelled `a`; each object-property assertion between two drawn nodes is drawn as an edge labelled with the property. An `rdf:type` to an anonymous `owl:Restriction` is drawn like FR-6, from the individual to the filler class. | must |
| FR-8  | A class or individual that an edge points to but that is not declared in the file (e.g. an external IRI) is drawn as a dashed "external" node. | must |
| FR-9  | Node and edge labels show `rdfs:label` (preferring a label with language `en`, then one without a language, then any), falling back to the prefixed name (e.g. `:PlatformService`); a tooltip shows the full IRI. | must |
| FR-10 | Auto-layout arranges all nodes, routes all edges orthogonally (horizontal and vertical segments only) and places edge labels, avoiding node overlaps. It runs on first open when no layout file exists, and on demand from a toolbar button; on demand it replaces every position, route and label position. | must |
| FR-11 | The user can drag a node to a new place; its connected edges stay attached and orthogonal. | must |
| FR-12 | The user can drag one segment of an edge sideways to re-route it; the edge stays orthogonal and attached to its end nodes. | must |
| FR-13 | The user can drag an edge label to a new position; it stays associated with its edge (moves with it if the edge moves). | must |
| FR-14 | Multi-step undo and redo (buttons and Ctrl/Cmd-Z, Ctrl/Cmd-Shift-Z) cover every layout change in the session: node drag, segment drag, label drag and auto-layout. | must |
| FR-15 | Save (button and Ctrl/Cmd-S) writes the layout to a file next to the ontology: `<name>.owl.ttl` → `<name>.owl.layout.json`. It holds a format version, node positions, edge routes and label positions, keyed by element IRI (edges by subject, predicate and object IRIs). The `.ttl` file is never modified. | must |
| FR-16 | When a layout file exists, opening the ontology shows the saved layout exactly as saved. | must |
| FR-17 | Unsaved layout changes are marked in the UI; leaving the page, opening another file or reloading after a file change while there are unsaved changes asks for confirmation first. | must |
| FR-18 | When the layout file does not match the ontology (elements added, removed or renamed since it was saved), saved positions are kept for elements still present, new elements are placed near related nodes without moving the others, removed elements are dropped from the layout on the next save, and the user is told how many elements were new and how many were removed. | must |
| FR-19 | When the `.ttl` file changes on disk while it is open, the app reloads the source and the diagram, applying FR-18. | must |
| FR-20 | Selecting a node or edge highlights the lines in the source pane where that element is defined and scrolls to them; clicking a line in the source pane that defines a drawn element selects and centers that element in the diagram. | must |
| FR-21 | Selecting a node or edge shows a details panel with its IRI, labels, annotations (e.g. `skos:definition`, custom annotation properties) and datatype-property values, plus any undrawn restrictions (FR-6). Annotations and datatype properties are not drawn on the diagram. | must |
| FR-22 | If the file is not valid Turtle on open, the app shows the parse error with its line number and the source, and no diagram. If a reload fails to parse, the last good diagram stays, a banner shows the error, and the diagram recovers on the next successful reload. | must |
| FR-23 | The diagram can be zoomed, panned and fit to the window. | must |
| FR-24 | An export button saves the current diagram, as it looks, as an SVG file. | should |

## Apps and shared data affected
- **New app** `ontology-diagram-editor` (scaffolded by `/plan`). No other app exists or changes.
- **Datasets:** none read or written as shared datasets. The app reads `.ttl` files the user picks anywhere under the start folder (including, but not limited to, `data/ontology-*`) and writes only `*.owl.layout.json` files next to them, plus SVG exports where the user chooses. No dataset contract changes.
- **Libraries:** none in the MVP. Turtle parsing and the layout model stay inside the app; extracting them into `libs/` is left for when a second tool needs them.
- **Base env variables:** none new. Any app-specific settings (e.g. port) go into the app's `.env.example`.

## Non-functional requirements
- **Size and speed:** ontologies up to ~200 drawn elements (nodes + edges). Opening and auto-layout finish within 3 s; dragging stays smooth (no visible lag) on a typical laptop.
- **Privacy and security:** runs fully offline; no network calls besides localhost; the server listens on `127.0.0.1` only and serves only files under the start folder.
- **Reliability:** saving writes the layout file atomically (a crash mid-save never leaves a corrupt layout file). The layout file is human-readable, stable-ordered JSON so it diffs well in git.
- **Platform:** works on macOS in a current Chrome or Safari. (Firefox was dropped on 2026-11-30, idea Q22: Playwright's Firefox build does not start on the target macOS, so it cannot be verified.)

## Acceptance criteria
- [x] AC-1 (FR-1): Given the app is started, when its listening address is checked, then it is bound to `127.0.0.1` only and the UI loads in a browser at the printed URL.
- [x] AC-2 (FR-2): Given the app is started with the path of `acme-analytical-platform-v2.owl.ttl`, then that file is open; given it is started without a path, when the user picks the file in the file browser, then it is open; and a request for a path outside the start folder (e.g. `../`) is refused.
- [x] AC-3 (FR-3): Given a file is open, then the left pane shows its exact text with line numbers and cannot be edited, and the right pane shows the diagram.
- [x] AC-4 (FR-4): Given `acme-analytical-platform-v2.owl.ttl`, then there is a node for each of its named classes and a subclass edge from each of `:TDS`, `:Dashboard`, `:MLModel`, `:AnalyticalApplication`, `:AIModel`, `:AIApplication` to `:PlatformResource`.
- [x] AC-5 (FR-5): Given `:allowsCreating` with domain `:PlatformService` and range `:PlatformResource`, then there is an edge from `:PlatformService` to `:PlatformResource` labelled with its label; given a property without a domain, then no edge is drawn for it and it is listed in the ontology's details panel.
- [x] AC-6 (FR-6): Given a fixture class with `rdfs:subClassOf [ owl:onProperty :p ; owl:someValuesFrom :B ]` and another with `owl:allValuesFrom :C`, then there are edges labelled `<p> some` to `:B` and `<p> only` to `:C`; given a cardinality restriction, then no edge is drawn and it appears in the class's details panel. _(Spec 0004 adds marked hasValue restrictions as drawn edges; see its AC-1, AC-2.)_
- [x] AC-7 (FR-7): Given the v2 file, then `:AcmeAnalyticalPlatform`, `:LAB`, `:DEV`, `:ACC`, `:PRD` and the `:Status` members are individual nodes styled differently from classes; there are `has part` edges from `:AcmeAnalyticalPlatform` to each of `:LAB`, `:DEV`, `:ACC`, `:PRD`; there are `part of` edges from each of `:LAB`, `:DEV`, `:ACC`, `:PRD` back to it; there is an edge labelled `<exposesPlatformService label> some` from `:AcmeAnalyticalPlatform` to `:PlatformService`; there are `a` edges from each `:Status` member to `:Status`; there is no edge to `owl:Thing`.
- [x] AC-8 (FR-8): Given a fixture where a class is a subclass of an IRI not declared in the file, then that IRI is drawn as a dashed external node.
- [x] AC-9 (FR-9): Given an element with labels `"x"@de` and `"y"@en`, then it shows `y`; given an element without a label, then it shows its prefixed name; hovering shows the full IRI.
- [x] AC-10 (FR-10, NFR size): Given a fixture with 200 elements and no layout file, when it is opened, then within 3 s all nodes are placed with no two node boxes overlapping and every edge consists only of horizontal and vertical segments; when the user moves nodes and then presses auto-layout, then all positions are recomputed.
- [x] AC-11 (FR-11): Given a node is dragged, then it is at the drop position and all its edges still end at its border and stay orthogonal.
- [x] AC-12 (FR-12): Given a middle segment of an edge is dragged sideways, then that segment is at the new position, the edge is still orthogonal and still connects the same two nodes.
- [x] AC-13 (FR-13): Given an edge label is dragged, then it stays at the new offset; when one end node is then moved, the label moves with its edge.
- [x] AC-14 (FR-14): Given a node drag, a segment drag, a label drag and an auto-layout, when undo is pressed four times, then the layout is back to the starting state; when redo is pressed four times, then it is back to the final state.
- [x] AC-15 (FR-15): Given layout changes, when Save is pressed, then `<name>.owl.layout.json` exists next to the `.ttl`, contains a format version and entries keyed by IRIs, and the `.ttl` file is byte-for-byte unchanged.
- [x] AC-16 (FR-16): Given a saved layout, when the app is restarted and the file reopened, then every node position, edge route and label position equals the saved one.
- [x] AC-17 (FR-17): Given an unsaved change, then an unsaved marker is visible; when the user opens another file, then they are asked to confirm; after Save the marker is gone.
- [x] AC-18 (FR-18): Given a saved layout, when one class is added and one removed in the `.ttl` and the file is reopened, then all other nodes keep their saved positions, the new node is placed without overlapping others, the user sees "1 new, 1 removed", and after Save the removed element is gone from the layout file.
- [x] AC-19 (FR-19): Given a file is open, when the `.ttl` is changed on disk, then the source pane and diagram show the change without the user reopening the file.
- [x] AC-20 (FR-20): Given the user clicks node `:PlatformService`, then the source lines of its definition are highlighted and scrolled into view; when the user clicks the line `:Dashboard a owl:Class ;`, then the `:Dashboard` node is selected and centered.
- [x] AC-21 (FR-21): Given the user selects `:ownedBy`, then the details panel shows its IRI, label, `skos:definition`, `:level 1` and `:status :DRAFT`, and none of these appear as nodes or edges.
- [x] AC-22 (FR-22): Given a file with a syntax error on line N, when it is opened, then the error and line N are shown and no diagram; given a good file is open, when it is broken on disk, then the previous diagram stays with an error banner, and when it is fixed the diagram updates and the banner goes away.
- [x] AC-23 (FR-23): Given a diagram, then zoom in/out, pan and fit-to-window work, and fit-to-window shows every node.
- [x] AC-24 (FR-24): Given a diagram, when Export SVG is pressed, then an SVG file is produced that contains every node and edge label of the diagram.
- [x] AC-25 (NFR security): Given the app is running, when a network monitor is attached during open, layout, save and export, then no request leaves localhost.
- [x] AC-26 (NFR reliability): Given a save is interrupted after writing starts, then the existing layout file is either the old or the new complete version, never partial; the layout file's keys are sorted, so saving twice without changes gives an identical file.

## Edge cases and failure modes
- **No layout file:** auto-layout runs on open (FR-10).
- **Layout file is corrupt or of an unknown format version:** the app says so, opens with auto-layout, and does not overwrite the file until the user saves.
- **Layout file is not writable** (permissions, read-only folder): Save shows the error and keeps the unsaved marker; nothing is lost in the session.
- **Element renamed in the `.ttl`:** treated as one removed plus one new (FR-18); its old position is not reused.
- **Same IRI defined over several places in the file:** all those line ranges are highlighted (FR-20).
- **Blank-node classes** (e.g. `owl:equivalentClass [ owl:oneOf (…) ]`) are not drawn; their content appears in the details panel of the class they belong to.
- **Several edges between the same two nodes** (e.g. a property and its inverse): drawn as separate parallel edges with separate labels.
- **An IRI that is both a class and an individual (punning):** drawn as a class node; the individual facts appear in its details panel.
- **Empty ontology or no drawable elements:** an empty diagram with a message, the source still shown.
- **`owl:imports` present:** not followed; imported IRIs used in the file appear as external nodes (FR-8).
- **File larger than the size target:** it still opens; the app may be slower, with no promise beyond the NFR.
- **The `.ttl` file is deleted or moved while open:** a banner says so; the last diagram stays; Save of the layout is still possible only if the folder still exists.
- **Two browser tabs on the same file:** not supported; the last Save wins.

## Open questions
_None. All questions were asked and answered in the idea's Q&A log (Q1–Q16). Defaults chosen without a question and listed for approval: `owl:imports` not followed; undeclared IRIs drawn as dashed external nodes; English labels preferred; an individual typed with an anonymous restriction gets a restriction edge (FR-7); renames treated as remove + add; SVG export is "should", everything else "must"._
