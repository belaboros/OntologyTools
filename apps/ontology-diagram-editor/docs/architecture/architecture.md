# ontology-diagram-editor · Architecture

- **Last updated:** 2026-12-23
- **Reflects:** the code of [plan 0001](../specs/0001-ontology-drawing-app/plan.md) as implemented (tasks T1–T28), and of [plan 0002](../specs/0002-diagram-editor-visibility-levels-and-layout/plan.md) as implemented (tasks T1–T23: visibility levels, a layout file per level, resizable panes, draw.io-style selection and gestures per [ADR-1005](adr/1005-drawio-interaction-parity-by-reimplementation.md)), of [plan 0003](../specs/0003-copy-paste-diagram-into-drawio/plan.md) (Copy for draw.io per [ADR-1006](adr/1006-copy-for-drawio-as-generated-graph-model-xml.md)), of [plan 0006](../specs/0006-draw-containers-from-annotation/plan.md) (frames per [ADR-1008](adr/1008-frames-in-the-visible-graph-and-the-layout.md)), of [plan 0007](../specs/0007-diagram-design-guides/plan.md) (design guides per [ADR-1010](adr/1010-design-guides-as-checked-yaml-loaded-by-the-server.md)), of [plan 0016](../specs/0016-draw-union-domains-and-ranges/plan.md) (union domains and ranges as property edges; saved routes stay when new edges are added), of [plan 0019](../specs/0019-frames-in-the-layout-files/plan.md) (frames chosen by the user and stored in the layout files, per [ADR-1013](adr/1013-frames-from-the-users-choices-settled-across-levels.md)), of [plan 0021](../specs/0021-crossing-grid-dual-view/plan.md) (crossing grids per [ADR-1015](adr/1015-grids-as-frames-with-arranged-members.md), layout file format v4 per [ADR-1014](adr/1014-layout-file-format-v4-with-grids.md)), of [plan 0022](../specs/0022-grid-axes-as-class-shapes/plan.md) (class shapes as headings of a grid per [ADR-1017](adr/1017-headings-as-arranged-members-of-a-grid.md), layout file format v5 per [ADR-1016](adr/1016-layout-file-format-v5-with-class-shapes.md)), of [plan 0023](../specs/0023-movable-edge-connection-points/plan.md) (ends of arrows placed by the user per [ADR-1019](adr/1019-placed-ends-fixed-to-the-outline.md), layout file format v6 per [ADR-1018](adr/1018-layout-file-format-v6-with-placed-ends.md)), of [plan 0025](../specs/0025-npm-diagram-components/plan.md) (canvas and arrow routes from npm per [ADR-1020](adr/1020-canvas-and-edge-routes-from-the-npm-packages.md)), and of [plan 0030](../specs/0030-orthogonal-edges-and-layout-nodes/plan.md) (right-angled arrows and Layout Nodes, layout file format v7 per [ADR-1022](adr/1022-layout-file-format-v7-with-right-angled-routes.md))
- **Part of:** the system described in the [root architecture](../../../../docs/architecture/architecture.md)
- **Decisions:** [app ADRs](adr/README.md) · [root ADRs](../../../../docs/architecture/adr/README.md) · **Metrics:** [latest](metrics/latest.md)

> This document describes the inside of the ontology-diagram-editor app as it is *now*. What the app reads and writes, and which libraries it uses, is declared at system level in the root [components.json](../../../../docs/architecture/components.json) and shown in the root architecture's system map; don't repeat it here, link to it. Components inside the app come from this folder's [components.json](components.json); the diagrams here must match it.

## 1. Purpose and scope

Shows a local OWL Turtle ontology as an editable diagram next to its source and saves the layout beside it.

It does not edit the ontology (the `.ttl` is never written), follow `owl:imports`, reason, handle thousands of elements, or run on a remote server ([spec 0001](../specs/0001-ontology-drawing-app/spec.md) non-goals).

