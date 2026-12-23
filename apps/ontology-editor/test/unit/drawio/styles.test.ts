// @vitest-environment jsdom
// Spec 0003 AC-11 (FR-12) as changed by spec 0007 FR-9: the draw.io style of every node and edge kind
// is built from the design guide. One test per row of plan 0007's "draw.io mapping" table.
import { describe, expect, it } from "vitest";
import { edgeLook } from "../../../src/guide/index.ts";
import { EDGE_KINDS } from "../../../src/model/index.ts";
import { cellValue, edgeLabelStyle, edgeStyle, frameStyle, vertexStyle } from "../../../src/drawio/index.ts";
import { VARIANT_B, withGuide } from "../../support/guide.ts";
import { styleMap as parse } from "./helpers.ts";

const ENDS = { exitX: 1, exitY: 0.25, entryX: 0.2, entryY: 0 };
const ENDS_STYLE = { exitX: "1", exitY: "0.25", exitPerimeter: "0", entryX: "0.2", entryY: "0", entryPerimeter: "0" };
const g = VARIANT_B;

describe("draw.io mapping (plan 0007)", () => {
  it("outline rect with radius r: rounded=1;absoluteArcSize=1;arcSize=2r (rounded=0 for r = 0)", () => {
    expect(parse(vertexStyle(g, "class", 2, 50))).toMatchObject({ rounded: "1", absoluteArcSize: "1", arcSize: "4" });
    const square = withGuide({ shapes: { class: { outline: { kind: "rect", cornerRadius: 0 } } } });
    const style = parse(vertexStyle(square, "class", 2, 50));
    expect(style.rounded).toBe("0");
    expect(style.arcSize).toBeUndefined();
  });

  it("outline pill: rounded=1;absoluteArcSize=1;arcSize=<height>", () => {
    expect(parse(vertexStyle(g, "individual", 2, 50))).toMatchObject({ rounded: "1", absoluteArcSize: "1", arcSize: "50" });
    expect(parse(vertexStyle(g, "individual", 2, 64)).arcSize).toBe("64");
  });

  it("fill, stroke colour and width: fillColor, strokeColor, strokeWidth", () => {
    for (const kind of ["class", "individual", "external"] as const) {
      const s = g.shapes[kind];
      expect(parse(vertexStyle(g, kind, kind === "external" ? 1 : 2, 50)), kind).toMatchObject({ fillColor: s.fill, strokeColor: s.stroke.color, strokeWidth: String(s.stroke.width) });
    }
  });

  it("dash: dashed=1;dashPattern=<dash>;fixDash=1, none: dashed=0", () => {
    expect(parse(vertexStyle(g, "external", 1, 50))).toMatchObject({ dashed: "1", dashPattern: g.shapes.external.stroke.dash, fixDash: "1" });
    expect(parse(vertexStyle(g, "class", 2, 50)).dashed).toBe("0");
    const type = edgeLook(g, "type", "individual");
    expect(parse(edgeStyle(type, ENDS))).toMatchObject({ dashed: "1", dashPattern: "4 3", fixDash: "1" });
    expect(parse(edgeStyle(edgeLook(g, "property", "class"), ENDS)).dashed).toBe("0");
  });

  it("a bend radius: rounded=1;arcSize=2r, else rounded=0 (spec 0030 AC-8)", () => {
    const look = edgeLook(g, "property", "class");
    expect(parse(edgeStyle(look, ENDS, 8))).toMatchObject({ rounded: "1", arcSize: "16" });
    expect(parse(edgeStyle(look, ENDS)).rounded).toBe("0");
    expect(parse(edgeStyle(look, ENDS)).arcSize).toBeUndefined();
  });

  it("two text lines: html=1 and a value of two spans in their fonts; one line: html=0 with font keys", () => {
    expect(parse(vertexStyle(g, "class", 2, 50)).html).toBe("1");
    const [f1, f2] = g.shapes.individual.text;
    const value = cellValue(["promotion LAB → DEV", "a PromotionStep"], g.shapes.individual.text);
    const doc = new DOMParser().parseFromString(`<div>${value}</div>`, "text/html");
    const spans = [...doc.querySelectorAll("span")];
    expect(spans.map((s) => s.textContent)).toEqual(["promotion LAB → DEV", "a PromotionStep"]);
    expect(doc.querySelectorAll("br")).toHaveLength(1);
    expect(spans[0]!.getAttribute("style")).toBe(`font-family:${f1.family};font-size:${f1.size}px;font-weight:${f1.weight};color:${f1.color}`);
    expect(spans[1]!.getAttribute("style")).toContain(`font-size:${f2.size}px`);
    const e = g.shapes.external.text[0];
    expect(parse(vertexStyle(g, "external", 1, 50))).toMatchObject({ html: "0", fontSize: String(e.size), fontColor: e.color, fontStyle: e.weight >= 600 ? "1" : "0" });
    expect(parse(vertexStyle(g, "external", 1, 50)).fontFamily).toBe(e.family.replace(/"/g, ""));
  });

  it("every label is HTML-escaped in a two-line value", () => {
    const value = cellValue(['<b>&"', "a T"], g.shapes.class.text);
    expect(value).toContain("&lt;b&gt;&amp;&quot;");
    expect(value).not.toContain("<b>");
    expect(cellValue(["only"], g.shapes.external.text)).toBe("only");
  });

  it("arrowheads: triangle, hollow-triangle, open, none", () => {
    const look = (arrowhead: "triangle" | "hollow-triangle" | "open" | "none") => ({ ...edgeLook(g, "property", "class"), arrowhead });
    expect(parse(edgeStyle(look("triangle"), ENDS))).toMatchObject({ endArrow: "block", endFill: "1" });
    expect(parse(edgeStyle(look("hollow-triangle"), ENDS))).toMatchObject({ endArrow: "block", endFill: "0" });
    expect(parse(edgeStyle(look("open"), ENDS))).toMatchObject({ endArrow: "open", endFill: "0" });
    expect(parse(edgeStyle(look("none"), ENDS)).endArrow).toBe("none");
  });

  it("arrowSize and line width: endSize, strokeWidth; the edge in its source's colour", () => {
    for (const kind of EDGE_KINDS) {
      const look = edgeLook(g, kind, "individual");
      expect(parse(edgeStyle(look, ENDS)), kind).toMatchObject({ endSize: String(g.lines.kinds[kind].arrowSize), strokeWidth: String(g.lines.width), strokeColor: g.shapes.individual.stroke.color, ...ENDS_STYLE });
    }
  });

  it("straight lines through the bend points", () => {
    expect(parse(edgeStyle(edgeLook(g, "property", "class"), ENDS)).edgeStyle).toBe("none");
  });

  it("edge label: the label font in the edge colour; halo -> labelBackgroundColor", () => {
    const l = g.lines.label;
    expect(parse(edgeLabelStyle(l, "#0e7490"))).toMatchObject({ edgeLabel: "", html: "0", fontSize: String(l.size), fontColor: "#0e7490", labelBackgroundColor: l.halo.color });
  });

  it("frame label bottom-left / top-left: align=left;verticalAlign=bottom / top, spacingLeft=<inset>", () => {
    const f = g.shapes.frame;
    const c = f.individual;
    expect(parse(frameStyle(g, "individual", 200))).toMatchObject({ container: "1", align: "left", verticalAlign: "bottom", spacingLeft: String(f.label.inset), fillColor: c.fill, strokeColor: c.stroke.color, strokeWidth: String(c.stroke.width), html: "1" });
    expect(parse(frameStyle(g, "class", 200))).toMatchObject({ fillColor: f.class.fill, strokeColor: f.class.stroke.color });
    const top = withGuide({ shapes: { frame: { label: { position: "top-left" } } } });
    expect(parse(frameStyle(top, "class", 200)).verticalAlign).toBe("top");
  });

  it("AC-7 (spec 0003): value, some, only connectors have the same style", () => {
    const style = (kind: "value" | "some" | "only") => edgeStyle(edgeLook(g, kind, "class"), ENDS);
    expect(style("value")).toBe(style("some"));
    expect(style("value")).toBe(style("only"));
  });
});
