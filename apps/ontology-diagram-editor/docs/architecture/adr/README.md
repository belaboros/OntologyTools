# ontology-diagram-editor · Architecture Decision Records

Decisions that concern only the ontology-diagram-editor app. They are numbered on their own, from `1000` up (ADR-0020), and cited as `ontology-diagram-editor/ADR-NNNN`. Anything another app can see (shared datasets and contracts, shared code, base environment variables, repo tooling) is a [root ADR](../../../../../docs/architecture/adr/README.md) instead (ADR-1011).

Create one with `/adr --app ontology-diagram-editor <decision>`, from [the template](../../../../../docs/templates/adr.md).

| ADR | Decision | Status | Date |
|-----|----------|--------|------|
| [1001](1001-thin-local-server-browser-does-the-work.md) | Use a thin local Node server and do all ontology work in a TypeScript browser app | accepted | 2026-11-29 |
| [1002](1002-own-svg-renderer-and-layout-model-with-elk.md) | Own the layout model and SVG renderer; use ELK.js only to compute auto-layouts | accepted | 2026-11-29 |
| [1003](1003-layout-file-format-v1.md) | Store layouts as sorted-key `<name>.layout.json` (format v1) and merge them by IRI | superseded by [1004](1004-layout-file-per-visibility-level.md) | 2026-11-29 |
| [1004](1004-layout-file-per-visibility-level.md) | Store one layout file per visibility level, `<name>.owl.ttl.L<n>.json`, and derive missing levels | superseded by [1007](1007-layout-file-format-v2-with-frames.md) | 2026-11-30 |
| [1005](1005-drawio-interaction-parity-by-reimplementation.md) | Match draw.io v32.7.7 interaction by re-implementing it in diagram-view, checked by recorded scenarios | accepted | 2026-11-30 |
| [1006](1006-copy-for-drawio-as-generated-graph-model-xml.md) | Copy for draw.io by generating draw.io graph-model XML in a new drawio-export component and writing it as plain text with the Clipboard API | accepted | 2026-11-30 |
| [1007](1007-layout-file-format-v2-with-frames.md) | Store frame boxes in a `frames` section of layout file format v2, and still read v1 | superseded by [1012](1012-layout-file-format-v3-with-frame-choices.md) | 2026-11-30 |
| [1008](1008-frames-in-the-visible-graph-and-the-layout.md) | Resolve frames in `visibleGraph`, draw the owner's box as the frame, and lay frames out as ELK compound nodes | accepted | 2026-11-30 |
| [1009](1009-whole-frame-takes-pointer-events.md) | Let the whole frame take pointer events, as a draw.io container (supersedes ADR-1008's hit-testing point) | accepted | 2026-12-01 |
| [1010](1010-design-guides-as-checked-yaml-loaded-by-the-server.md) | Keep the diagram look in YAML design guides, checked by the server at start-up with `yaml` and `zod` | accepted | 2026-12-01 |
| [1011](1011-line-shape-in-the-route-invariant.md) | Let the route invariant follow the guide's line shape, and refit route ends instead of re-routing | superseded by [1020](1020-canvas-and-edge-routes-from-the-npm-packages.md) | 2026-12-01 |
| [1012](1012-layout-file-format-v3-with-frame-choices.md) | Store which frames and members a level defines in layout file format v3, and still read v1 and v2 | superseded by [1014](1014-layout-file-format-v4-with-grids.md) | 2026-12-07 |
| [1013](1013-frames-from-the-users-choices-settled-across-levels.md) | Decide frames from the user's choices, settled across levels by one function, and carry a change to the more detailed levels at once (supersedes ADR-1008's first point) | accepted | 2026-12-07 |
| [1014](1014-layout-file-format-v4-with-grids.md) | Store crossing grids in a `grids` section of layout file format v4, with the bars by name only, and still read v1 to v3 | superseded by [1016](1016-layout-file-format-v5-with-class-shapes.md) | 2026-12-07 |
| [1015](1015-grids-as-frames-with-arranged-members.md) | Treat a crossing grid as a frame whose members are chosen by class and arranged by one function, and settle grids together with frames | accepted | 2026-12-07 |
| [1016](1016-layout-file-format-v5-with-class-shapes.md) | Store a grid's choice of class shapes as `classShapes` in layout file format v5, and still read v1 to v4 | superseded by [1018](1018-layout-file-format-v6-with-placed-ends.md) | 2026-12-08 |
| [1017](1017-headings-as-arranged-members-of-a-grid.md) | Make the class shapes of a grid its arranged members, and let every other use of a class win over them | accepted | 2026-12-08 |
| [1018](1018-layout-file-format-v6-with-placed-ends.md) | Store the placed ends of an arrow as `placed` in layout file format v6, and still read v1 to v5 | superseded by [1022](1022-layout-file-format-v7-with-right-angled-routes.md) | 2026-12-08 |
| [1019](1019-placed-ends-fixed-to-the-outline.md) | Fix a placed end to the drawn outline by side and fraction, and fit the rest of the route around it (changes ADR-1011 for placed ends) | accepted | 2026-12-08 |
| [1020](1020-canvas-and-edge-routes-from-the-npm-packages.md) | Take the canvas and the edge routes from the DiagramLayout npm packages, and draw only straight lines (supersedes ADR-1011; replaces the rendering, gesture and routing parts of ADR-1002, ADR-1005 and ADR-1019) | accepted | 2026-12-22 |
| [1021](1021-dev-mode-with-vite-in-front-of-the-server.md) | Put Vite's development server in front of the normal server in development mode | accepted | 2026-12-22 |
| [1022](1022-layout-file-format-v7-with-right-angled-routes.md) | Store right-angled routes as `bends` in layout file format v7, and still read v1 to v6 | accepted | 2026-12-23 |
