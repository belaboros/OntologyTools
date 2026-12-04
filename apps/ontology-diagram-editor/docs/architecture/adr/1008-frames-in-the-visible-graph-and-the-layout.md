# ADR-1008: Resolve frames in `visibleGraph`, draw the owner's box as the frame, and lay frames out as ELK compound nodes

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-11-30
- **Related:** spec 0006 (FR-1 – FR-13), idea 0006 Q11 – Q19, plan 0006; [ADR-1002](1002-own-svg-renderer-and-layout-model-with-elk.md), [ADR-1007](1007-layout-file-format-v2-with-frames.md)

## Context
Until spec 0006 the diagram was flat: every element a box, every link an arrow, and ELK laid the graph out flat. Spec 0006 lets the ontology author mark links with the annotation `drawAs`. A marked link is drawn as membership: its source (the **owner**) becomes a frame around its targets (the **members**). Frames nest. A node belongs to at most one frame, and a link that would give a node a second parent or close a cycle stays an arrow (FR-5). Whether an owner is a frame depends on the visibility level (FR-7), and drawing, layout, selection, saving and copying must all see the same frames.

The app already has one place that decides what a level shows, `visibleGraph(graph, level)` in diagram-model. Every component goes through it (app rule). It already has one pure `Layout → Layout` edit module (layout-editing) and one auto-layout (ELK, ADR-1002). The question was where frames are decided, how their boxes are stored, how edits keep members inside, and how auto-layout nests them.

## Decision
- **Reader marks candidates, the model resolves them.** ontology-reader reads `drawAs` and sets `frameLink: true` on the edges it may turn into membership (assertion, property, some/only and type edges, per FR-1 – FR-4). It doesn't decide frames. `visibleGraph` takes the frame-link candidates visible at the level, applies FR-5 in owner-IRI then member-IRI order, removes the accepted links from `edges`, and returns a **frame tree** (`frames`: each frame's owner, members, parent and depth, outer frames first). Nothing else decides frames.
- **The owner's box is the frame.** A frame has no key of its own: the owner's entry in `Layout.nodes` holds the frame's box, and `Layout.frames` marks it as a frame box (ADR-1007). Other edges of the owner attach to that box unchanged.
- **Frame-aware edits in layout-editing take the tree.** `moveNodes` gets an optional frame context (the tree and each frame's label width). With it, moving a frame moves its descendants too, and moving a member grows its frame and every ancestor (`growFrames`; frames never shrink by themselves). `resizeFrame` clamps to the members' box plus padding and the label. Edits stay pure `Layout → Layout`. layout-editing receives the label widths from its caller and never measures text itself.
- **Auto-layout nests with ELK.** Frames become ELK compound nodes with their members as children (`elk.hierarchyHandling: INCLUDE_CHILDREN`, coordinates relative to the root). Each frame's padding leaves room for the label at the bottom, and its minimum size fits the label. Routes that don't survive conversion fall back to `routeBetween`, as today. Placing new elements around a kept layout puts a new member inside its frame and grows the frame.
- **The view hit-tests with SVG.** The frame's border band and label take pointer events. The interior doesn't, so a press there reaches the canvas.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Reader resolves frames for the whole graph | One pass, simple | Frames depend on the level (FR-7); FR-5 over hidden links would differ from what a level shows | Spec FR-7 says `visibleGraph` decides |
| A frame as its own element (key `frame <owner>`) beside the owner node | Owner keeps its node box | Two boxes for one element; selecting, details and source highlight need a mapping; FR-6 says the frame replaces the shape | Idea Q8: frame replaces node |
| Frame context baked into `Layout` | Edits need no extra argument | Membership comes from the ontology, not the layout; the layout would duplicate the graph | Layout stays geometry only |
| Bottom-up layout (each frame's content laid out on its own, then the frame as one node) | Simple coordinates | Edges that cross frame borders are ignored inside; many ELK calls; more code to place things | ELK supports hierarchy natively |
| Flat ELK layout, then wrap frames around their members | No ELK change | Frames overlap each other and non-members | Fails AC-8 |
| Hit-testing frames geometrically in JS | Independent of SVG | Duplicates what the browser does; more code | SVG `pointer-events` gives it for free |

## Consequences
- **Positive:** one function decides frames for every consumer; existing box-based code (routes, snapping, rubberband, copy) works on frames unchanged; edits stay pure and undoable.
- **Negative / trade-offs:** `moveNodes` callers must pass the frame context to keep members inside; ELK's hierarchical mode makes auto-layout slower and its routes fall back more often for edges that cross frames; a frame grown by a member move stays big until the user resizes it.
- **Follow-up:** diagram-model (`frameLink`, `types`, `Layout.frames`, `FrameTree`, `visibleGraph`), ontology-reader (`drawAs`), layout-editing (`frames.ts`), auto-layout (compound nodes, frame-aware `placeNew`), document-codec (merge), diagram-view (frame shape, hit band, resize handles), drawio-export (containers), session (frames in a copy). App `components.json` responsibilities and `architecture.md` (components table, "Drag a selection" flow). Tests listed in plan 0006.