## 2. Context

Who uses this app, and which shared datasets, libraries and external systems it touches.

```mermaid
flowchart LR
    user(["👤 Ontology author"])
    browser["Browser UI<br/><i>Preact, N3.js, ELK.js, DiagramLayout packages</i>"]
    server["<b>ontology-diagram-editor</b> server<br/><i>Node, 127.0.0.1 only</i>"]
    files[("Files under the start folder<br/><i>*.ttl (read), *.ttl.L1.json … *.ttl.L4.json (read/write)</i>")]
    editor(["Text editor<br/><i>edits the .ttl</i>"])
    clip[("System clipboard")]
    drawio(["draw.io desktop app"])
    user -- "views, drags, saves" --> browser
    browser -- "HTTP + SSE on localhost" --> server
    server -- "read, atomic write, watch" --> files
    user -- "edits" --> editor
    editor -- "writes" --> files
    browser -- "Copy for draw.io: graph-model XML" --> clip
    user -- "pastes (Cmd+V)" --> drawio
    drawio -- "reads" --> clip
    classDef system fill:#1f6feb,color:#fff,stroke:#1f6feb
    class server,browser system
```

No shared datasets and no libraries ([root components.json](../../../../docs/architecture/components.json)); no network access beyond localhost.

## 3. Components

An arrow `A --> B` means "A depends on B". No cycles. Each component's public entry point is `src/<folder>/index.ts`; design-guide has a second one, `src/guide/load.ts`, for Node only ([ADR-1010](adr/1010-design-guides-as-checked-yaml-loaded-by-the-server.md)).

```mermaid
flowchart TB
    subgraph browser["Browser"]
        shell["app-shell"]
        session["session"]
        dview["diagram-view"]
        drawio["drawio-export"]
        sview["source-view"]
        codec["document-codec"]
        auto["auto-layout"]
        reader["ontology-reader"]
        edit["layout-editing"]
        model["diagram-model"]
    end
    subgraph node["Node"]
        server["server"]
    end
    api["api-contract"]
    guide["design-guide"]
    shell --> session & dview & drawio & sview & api & guide
    session --> codec & edit & auto & model & guide
    codec --> reader & auto & model & guide
    auto --> edit & model & guide
    dview --> edit & model & guide
    drawio --> edit & model & guide
    sview --> model
    reader --> model
    edit --> model & guide
    server --> api & guide
    api --> guide
    guide --> model
```

