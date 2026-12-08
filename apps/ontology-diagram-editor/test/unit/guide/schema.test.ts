// Spec 0007 FR-1, FR-2, FR-5: the design guide schema and the browser-safe helpers of design-guide.
import { describe, expect, it } from "vitest";
import { edgeLook, fontCss, frameLook, strokeOf, type DesignGuide } from "../../../src/guide/index.ts";
import { guideSchema } from "../../../src/guide/schema.ts";
import { font, minimalGuide } from "./helpers.ts";

function issuePaths(value: unknown): string[] {
  const result = guideSchema.safeParse(value);
  return result.success ? [] : result.error.issues.map((i) => i.path.join("."));
}

describe("guideSchema", () => {
  it("accepts a complete guide", () => {
    expect(guideSchema.safeParse(minimalGuide()).success).toBe(true);
  });

  it("rejects a colour that is not #rgb or #rrggbb, naming the value", () => {
    const g = minimalGuide() as { shapes: { class: { fill: string } } };
    g.shapes.class.fill = "teal";
    const result = guideSchema.safeParse(g);
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]!.path.join(".")).toBe("shapes.class.fill");
    expect(result.error!.issues[0]!.message).toBe('"teal" is not a colour (#rgb or #rrggbb)');
  });

  it("rejects a negative width and a zero size", () => {
    const g = minimalGuide() as { lines: { width: number }; spacing: { grid: number } };
    g.lines.width = -1;
    g.spacing.grid = 0;
    expect(issuePaths(g)).toEqual(["lines.width", "spacing.grid"]);
  });

  it("rejects unknown keys and missing keys", () => {
    const g = minimalGuide() as { shapes: { class: Record<string, unknown> } };
    g.shapes.class["fil"] = "#fff";
    delete g.shapes.class["fill"];
    const paths = issuePaths(g);
    expect(paths).toContain("shapes.class.fill");
    expect(paths).toContain("shapes.class");
  });

  it("fixes the number of text lines per kind", () => {
    const g = minimalGuide() as { shapes: { external: { text: unknown[] }; individual: { text: unknown[] } } };
    g.shapes.external.text.push(font(11));
    g.shapes.individual.text.pop();
    expect(issuePaths(g)).toEqual(["shapes.individual.text", "shapes.external.text"]);
  });

  it("checks enums: outline kind, arrowhead, line shape, label position", () => {
    const g = minimalGuide() as {
      lines: { lineShape: string; kinds: { property: { arrowhead: string } } };
      shapes: { frame: { label: { position: string } } };
    };
    g.lines.lineShape = "curved";
    g.lines.kinds.property.arrowhead = "diamond";
    g.shapes.frame.label.position = "middle";
    expect(issuePaths(g).sort()).toEqual(["lines.kinds.property.arrowhead", "lines.lineShape", "shapes.frame.label.position"]);
  });

  it("accepts `none` or a list of positive numbers as a dash, nothing else", () => {
    const g = minimalGuide() as { lines: { kinds: { type: { dash: string }; value: { dash: string } } } };
    g.lines.kinds.type.dash = "4 3 1.5";
    expect(issuePaths(g)).toEqual([]);
    g.lines.kinds.value.dash = "dotted";
    expect(issuePaths(g)).toEqual(["lines.kinds.value.dash"]);
  });

  it("AC-4 shapes.grid is required and checked (spec 0021)", () => {
    const g = minimalGuide() as { shapes: { grid?: { row: { fillOpacity: number }; dot: { radius: number }; gap: number; column: Record<string, unknown> } } };
    const grid = g.shapes.grid!;
    grid.row.fillOpacity = 1.5;
    grid.dot.radius = 0;
    grid.gap = -1;
    delete grid.column["text"];
    expect(issuePaths(g).sort()).toEqual(["shapes.grid.column.text", "shapes.grid.dot.radius", "shapes.grid.gap", "shapes.grid.row.fillOpacity"]);
    delete g.shapes.grid;
    expect(issuePaths(g)).toEqual(["shapes.grid"]);
  });

  it("shapes.grid.heading is required and checked (spec 0022 AC-2)", () => {
    const g = minimalGuide() as { shapes: { grid: { heading?: { paddingY: number; gap: number } } } };
    g.shapes.grid.heading = { paddingY: -1, gap: 0 };
    expect(issuePaths(g)).toEqual(["shapes.grid.heading.paddingY"]);
    g.shapes.grid.heading = { paddingY: 0, gap: -1 };
    expect(issuePaths(g)).toEqual(["shapes.grid.heading.gap"]);
    delete g.shapes.grid.heading;
    expect(issuePaths(g)).toEqual(["shapes.grid.heading"]);
  });

  it("requires version 1", () => {
    expect(issuePaths({ ...minimalGuide(), version: 2 })).toEqual(["version"]);
  });
});

describe("guide helpers", () => {
  const guide = guideSchema.parse(minimalGuide()) as DesignGuide;

  it("fontCss gives a CSS font shorthand", () => {
    expect(fontCss(guide.shapes.class.text[0])).toBe("600 13px Menlo, monospace");
  });

  it("strokeOf gives the line colour of a shape kind", () => {
    expect(strokeOf(guide, "individual")).toBe("#0e7490");
    expect(strokeOf(guide, "class")).toBe("#8a94a3");
    expect(strokeOf(guide, "individual-frame")).toBe("#0e7490");
    expect(strokeOf(guide, "class-frame")).toBe("#8a94a3");
    expect(strokeOf(guide, "column")).toBe("#0e7490");
    expect(strokeOf(guide, "row")).toBe("#0e7490");
  });

  it("frameLook gives a frame the colours of its owner's kind and the shared outline and fonts", () => {
    expect(frameLook(guide, "class")).toMatchObject({ fill: "#f6f7f9", stroke: { color: "#8a94a3" }, text: [{ size: 13, color: "#5a6574" }, { size: 11, color: "#5a6574" }] });
    expect(frameLook(guide, "individual")).toMatchObject({ fill: "#f2fafc", stroke: { color: "#0e7490" }, text: [{ color: "#0e7490" }, { color: "#5a6574" }] });
    expect(frameLook(guide, "individual").outline).toEqual(guide.shapes.frame.outline);
  });

  it("edgeLook takes the source shape's colour and the edge kind's arrowhead and dash", () => {
    expect(edgeLook(guide, "type", "individual")).toEqual({
      color: "#0e7490",
      width: 1.6,
      dash: "4 3",
      arrowhead: "triangle",
      arrowSize: 9,
    });
    expect(edgeLook(guide, "subclass", "class")).toMatchObject({ color: "#8a94a3", arrowhead: "hollow-triangle", dash: "none" });
  });
});
