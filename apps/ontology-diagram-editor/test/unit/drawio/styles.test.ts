// Spec 0003 AC-11 (FR-12): the draw.io style of every node and edge kind, as in the reference table
// (drawio-paste-reference.md "Style mapping"), and its colours equal to the editor's SVG_STYLE.
import { describe, expect, it } from "vitest";
import { EDGE_KINDS, type EdgeKind, type NodeKind } from "../../../src/model/index.ts";
import { EDGE_LABEL_STYLE, edgeStyle, vertexStyle } from "../../../src/drawio/index.ts";
import { EXTERNAL_DASH, NODE_RADIUS, SVG_STYLE } from "../../../src/ui/diagram/style.ts";

/** Parses `a=1;b=2;` into a map; later keys win, as in draw.io. */
function parse(style: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of style.split(";")) {
    if (!part) continue;
    const i = part.indexOf("=");
    if (i < 0) out[part] = "";
    else out[part.slice(0, i)] = part.slice(i + 1);
  }
  return out;
}

/** CSS declarations of one SVG_STYLE rule, by its exact selector. */
function cssRule(selector: string): Record<string, string> {
  const line = SVG_STYLE.split("\n").find((l) => l.startsWith(`${selector} {`));
  if (!line) throw new Error(`no rule ${selector}`);
  const body = line.slice(line.indexOf("{") + 1, line.lastIndexOf("}"));
  return Object.fromEntries(body.split(";").map((d) => d.split(":").map((s) => s.trim())).filter((d) => d.length === 2 && d[0]) as [string, string][]);
}

const COMMON_VERTEX = { html: "0", whiteSpace: "nowrap", align: "center", verticalAlign: "middle", fontSize: "13", strokeWidth: "1.5" };
const VERTEX: Record<NodeKind, Record<string, string>> = {
  class: { ...COMMON_VERTEX, rounded: "0", fillColor: "#ffffff", strokeColor: "#334155", fontColor: "#0f172a" },
  individual: { ...COMMON_VERTEX, rounded: "1", absoluteArcSize: "1", arcSize: "24", fillColor: "#fef3c7", strokeColor: "#92400e", fontColor: "#0f172a" },
  external: { ...COMMON_VERTEX, rounded: "1", absoluteArcSize: "1", arcSize: "8", fillColor: "#f8fafc", strokeColor: "#64748b", dashed: "1", dashPattern: "6 4", fixDash: "1", fontStyle: "2", fontColor: "#475569" },
};
const COMMON_EDGE = { edgeStyle: "orthogonalEdgeStyle", rounded: "0", html: "0", strokeWidth: "1.4", strokeColor: "#475569", endArrow: "open", endFill: "0", endSize: "8", startArrow: "none" };
const EDGE: Record<EdgeKind, Record<string, string>> = {
  subclass: { ...COMMON_EDGE, strokeColor: "#1e293b", endArrow: "block", endFill: "0", endSize: "10" },
  type: { ...COMMON_EDGE, dashed: "1", dashPattern: "4 3", fixDash: "1" },
  property: COMMON_EDGE,
  some: COMMON_EDGE,
  only: COMMON_EDGE,
  assertion: COMMON_EDGE,
  value: COMMON_EDGE,
};
const ENDS = { exitX: 1, exitY: 0.25, entryX: 0.2, entryY: 0 };
const ENDS_STYLE = { exitX: "1", exitY: "0.25", exitPerimeter: "0", entryX: "0.2", entryY: "0", entryPerimeter: "0" };

describe("draw.io styles (AC-11)", () => {
  it("every node kind gets the reference style", () => {
    for (const kind of ["class", "individual", "external"] as const) expect(parse(vertexStyle(kind))).toEqual(VERTEX[kind]);
  });

  it("every edge kind gets the reference style plus its exit and entry points", () => {
    for (const kind of EDGE_KINDS) expect(parse(edgeStyle(kind, ENDS))).toEqual({ ...EDGE[kind], ...ENDS_STYLE });
  });

  it("AC-7: value, some, only connectors have the same style", () => {
    const value = edgeStyle("value", ENDS);
    expect(value).toBe(edgeStyle("some", ENDS));
    expect(value).toBe(edgeStyle("only", ENDS));
  });

  it("edge labels get the reference style", () => {
    expect(parse(EDGE_LABEL_STYLE)).toEqual({ edgeLabel: "", html: "0", fontSize: "11", fontColor: "#1e3a8a", labelBackgroundColor: "#ffffff", align: "center", verticalAlign: "middle" });
  });

  it("colours, dashes and corner radii match the editor's SVG_STYLE", () => {
    const base = cssRule(".node rect");
    expect(parse(vertexStyle("class"))).toMatchObject({ fillColor: base.fill, strokeColor: base.stroke, strokeWidth: base["stroke-width"] });
    for (const kind of ["individual", "external"] as const) {
      const rule = cssRule(`.node-${kind} rect`);
      expect(parse(vertexStyle(kind))).toMatchObject({ fillColor: rule.fill, strokeColor: rule.stroke, arcSize: String(NODE_RADIUS[kind] * 2) });
    }
    expect(parse(vertexStyle("external")).dashPattern).toBe(EXTERNAL_DASH);
    expect(cssRule(".node text").fill).toBe(parse(vertexStyle("class")).fontColor);
    expect(cssRule(".node-external text").fill).toBe(parse(vertexStyle("external")).fontColor);
    const route = cssRule(".edge path.route");
    expect(parse(edgeStyle("property", ENDS))).toMatchObject({ strokeColor: route.stroke, strokeWidth: route["stroke-width"] });
    expect(parse(edgeStyle("subclass", ENDS)).strokeColor).toBe(cssRule(".edge-subclass path.route").stroke);
    expect(parse(edgeStyle("type", ENDS)).dashPattern).toBe(cssRule(".edge-type path.route")["stroke-dasharray"]);
    const label = cssRule(".edge text.edge-label");
    expect(parse(EDGE_LABEL_STYLE)).toMatchObject({ fontColor: label.fill, labelBackgroundColor: label.stroke });
  });
});
