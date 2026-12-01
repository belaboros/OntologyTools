# ontology-diagram-editor · Architecture

- **Last updated:** 2026-11-30
- **Reflects:** the code of [plan 0001](../specs/0001-ontology-drawing-app/plan.md) as implemented (tasks T1–T28), and of [plan 0002](../specs/0002-diagram-editor-visibility-levels-and-layout/plan.md) as implemented (tasks T1–T23: visibility levels, a layout file per level, resizable panes, draw.io-style selection and gestures per [ADR-0005](adr/0005-drawio-interaction-parity-by-reimplementation.md)), of [plan 0003](../specs/0003-copy-paste-diagram-into-drawio/plan.md) (Copy for draw.io per [ADR-0006](adr/0006-copy-for-drawio-as-generated-graph-model-xml.md)), and of [plan 0006](../specs/0006-draw-containers-from-annotation/plan.md) (frames from `drawAs`, layout file v2 per [ADR-0007](adr/0007-layout-file-format-v2-with-frames.md) and [ADR-0008](adr/0008-frames-in-the-visible-graph-and-the-layout.md))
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
    browser["Browser UI<br/><i>Preact, N3.js, ELK.js</i>"]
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

An arrow `A --> B` means "A depends on B". No cycles. Each component's public entry point is `src/<folder>/index.ts`.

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
    shell --> session & dview & drawio & sview & api
    session --> codec & edit & auto & model
    codec --> reader & auto & model
    auto --> edit & model
    dview --> edit & model
    drawio --> edit & model
    sview --> model
    reader --> model
    edit --> model
    server --> api
```

| Component | Responsibility (one sentence) | May depend on | Code location |
|-----------|-------------------------------|---------------|---------------|
| diagram-model | Defines the types of a diagram: graph elements with their visibility levels, their keys and source ranges, element details, the layout, and the visible part of a graph at a level with its frames. | — | `src/model/` |
| ontology-reader | Reads Turtle text into the drawable graph with each element's level and display hints, its element details and source line ranges, or a parse error with its line. | diagram-model | `src/reader/` |
| layout-editing | Applies orthogonality-preserving edits to a layout: node, group, frame, segment and label moves, frame resizes, and simple orthogonal routes. | diagram-model | `src/layout/` |
| auto-layout | Computes positions, orthogonal routes and label positions for a whole graph with nested frames with ELK, or for new elements around a kept layout. | diagram-model, layout-editing | `src/autolayout/` |
| document-codec | Turns ontology text into a graph and builds the layout of a visibility level from its layout file, another level's file or an auto-layout, with a merge report; and turns a layout back into layout-file text. | diagram-model, ontology-reader, auto-layout | `src/codec/` |
| session | Holds the open document's state (source, graph, shown level, a layout with unsaved flag and undo/redo history per level, selection) and applies commands and queries to it, including which shapes and edges a copy takes. | diagram-model, document-codec, layout-editing, auto-layout | `src/session/` |
| diagram-view | Renders a diagram document as SVG on a gridded, unbounded canvas and turns draw.io-style pointer, keyboard and wheel gestures on it (click and rubberband selection, group moves with grid snapping and alignment guides, frame resizing, arrow-key nudges, the copy shortcut, zoom and pan) into selection changes, layout edits, copy requests and viewport changes. | diagram-model, layout-editing | `src/ui/diagram/` |
| drawio-export | Turns a set of visible shapes and edges with their layout into draw.io graph-model XML, frames as containers. | diagram-model, layout-editing | `src/drawio/` |
| source-view | Shows the ontology text read-only with line numbers and highlighting, and maps line clicks to elements. | diagram-model | `src/ui/source/` |
| app-shell | Wires resizable panes, toolbar with level selector and Copy for draw.io, file browser, details panel, banners and notices, and keyboard shortcuts to the session, the clipboard and the server API. | session, diagram-view, drawio-export, source-view, api-contract | `src/ui/shell/` |
| api-contract | Defines the HTTP routes and message types shared by the server and the browser. | — | `src/api/` |
| server | Serves the UI and gives the browser sandboxed access to files under the start folder: listing, reading, atomic writes of the per-level layout files and change events. | api-contract | `src/server/` |

## 4. Coupling and modularity

<!-- coupling:begin (generated, do not edit) -->
```mermaid
flowchart LR
    diagram_model["diagram-model<br/>8·0·0"]
    ontology_reader["ontology-reader<br/>1·1·0.5"]
    layout_editing["layout-editing<br/>3·1·0.25"]
    auto_layout["auto-layout<br/>2·2·0.5"]
    document_codec["document-codec<br/>1·3·0.75"]
    session["session<br/>1·3·0.75"]
    diagram_view["diagram-view<br/>1·2·0.67"]
    drawio_export["drawio-export<br/>1·2·0.67"]
    source_view["source-view<br/>1·1·0.5"]
    app_shell["app-shell<br/>0·5·1"]
    api_contract["api-contract<br/>2·0·0"]
    server["server<br/>0·1·1"]
    auto_layout -->|3| layout_editing
    auto_layout -->|3| diagram_model
    layout_editing -->|7| diagram_model
    document_codec -->|3| ontology_reader
    ontology_reader -->|10| diagram_model
    document_codec -->|4| diagram_model
    document_codec -->|3| auto_layout
    drawio_export -->|1| layout_editing
    drawio_export -->|2| diagram_model
    server -->|3| api_contract
    session -->|5| diagram_model
    session -->|1| auto_layout
    session -->|2| document_codec
    diagram_view -->|5| layout_editing
    diagram_view -->|10| diagram_model
    app_shell -->|4| api_contract
    app_shell -->|5| session
    app_shell -->|3| diagram_view
    app_shell -->|1| source_view
    source_view -->|1| diagram_model
    app_shell -->|1| drawio_export