| Component | Responsibility (one sentence) | May depend on | Code location |
|-----------|-------------------------------|---------------|---------------|
| diagram-model | Defines the types of a diagram: graph elements with their visibility levels, their keys and source ranges, element details, the layout, and the visible part of a graph at a level with the frames and grids the user chose. | — | `src/model/` |
| design-guide | Defines the design guide's types and turns guide YAML text into a checked guide, or into errors that name the file, the key and the reason; gives the size of a node's box in the guide's look. | diagram-model | `src/guide/` |
| ontology-reader | Reads Turtle text into the drawable graph with each element's level and display hints (types of individuals, superclasses and closed lists of classes), its element details and source line ranges, or a parse error with its line. | diagram-model | `src/reader/` |
| layout-editing | Keeps a layout valid while it changes: the sizes of frames and grids, the arrangement of a grid's bars and headings, and every arrow route, which it gets from the npm package edge-layouter; keeps bend points and placed ends where they still fit. | diagram-model, design-guide | `src/layout/` |
| auto-layout | Computes positions with ELK, and routes and label positions with layout-editing, for a whole graph with nested frames and grids as blocks, or new elements and changed frames and grids around a kept layout. | diagram-model, layout-editing, design-guide | `src/autolayout/` |
| document-codec | Turns ontology text into a graph and builds the layout of a visibility level from its layout file, another level's file or an auto-layout, with a merge report; and turns a layout with the level's frame and grid choices back into layout-file text. | diagram-model, ontology-reader, auto-layout, design-guide | `src/codec/` |
| session | Holds the open document's state (source, graph, shown level, the frame and grid choices of all levels, a layout with unsaved flag and undo/redo history per level, selection) and applies commands and queries to it, including the reset of an arrow's connection points and which shapes and edges a copy takes. | diagram-model, document-codec, layout-editing, auto-layout, design-guide | `src/session/` |
| diagram-view | Turns a level's layout and the design guide into the neutral diagram of the npm package diagram-editor, shows it with that package's canvas, and turns its edits, selection and viewport back into layout edits, copy requests and an SVG export. | diagram-model, layout-editing, design-guide | `src/ui/diagram/` |
| drawio-export | Turns a set of visible shapes and edges with their layout into draw.io graph-model XML in the design guide's look, frames and grids as containers. | diagram-model, layout-editing, design-guide | `src/drawio/` |
| source-view | Shows the ontology text read-only with line numbers and highlighting, and maps line clicks to elements. | diagram-model | `src/ui/source/` |
| app-shell | Waits for the session's design guide, then wires resizable panes, toolbar with level selector and Copy for draw.io, file browser, details panel with the frame, grid and connection point controls, banners and notices, and keyboard shortcuts to the session, the clipboard and the server API. | session, diagram-view, drawio-export, source-view, api-contract, design-guide | `src/ui/shell/` |
| api-contract | Defines the HTTP routes and message types shared by the server and the browser. | design-guide | `src/api/` |
| server | Loads and checks the design guide at start-up and serves it with the session; serves the UI and gives the browser sandboxed access to files under the start folder: listing, reading, atomic writes of the per-level layout files and change events. | api-contract, design-guide | `src/server/` |

### What comes from npm

