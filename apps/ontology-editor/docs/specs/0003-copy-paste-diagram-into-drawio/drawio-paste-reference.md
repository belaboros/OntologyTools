# draw.io paste reference for spec 0003

- **Reference:** draw.io **desktop app v32.7.4 for macOS** (GitHub `jgraph/drawio-desktop`, release `v32.7.4`, 2026-11-17, marked *Latest* on 2026-11-30), default settings. It bundles the draw.io web app source of tag `jgraph/drawio` `v32.7.4`. Spec 0003 "Reference draw.io version"; [ontology-diagram-editor/ADR-1006](../../architecture/adr/1006-copy-for-drawio-as-generated-graph-model-xml.md).
- **Status:** drafted 2026-11-30 by `/plan` from the v32.7.4 source and from exports with the v32.7.4 command line (see "Checked with the CLI"). Not yet pasted by hand: that is the manual check at the end (task T13). A later mismatch with v32.7.4 is a bug: correct this file and the code.
- **Source abbreviations** (paths under `src/main/webapp/js/`): DUI = `diagramly/EditorUi.js`, UI = `grapheditor/EditorUi.js`. Line numbers are approximate.

## Clipboard format

| What | Value | Source |
|------|-------|--------|
| MIME type written | `text/plain` only (one `navigator.clipboard.writeText` call) | DUI:28720 `pasteCells` reads `text/plain` when there is no `text/html` |
| Content | the XML text of one `<mxGraphModel>` element, not URL-encoded, no `<mxfile>` wrapper, no XML declaration | DUI:28545 `copyXml` (draw.io's own native-clipboard copy writes exactly this); DUI:28860 accepts text starting with `<` when `isCompatibleString` holds |
| Compatibility test draw.io applies | the text starts with `<`, parses as XML, and `extractGraphModel` finds a graph model without `parsererror` | DUI:2412 |
| Root element | `<mxGraphModel>` with no attributes, then `<root>`, `<mxCell id="0"/>`, `<mxCell id="1" parent="0"/>`, then the copied cells with `parent="1"` | as draw.io's `encodeCells` |
| Order of cells | edges first, then vertices, each in the editor's drawing order, so connectors lie under shapes as in the editor (forward `source`/`target` references load fine: checked with the CLI) | — |
| Ids | vertices `n1`, `n2`, … and connectors `e1`, `e2`, … in the editor's order of the visible graph; an edge label is `e<k>-label`. Same input ⇒ same ids ⇒ identical text (NFR determinism) | — |
| Where the paste lands | draw.io decides (FR-14). Coordinates are shifted so that the smallest x and y over the copied shapes and route points is 0 | — |

Pasting with Cmd+V into an open diagram runs DUI `pasteCells` → `importXml`, which inserts the cells as native, selected vertices and edges, the same as content copied inside draw.io (FR-9).

## Cells

### Shape → vertex (FR-10, FR-13)
```xml
<object id="n1" label="Platform service" iri="http://…#PlatformService" kind="class" level="1">
  <mxCell style="…" vertex="1" parent="1">
    <mxGeometry x="0" y="40" width="148" height="36" as="geometry"/>
  </mxCell>
</object>
```
- `label` is the text the editor shows; a line break is replaced by a space, because the editor draws one line (SVG collapses white space). Attribute values are XML-escaped (`&amp; &lt; &gt; &quot;`), and `html=0` in every style makes draw.io show them as plain text (with `html=1` a label `<x>` was dropped as a tag in the CLI check).
- `x`, `y`, `width`, `height` are the editor's box, shifted as above.
- Data properties (draw.io Edit Data shows every attribute of `<object>` except `label`, `placeholders`, `tooltip`, `link`): `iri`, `kind` (`class` | `individual` | `external`), `level` (the node's effective level, 1–4).

### Edge → connector (FR-11, FR-13)
```xml
<object id="e1" label="" iri="http://…#hasOwner" kind="property" level="2"
        source-iri="http://…#Dataset" target-iri="http://…#Team">
  <mxCell style="edgeStyle=orthogonalEdgeStyle;…;exitX=1;exitY=0.25;exitPerimeter=0;entryX=0.2;entryY=0;entryPerimeter=0;"
          edge="1" parent="1" source="n1" target="n2">
    <mxGeometry relative="1" as="geometry">
      <Array as="points"><mxPoint x="150" y="10"/><mxPoint x="150" y="120"/></Array>
    </mxGeometry>
  </mxCell>
</object>
<mxCell id="e1-label" value="has owner" style="edgeLabel;…" vertex="1" connectable="0" parent="e1">
  <mxGeometry relative="1" as="geometry"><mxPoint x="5" y="-8" as="offset"/></mxGeometry>
</mxCell>
```
- `source` / `target` are the ids of the two end vertices, so the connector stays attached when a shape moves in draw.io.
- **Route.** The editor's first and last route points lie on the borders of the end shapes (route invariant). They become fixed connection points: `exitX = (x₀ − box.x) / box.w`, `exitY = (y₀ − box.y) / box.h` on the source, `entryX/entryY` likewise on the target, with `exitPerimeter=0;entryPerimeter=0`. The inner route points become the `<Array as="points">` waypoints, in order; a straight route has none. With `edgeStyle=orthogonalEdgeStyle`, draw.io draws exactly these segments (checked with the CLI), and keeps the connector orthogonal when a shape is moved later.
- **Label.** Only when the edge has a label: one child cell with style `edgeLabel`, `relative="1"`, `x=0`, `y=0` (the point at half the route's length, as in the editor) and `offset` = the editor's label centre minus that unrounded midpoint, so the label centre lands where the editor draws it.
- **Data:** `iri` = the predicate IRI (`rdfs:subClassOf` for `subclass`, `rdf:type` for `type`, else the object property), `kind` = the edge kind (`subclass` | `property` | `some` | `only` | `type` | `assertion` | `value`; `value` added by spec 0004 for a drawn hasValue restriction, its `iri` is the restriction's property), `level` = the lowest level at which the editor draws the edge: max(level of source, level of target, the edge's own level if it has one), `source-iri`, `target-iri`.

## Style mapping (FR-12)

Values are taken from the editor's [`src/ui/diagram/style.ts`](../../../src/ui/diagram/style.ts) and [`shapes.tsx`](../../../src/ui/diagram/shapes.tsx). `T3` puts this table into code (`src/drawio/styles.ts`); a unit test checks both against each other and the colours against `style.ts`.

| Editor element | draw.io style |
|----------------|---------------|
| every vertex | `html=0;whiteSpace=nowrap;align=center;verticalAlign=middle;fontSize=13;fontColor=#0f172a;strokeWidth=1.5;` |
| class | `rounded=0;fillColor=#ffffff;strokeColor=#334155;` |
| individual (corner radius 12) | `rounded=1;absoluteArcSize=1;arcSize=24;fillColor=#fef3c7;strokeColor=#92400e;` |
| external (radius 4, dashed 6 4, italic grey text) | `rounded=1;absoluteArcSize=1;arcSize=8;fillColor=#f8fafc;strokeColor=#64748b;dashed=1;dashPattern=6 4;fixDash=1;fontStyle=2;fontColor=#475569;` |
| every connector | `edgeStyle=orthogonalEdgeStyle;rounded=0;html=0;strokeWidth=1.4;strokeColor=#475569;endArrow=open;endFill=0;endSize=8;startArrow=none;` + the exit/entry values above |
| subclass | `strokeColor=#1e293b;endArrow=block;endFill=0;endSize=10;` (hollow triangle) |
| type | `dashed=1;dashPattern=4 3;fixDash=1;` |
| property, some, only, assertion, value (spec 0004) | the common connector style only |
| edge label | `edgeLabel;html=0;fontSize=11;fontColor=#1e3a8a;labelBackgroundColor=#ffffff;align=center;verticalAlign=middle;` |

Notes:
- `absoluteArcSize=1` makes `arcSize` a size in pixels; draw.io's corner radius is half of it (12 → 24, 4 → 8).
- `fixDash=1` keeps the dash lengths in pixels; without it draw.io multiplies them by the stroke width.
- Fonts: draw.io uses its default font family (Helvetica); the editor uses the system UI font. Text widths may differ slightly (spec Q9).
- Later style keys win, so the per-kind keys come after the common ones.

## Checked with the CLI (2026-11-30, v32.7.4)

`/Applications/draw.io.app/Contents/MacOS/draw.io -x -f svg -o out.svg in.drawio`, where `in.drawio` holds only the `<mxGraphModel>` text:
- a bare `<mxGraphModel>` loads and exports (exit code 0);
- an orthogonal route with three waypoints and fixed exit/entry points is drawn exactly through those points, with `edgeStyle=none` and with `edgeStyle=orthogonalEdgeStyle`;
- a straight connector without waypoints and a self-loop are drawn exactly;
- edges listed before their end vertices load;
- labels `has <x> & é` and `A <b>` come out as that text with `html=0`.

The automated check AC-8 (`test/e2e/drawio-cli.spec.ts`) repeats this on the real clipboard content; it is skipped when the draw.io desktop app is not installed at the path above.

## Manual check (AC-17)

Run once per release of this feature, in the reference draw.io desktop app, on macOS, in Chrome (and once in Safari).

1. Start the editor on `data/ontology-acme-analytical-platform/acme-analytical-platform-v2.owl.ttl` (2026-12-05: that file is in git history only since [spec 0015](../../../../../docs/specs/0015-ontology-as-directory/spec.md); use `apps/ontology-diagram-editor/test/fixtures/acme-v2.owl.ttl`, a copy of it, or `data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl`); choose level 4; select nothing; press **Copy for draw.io**.
2. In draw.io: File → New → Blank diagram; press Cmd+V.
3. Check: every shape and connector is selected after the paste and is a native draw.io shape (can be resized, its text edited, its style changed in the Format panel); no image was pasted.
4. Drag one shape: its connectors stay attached and orthogonal.
5. Compare with the editor side by side: same relative positions, sizes, bends and label positions; class / individual / external outlines, fills, dashes and arrow heads as in the table above.
6. Select a shape → Edit Data (Cmd+M): `iri`, `kind`, `level` are shown with the right values. Select a connector → Edit Data: also `source-iri` and `target-iri`.
7. Back in the editor: level 1, Shift-click two shapes that have an edge between them; press Cmd+C with the diagram focused. Paste into a new draw.io diagram: exactly the two shapes and their edge(s).

| Date | Browser | draw.io version | Result | By |
|------|---------|-----------------|--------|----|
| | | | | |
