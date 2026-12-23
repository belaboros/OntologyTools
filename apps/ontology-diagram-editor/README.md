# ontology-diagram-editor

Shows a local OWL Turtle ontology as an editable diagram next to its source and saves the layout beside it.

| | |
|---|---|
| **Kind** | application in the monorepo ([system architecture](../../docs/architecture/architecture.md)) |
| **Instructions for Claude** | [CLAUDE.md](CLAUDE.md) (adds to the root [CLAUDE.md](../../CLAUDE.md)) |
| **Architecture** | [docs/architecture/architecture.md](docs/architecture/architecture.md) · [ADRs](docs/architecture/adr/README.md) |
| **Specs** | [docs/specs/](docs/specs/README.md) (specs that concern this app only) |
| **Environment** | [.env.example](.env.example), layered over the root [.env.example](../../.env.example) |

## Run

Once, from the repository root: `npm install`.

```bash
# Open a file (relative to where you start the command); the start folder is the current directory
tools/env/with-env.sh ontology-diagram-editor -- npm start -w apps/ontology-diagram-editor -- data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl

# Or start without a file and pick one in the app's file browser; --root sets the start folder
tools/env/with-env.sh ontology-diagram-editor -- npm start -w apps/ontology-diagram-editor -- --root data
```

`npm start` builds the UI and starts a server on `127.0.0.1` only. It prints `ontology-diagram-editor: http://127.0.0.1:<port>/` and opens it in the browser. Stop it with Ctrl-C.

| Variable (in `apps/ontology-diagram-editor/.env`, optional) | Default | Meaning |
|---|---|---|
| `DIAGRAM_EDITOR_PORT` | `5178` | Port of the local server; `0` = any free port. If the port is taken, the app exits with a message. |
| `DIAGRAM_EDITOR_OPEN_BROWSER` | `true` | Open the printed URL with the macOS `open` command. |

The server serves only files under the start folder (symlinks that lead out of it are refused) and answers only requests addressed to `127.0.0.1` or `localhost`.

## Using it

- **Level** (toolbar): `1: core`, `2: basic`, `3: detailed`, `4: technical`. Choosing a level also fits its diagram to the window. Only elements whose `level` value (a property whose local name is `level`, in any namespace) is at most the chosen level are drawn; elements without one are level 4. A file always opens at level 1. Each level keeps its own layout, undo history and unsaved marker.
- **Left:** the Turtle source, read-only. Click a line that defines an element to select and centre it in the diagram; if it is hidden at the current level, a message names the level where it appears.
- **Right:** the diagram. Classes are rectangles, individuals rounded amber boxes, undeclared IRIs dashed "external" boxes. Subclass edges end in a hollow triangle; properties, restrictions (`<property> some|only`), `a` (type) and property assertions end in an open arrow.
- **Select:** works like draw.io. Click a shape; Shift- or Cmd/Ctrl-click adds or removes it; drag a rectangle on empty canvas to select the shapes fully inside it (Shift or Cmd/Ctrl toggles them); Cmd/Ctrl-A selects every shape shown, Escape or a click on empty canvas clears; Alt+arrow jumps to the nearest shape. Edges are selected one at a time by clicking them or their label; they are never part of a multi-selection.
- **Edit the layout:** drag a shape, or any selected shape to move the whole selection; edges between moved shapes move with them, the others stay attached. Drops snap to a 10 px grid and to alignment guides with the other shapes shown; hold Alt while dragging to place exactly, Shift to keep to one axis, Escape to cancel. The arrow keys move the selection by 1 px (Shift: 10 px). Drag edge labels anywhere. Edges are straight lines unless you choose right-angled ones (see below); bend points in a saved layout stay only for edges inside a frame when a shape moves. Drag the handle at either end of a selected edge to choose where it touches its shape; it snaps to the middle and the quarter points of a side (hold Alt to place exactly) and stays there when shapes move. **Reset connection points** in the details panel lets the editor choose both ends again. **Layout Nodes 0** lays out the elements of the shown level with straight arrows and fits the diagram to the window. **Layout Edges** only routes its arrows again, except those inside a frame, and removes their bend points and chosen ends; **▾** beside it chooses *Center-to-center*, *Center-to-center improved*, which moves the ends of arrows so that they cross fewer shapes, or *Orthogonal*, which leads them around the shapes with horizontal and vertical lines. **Layout Nodes** places all shapes of the shown level and gives the arrows right angles; **▾** beside it has the options: the direction, rounded or sharp bends, and whether the content of frames and grids is laid out again or stays as it is. Afterwards *Orthogonal* is the chosen algorithm. A new order of a grid's columns and rows is only kept for a grid that was made at the shown level.
- **Undo / Redo:** buttons or Cmd/Ctrl-Z, Cmd/Ctrl-Shift-Z. **Save:** button beside **Open…** or Cmd/Ctrl-S. "● unsaved" marks unsaved changes at the shown level; "(also L2)" or "○ L2 unsaved" names other levels with unsaved changes. Save writes every unsaved level.
- **Zoom / pan:** as in draw.io. A trackpad scroll pans; a plain mouse wheel zooms in Chrome (in Safari it scrolls); Cmd/Ctrl+wheel, Space+wheel and a pinch zoom around the pointer; Alt+wheel scrolls. Drag with the right or middle button, with Space held, or with Ctrl (macOS) to pan; dragging shapes to the edge scrolls the view. Also the − / + / Fit buttons. **Export SVG** downloads the diagram as it looks.
- **Panes:** drag the handles between the panes to resize the source and details panes (down to 0), or use the ‹ › toggles to hide and restore them. The widths are remembered in the browser.
- **Details** (far right): the selected element's IRI, level, labels, annotations, data values and what is not drawn. With nothing selected it shows the ontology, including the object properties that are not drawn: those without a domain and a range that are named classes or unions of named classes.
- Editing the `.ttl` in another editor reloads the app. Your layout is kept for elements that still exist; if the new text does not parse, the last good diagram stays and a banner shows the error.