```

_Node label: name, then Ca·Ce·I. Edge label: number of references. Red: boundary violation or cycle._
<!-- coupling:end -->

## 5. Key runtime flows

### Frames

An ontology author marks links with the annotation `drawAs` (spec 0006). ontology-reader only marks the candidate edges (`frameLink`); `visibleGraph(graph, level)` in diagram-model resolves the candidates visible at the level into a frame tree (one parent per node, no cycles, outer frames first) and leaves the accepted links out of `edges` ([ADR-0008](adr/0008-frames-in-the-visible-graph-and-the-layout.md)). Every consumer gets the same frames from there: auto-layout lays them out as ELK compound nodes, document-codec keeps a layout entry only while its kind (frame or plain shape) still matches, diagram-view draws them behind edges and nodes, and drawio-export writes them as containers. A frame's box is its owner's entry in `Layout.nodes`, marked in `Layout.frames` and saved in the layout file's `frames` object ([ADR-0007](adr/0007-layout-file-format-v2-with-frames.md)).

```mermaid
flowchart LR
    ttl["Turtle with drawAs"] --> reader["ontology-reader: frameLink candidates"]
    reader --> vg["diagram-model: visibleGraph(graph, level) → nodes, edges, frames"]
    vg --> auto["auto-layout: ELK compound nodes"]
    vg --> codec["document-codec: kind-aware merge, layout file v2"]
    vg --> view["diagram-view: frames, hit band, resize handles"]
    vg --> drawio["drawio-export: containers"]
```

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
    Se->>C: readDocument(text), levelLayout(graph, 1, files)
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
    Sh->>Se: unsavedLevels, serialize each level's layout (document-codec)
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
        Se->>C: levelLayout(graph, level, files)
        C-->>Se: own file merged, or derived from the nearest higher then lower level's file, or auto-layout of the visible elements
    end
    Se-->>Sh: state (other levels keep their layout and history; hidden shapes leave the selection)
    Sh->>Sh: draw visibleGraph(graph, level)
```

### Drag a selection

The pointer state machine of diagram-view decides from the press (button, modifier keys, Space, what is under the pointer, what is selected) what the gesture is (`gesture-start.ts`, following the [draw.io reference](../specs/0002-diagram-editor-visibility-levels-and-layout/drawio-reference.md)); a drag previews locally and commits one edit.

```mermaid
sequenceDiagram
    actor U as User
    participant V as diagram-view
    participant L as layout-editing
    participant Sh as app-shell
    participant Se as session
    U->>V: press on a shape or a frame's border band or label (Shift adds it, Cmd/Ctrl only toggles, Alt starts a rubberband, Space/right button pans; a frame's interior acts as the canvas)
    V->>V: startGesture: move the selection, or select the shape alone first; a selected frame's handle starts a resize
    loop every pointer move beyond 4 px
        V->>V: snapMove: grid, alignment and equal-spacing guides against the other drawn shapes, a moved frame's members excluded (Alt: off, Shift: one axis)
        V->>L: moveNodes(layout, selected keys, dx, dy, frame context): members move with their frame, enclosing frames grow; or resizeFrame(…) clamped to members + padding; a local preview; auto-scroll near the edge
    end
    U->>V: release (Escape cancels instead)
    V->>Sh: onEdit(moveNodes … / resizeFrame …): one edit
    Sh->>Se: applyEdit on the shown level (one undo step)
```

The frame context (frame tree plus each frame's label width, measured by diagram-view with the node font) is the only frame knowledge layout-editing gets; it never measures text itself.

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
    Sh->>Se: partToCopy(state): selected shapes and the edges between them, or the whole visible level
    alt edge selected or nothing visible
        Se-->>Sh: refusal
        Sh->>Sh: notice; clipboard untouched
    else
        Se-->>Sh: shapes, edges, the level's frame tree, current (possibly unsaved) layout
        Sh->>D: toDrawioXml(part)
        D-->>Sh: <mxGraphModel> text (copied frames as containers with their copied members as children)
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
    Sh->>Se: reload(text): re-merge every loaded level's layout against its visible graph, clear histories
    Se-->>Sh: new state + "Level n: x new, y removed" per level (or parse-error banner, old diagram kept)
```

## 6. Configuration

| Variable | Defined in | Purpose |
|----------|------------|---------|
| `DIAGRAM_EDITOR_PORT` | `apps/ontology-diagram-editor/.env.example` | Port of the local server (`0` = any free port); default 5178 |
| `DIAGRAM_EDITOR_OPEN_BROWSER` | `apps/ontology-diagram-editor/.env.example` | Open the UI in the default browser at start-up; default `true` |