Two packages of [DiagramLayout](https://github.com/belaboros/DiagramLayout/), always at the same exact version, do the drawing and the routing ([ADR-1020](adr/1020-canvas-and-edge-routes-from-the-npm-packages.md)). They run in the browser and make no network calls.

| Package | What it does | Used by |
|---------|--------------|---------|
| `@diagram-layout/diagram-editor` | Draws a neutral `Diagram` as SVG; selection, moves with snapping and guides, resizing, label and arrow-end drags, nudges, zoom, pan and Escape; the SVG text of the export | diagram-view |
| `@diagram-layout/edge-layouter` | Routes arrows as straight lines (`center-to-center`), spreads parallel arrows, attaches ends to outlines | layout-editing (`routing.ts`) |

The app keeps what the packages can't know: the `Layout` with its files, undo and levels, the sizes and arrangement of frames and grids, positions from ELK, and the draw.io export with IRIs.

## 4. Coupling and modularity

<!-- coupling:begin (generated, do not edit) -->
```mermaid
flowchart LR
    diagram_model["diagram-model<br/>9·0·0"]
    design_guide["design-guide<br/>8·1·0.11"]
    ontology_reader["ontology-reader<br/>1·1·0.5"]
    layout_editing["layout-editing<br/>4·2·0.33"]
    auto_layout["auto-layout<br/>2·3·0.6"]
    document_codec["document-codec<br/>1·4·0.8"]
    session["session<br/>1·4·0.8"]
    diagram_view["diagram-view<br/>1·3·0.75"]
    drawio_export["drawio-export<br/>1·3·0.75"]
    source_view["source-view<br/>1·1·0.5"]
    app_shell["app-shell<br/>0·6·1"]
    api_contract["api-contract<br/>2·1·0.33"]
    server["server<br/>0·2·1"]
    api_contract -->|1| design_guide
    design_guide -->|3| diagram_model
    auto_layout -->|5| design_guide
    auto_layout -->|7| layout_editing
    auto_layout -->|8| diagram_model
    layout_editing -->|3| design_guide
    layout_editing -->|8| diagram_model
    document_codec -->|6| diagram_model
    document_codec -->|3| ontology_reader
    ontology_reader -->|8| diagram_model
    document_codec -->|3| auto_layout
    document_codec -->|2| design_guide
    drawio_export -->|3| design_guide
    drawio_export -->|2| layout_editing
    drawio_export -->|3| diagram_model
    server -->|3| design_guide
    server -->|3| api_contract
    session -->|2| auto_layout
    session -->|10| document_codec
    session -->|15| diagram_model
    session -->|1| layout_editing
    diagram_view -->|3| design_guide
    diagram_view -->|3| layout_editing
    diagram_view -->|5| diagram_model
    app_shell -->|4| api_contract
    app_shell -->|2| design_guide
    app_shell -->|9| session
    app_shell -->|3| diagram_view
    app_shell -->|1| source_view
    source_view -->|1| diagram_model
    app_shell -->|1| drawio_export
```

_Node label: name, then Ca·Ce·I. Edge label: number of references. Red: boundary violation or cycle._
<!-- coupling:end -->

## 5. Key runtime flows

### Design guide

Every visual value (shapes, text, colours, lines, spacing, canvas chrome) comes from one YAML design guide ([spec 0007](../specs/0007-diagram-design-guides/spec.md), [ADR-1010](adr/1010-design-guides-as-checked-yaml-loaded-by-the-server.md)). The server loads and checks it once, before it listens; the browser gets the checked guide with the session and passes it, or the part a component needs, as a parameter. No module keeps it in a global. `src/guide/index.ts` holds only types and pure helpers, so `yaml` and `zod` never reach the browser bundle.

```mermaid
sequenceDiagram
    participant M as server main.ts
    participant G as design-guide (load.ts)
    participant Sv as server
    participant Sh as app-shell
    M->>G: loadGuide(DIAGRAM_EDITOR_GUIDE_FILE or design-guides/variant-b.yaml)
    alt missing file, YAML error or schema error
        G-->>M: errors {file, key, reason}
        M->>M: print "file: key: reason" per error, exit 78
    else checked
        G-->>M: guide
        M->>Sv: startServer({ …, guide })
    end
    Sh->>Sv: GET /api/session
    Sv-->>Sh: { root, initialFile, guide }
    Sh->>Sh: load options { guide, measure } for session, codec and auto-layout; DiagramView guide={guide}; toDrawio(part, guide, measure)
```

Layout edits get the guide's `LayoutRules` (lane step, outlines, frame and grid values). `routing.ts` in layout-editing gets every route from `edge-layouter`: a straight line between the centres, cut at the drawn outlines. A route that is still settled stays as it is, and the app's own changes keep bend points where they still fit. Routes are rounded to whole units, as in the layout files ([ADR-1020](adr/1020-canvas-and-edge-routes-from-the-npm-packages.md)).

Layout Edges (spec 0028) is `layOutEdges` in diagram-view: the package's `layOutAll` with the algorithm chosen in the toolbar, which also routes the arrows of a dragged shape. A right-angled result is marked with `EdgeRoute.bends` ("rounded" or "sharp"), and layout-editing routes such an arrow again with the right-angled algorithm; every other route of the app is center-to-center.

Layout Nodes (spec 0030) is `layOutNodes` in diagram-view: the package's function of the same name, with the app's ELK in the Web Worker. It returns a new layout and the new orders of grids. The session's `applyNodeLayout` makes one undo step of both, or drops them if the diagram changed while ELK worked. A grid that another level defines keeps its order. Auto-layout (spec 0001), in the toolbar "Layout Nodes 0" (spec 0031), is separate and keeps its straight arrows.

An end that the user placed is stored with its side and its fraction along that side (`EdgeRoute.placed`), and stays there when shapes move ([ADR-1019](adr/1019-placed-ends-fixed-to-the-outline.md)).

### Frames and grids

The user chooses the frames in the details panel ([spec 0019](../specs/0019-frames-in-the-layout-files/spec.md)): convert a shape to a frame and back, and tick which linked shapes are inside. The ontology has no say in it; a `drawAs` annotation has no effect. The choices (`FrameChoices`) belong to the level where they were made and also hold at every more detailed level. `settleFrames` in diagram-model checks the choices of all levels against the graph, drops what is stale, conflicting or redundant (the less detailed level wins) and reports it ([ADR-1013](adr/1013-frames-from-the-users-choices-settled-across-levels.md)). `visibleGraph(graph, level, choices)` takes settled choices, builds the frame tree (one parent per node, no cycles, outer frames first) and leaves the links between a frame and its members out of `edges`.

Every consumer gets the same frames from there: auto-layout lays them out as ELK compound nodes, document-codec keeps a layout entry only while its kind (plain shape, frame, grid or bar) still matches, diagram-view draws them behind edges and nodes, and drawio-export writes them as containers ([ADR-1008](adr/1008-frames-in-the-visible-graph-and-the-layout.md)). A frame's box is its owner's entry in `Layout.nodes`, marked in `Layout.frames`. The layout file's `frames` object stores the box together with the choices of that level: `made` and `members`. The format is v7, which also stores the placed ends of arrows and which arrows are right-angled ([ADR-1022](adr/1022-layout-file-format-v7-with-right-angled-routes.md)).

A **crossing grid** ([spec 0021](../specs/0021-crossing-grid-dual-view/spec.md)) draws one whole that is split two ways. The user picks a column class and a row class; the parts of the owner in these classes become its **bars**. A grid is a `Frame` with a `grid` part ([ADR-1015](adr/1015-grids-as-frames-with-arranged-members.md)), so moving, nesting, levels and undo work as for frames. It differs in four points:
- **Members by class.** `settleFrames` also settles grids. A grid claims its parts for its own and every more detailed level (`claims.ts`); a part that is already a frame, a grid, a member or a bar elsewhere stays there. The order follows the closed list (`owl:oneOf`), then the file, until the user changes it.
- **Arranged bars.** `arrangeBars` in layout-editing is the only function that sets a bar's box; it follows from the grid's box. Bars are never moved or resized alone, and the layout file stores no boxes for them, only their keys under `grids`.
- **Hidden arrows and dots.** `visibleGraph` hides the links between owner and bars, the bars' "a" arrows to their class, and links between a column and a row. The last ones are kept as `crossings` and drawn as dots. The details panel shows their links; a dot itself can't be clicked.
- **One block.** Auto-layout gives a grid to ELK as one shape with its current size, with the arrows of its bars attached to the grid.

A grid shows its two classes as grey text or as **class shapes** ([spec 0022](../specs/0022-grid-axes-as-class-shapes/spec.md)). With class shapes, the two classes are **headings**: the column class along the top edge, and the row class, turned, along the left edge ([ADR-1017](adr/1017-headings-as-arranged-members-of-a-grid.md)).
- **Arranged like bars.** Headings are members of the grid in the frame tree and have the box kind `bar`. `arrangeBars` sets their boxes, too. The links between a heading and the owner are hidden; every other arrow of the class ends at its heading. Code that means only columns and rows uses `grid.columns` and `grid.rows`.
- **A class has one place.** `usedAs` in `claims.ts` says what uses a shape. Any other use of a class wins over a heading, whatever the level. `settleFrames` (`class-shapes.ts`) then gives the grid grey text, reports it and settles again. Between two grids with the same class, the less detailed level wins, then the grid made first.
- **The choice belongs to the grid.** It is stored as `classShapes` in the file of the defining level and holds at every more detailed level. A new grid has class shapes if both classes are free.

```mermaid
flowchart LR
    files["Layout files v7: made, members, grids per level"] --> codec["document-codec: read choices, kind-aware merge"]
    panel["app-shell: frame and grid controls"] --> session["session: FrameChoices of all levels"]
    codec --> session
    session --> settle["diagram-model: settleFrames(graph, choices)"]
    settle --> vg["diagram-model: visibleGraph(graph, level, choices) → nodes, edges, frames"]
    vg --> auto["auto-layout: ELK compound nodes, grids as blocks, reframe"]
    vg --> view["diagram-view: frames, headings, bars and dots, hit band, resize handles"]
    vg --> drawio["drawio-export: containers"]
```

### Change a frame or grid

```mermaid
sequenceDiagram
    actor U as User
    participant Sh as app-shell
    participant Se as session
    participant M as diagram-model
    participant A as auto-layout
    U->>Sh: Convert to frame / grid / shape, tick a shape, choose a class, switch between class shapes and grey text, or move a column or row
    Sh->>Se: convertToFrame / convertToShape / setMember, or convertToGrid / convertGridToShape / setGridClass / setClassShapes / moveBar, at the shown level
    Se->>M: settleFrames(graph, new choices)
    M-->>Se: settled choices, dropped ones
    loop the shown level and every more detailed level that is loaded or has a valid layout file
        Se->>A: reframe(layout, visibleGraph(level), change): members move inside, released shapes, former bars and former headings move out, bars and headings are arranged, the rest stays
        A-->>Se: layout
    end
    Se-->>Sh: state with one undo step at the shown level; choices dropped by a conflict are reported in a banner
```

Undo and redo bring the choices and the affected layouts of all these levels back together. They never change a less detailed level: a choice that would use a heading of such a level is left out and reported. An auto-layout that finishes after the frames or grids changed is dropped. `framePanel`, `gridPanel` and `crossingPanel` in session decide everything the details panel offers and says, including the reasons for what is disabled.

### Open a file

```mermaid
sequenceDiagram
    actor U as User
    participant Sh as app-shell
    participant Se as session
    participant C as document-codec
    participant Sv as server
    U->>Sh: pick file (or CLI path)
    Sh->>Sv: GET /api/file, GET /api/layout?level=1..4 (in parallel)
    Sv-->>Sh: ttl text, each level's layout text or 404
    Sh->>Se: open(text, files) at level 1
    Se->>C: readDocument(text), frame and grid choices of all files (settled), levelLayout(graph, 1, files, choices)
    C-->>Se: graph + level-1 layout (own file, derived from another level's file, or auto) + report
    Se-->>Sh: state
    Sh->>Sv: GET /api/watch (SSE)
```

### Save

```mermaid
sequenceDiagram
    actor U as User
    participant Sh as app-shell
    participant Se as session
    participant Sv as server
    U->>Sh: Save / Cmd-S
    Sh->>Se: unsavedLevels, serialize each level's layout with the frame and grid choices defined there (document-codec)
    loop every unsaved level n, in parallel
        Sh->>Sv: PUT /api/layout?level=n (text)
        Sv->>Sv: refuse a read-only file; temp file, fsync, rename to x.owl.ttl.Ln.json
        Sv-->>Sh: ok / error
        Sh->>Se: markSaved(n) (or saveFailed(n): banner, level n stays unsaved)
    end
```

### Switch level

```mermaid
sequenceDiagram
    actor U as User
    participant Sh as app-shell
    participant Se as session
    participant C as document-codec
    U->>Sh: choose a level in the toolbar
    Sh->>Se: showLevel(level)
    alt level not shown yet in this session
        Se->>C: levelLayout(graph, level, files, choices)
        C-->>Se: own file merged, or derived from the nearest higher then lower level's file, or auto-layout of the visible elements
    end
    Se-->>Sh: state (other levels keep their layout and history; hidden shapes leave the selection)
    Sh->>Sh: draw visibleGraph(graph, level, choices)
```

### Drag a selection

The package's `DiagramEditor` handles the pointer, the keys of an edit, snapping and the preview during a drag. The app converts once per edit, not per pointer move.

```mermaid
sequenceDiagram
    actor U as User
    participant P as DiagramEditor (npm)
    participant V as diagram-view
    participant Sh as app-shell
    participant Se as session
    V->>P: diagram = toDiagram(graph, layout, guide), selection, viewport
    U->>P: press and drag a shape, a frame's handle, a label or an arrow's end
    loop every pointer move
        P->>P: snap, move members with their frame, route the arrows (edge-layouter), draw the preview
    end
    U->>P: release (Escape cancels instead)
    P->>V: onEdit(change)
    V->>Sh: onEdit(layout → withEdit(layout, before, change(before))): whole units, unchanged entries stay the same objects
    Sh->>Se: applyEdit on the shown level (one undo step)
```

`keys.ts` holds only the keys that the package doesn't handle: copy, select all, clear, and Alt+arrow to the nearest shape. The [draw.io reference](../specs/0002-diagram-editor-visibility-levels-and-layout/drawio-reference.md) still describes the gestures, without the rows that spec 0025 marks.

The frame context (frame tree, each frame's label width and each grid's name widths, measured by the caller in the guide's fonts, and the guide's layout rules) is the only frame knowledge layout-editing gets; it never measures text itself. The smallest sizes of frames and grids go to the package with the diagram.

"Reset connection points" in the details panel runs `resetConnections` in session, which makes both ends of an arrow automatic. It is one undo step.

### Copy for draw.io

```mermaid
sequenceDiagram
    actor U as User
    participant V as diagram-view
    participant Sh as app-shell
    participant Se as session
    participant D as drawio-export
    participant C as Clipboard API
    U->>Sh: Copy for draw.io button
    U->>V: or Cmd/Ctrl+C on the focused diagram (not while dragging)
    V->>Sh: onCopy()
    Sh->>Se: partToCopy(state): selected shapes (a grid with its bars and headings) and the edges between them, or the whole visible level
    alt edge or dot selected, or nothing visible
        Se-->>Sh: refusal
        Sh->>Sh: notice; clipboard untouched
    else
        Se-->>Sh: shapes, edges, the level's frame tree, current (possibly unsaved) layout
        Sh->>D: toDrawio(part, guide, measure)
        D-->>Sh: <mxGraphModel> text (copied frames as containers with their copied members as children, a grid's class names or headings, bars and dots inside its container; a heading without its grid as a plain shape)
        Sh->>C: writeText(xml)
        C-->>Sh: ok → notice "Copied N shapes and M edges for draw.io" (4 s) / refused → error banner
    end
```

The session is never changed by a copy (spec 0003 FR-8).

### File changed on disk

```mermaid
sequenceDiagram
    participant Sv as server
    participant Sh as app-shell
    participant Se as session
    Sv-->>Sh: SSE changed
    alt unsaved changes
        Sh->>Sh: confirm reload
    end
    Sh->>Sv: GET /api/file
    Sh->>Se: reload(text): settle the frame and grid choices against the new graph, re-merge every loaded level's layout against its visible graph, clear histories
    Se-->>Sh: new state + "Level n: x new, y removed" per level, dropped frames and grids included (or parse-error banner, old diagram kept)
```

## 6. Configuration

| Variable | Defined in | Purpose |
|----------|------------|---------|
| `DIAGRAM_EDITOR_PORT` | `apps/ontology-diagram-editor/.env.example` | Port of the local server (`0` = any free port); default 5178 |
| `DIAGRAM_EDITOR_OPEN_BROWSER` | `apps/ontology-diagram-editor/.env.example` | Open the UI in the default browser at start-up; default `true` |
| `DIAGRAM_EDITOR_GUIDE_FILE` | `apps/ontology-diagram-editor/.env.example` | Design guide file, relative to the folder the command starts in; default the shipped `design-guides/variant-b.yaml`. For developers and tests, not a guide picker (plan 0007, idea Q13). A bad guide stops the start with exit code 78 |