## The layout file

Saving writes one file per level next to the ontology: `x.owl.ttl` → `x.owl.ttl.L1.json` … `x.owl.ttl.L4.json` ([ADR-1004](docs/architecture/adr/1004-layout-file-per-visibility-level.md)), each holding only the elements visible at that level; the `.ttl` is never written, and an older `x.owl.layout.json` is ignored. A level without a file takes its positions from the nearest higher level that has one, else the nearest lower one, else it is auto-laid out; such a level counts as unsaved until you save it. A read-only level file is not overwritten (that level's save fails and stays unsaved). Each file is format `ontology-diagram-editor/layout` version 7 ([ADR-1022](docs/architecture/adr/1022-layout-file-format-v7-with-right-angled-routes.md); versions 1 to 6 still open): node boxes keyed by IRI, edge routes keyed by `<kind> <subject> <predicate> <object>` with their placed ends and whether they are right-angled, label offsets, and the frames and grids of the level. It is sorted-key, integer JSON, so it diffs well; commit it next to the ontology. It is written atomically (temp file + rename). When the ontology has changed since the last save, known elements keep their place, new ones are placed near their neighbours, and a banner says "n new, m removed".

## Development

| What | Command (from the repository root) |
|------|---------|
| Run with live reload: a saved code change shows at once | `./12_dev_OntologyEditor.sh [<file.ttl>] [--root <dir>]` (port 5173 or the next free one) |
| Only the unit tests that uncommitted changes affect | `npm run test:changed -w apps/ontology-diagram-editor` |
| Unit and component tests (Vitest) | `npm test -w apps/ontology-diagram-editor` |
| End-to-end tests (Playwright, Chromium) | `npm run e2e -w apps/ontology-diagram-editor` (once: `npx playwright install chromium`) |
| Chromium and WebKit (Safari) | `npm run e2e -w apps/ontology-diagram-editor -- --project=all` (once: `npx playwright install webkit`) |
| Lint, types, boundaries | `npm run lint -w apps/ontology-diagram-editor` |

## Licences of runtime dependencies

| Package | Licence | Use |
|---------|---------|-----|
| [preact](https://github.com/preactjs/preact) | MIT | UI |
| [n3](https://github.com/rdfjs/N3.js) | MIT | Turtle parser and lexer |
| [elkjs](https://github.com/kieler/elkjs) | EPL-2.0 | Layout Nodes and Layout Nodes 0; used unmodified as a dependency (plan 0001, "Risks") |
