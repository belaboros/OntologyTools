// Plan 0007 T5: the test guides and measurer behave as the other tests assume.
import { describe, expect, it } from "vitest";
import { measureText, ORTHOGONAL, VARIANT_B, WIDE, withGuide } from "../../support/guide.ts";

describe("test guides", () => {
  it("VARIANT_B is straight, ORTHOGONAL is the same guide with orthogonal lines", () => {
    expect(VARIANT_B.lines.lineShape).toBe("straight");
    expect(ORTHOGONAL.lines.lineShape).toBe("orthogonal");
    expect({ ...ORTHOGONAL, name: "", lines: { ...ORTHOGONAL.lines, lineShape: "straight" } }).toEqual({ ...VARIANT_B, name: "" });
  });

  it("WIDE changes the arrowhead size, the line width and the spacing", () => {
    expect(WIDE.lines.kinds.property.arrowSize).not.toBe(VARIANT_B.lines.kinds.property.arrowSize);
    expect(WIDE.lines.width).not.toBe(VARIANT_B.lines.width);
    expect(WIDE.spacing.nodeNode).not.toBe(VARIANT_B.spacing.nodeNode);
  });

  it("withGuide merges key by key and leaves the base alone", () => {
    const g = withGuide({ shapes: { class: { fill: "#000" } }, spacing: { grid: 20 } });
    expect(g.shapes.class.fill).toBe("#000");
    expect(g.shapes.class.stroke).toEqual(VARIANT_B.shapes.class.stroke);
    expect(g.spacing.grid).toBe(20);
    expect(VARIANT_B.shapes.class.fill).toBe("#eef0f3");
  });

  it("measureText depends on the font size", () => {
    expect(measureText("abcde", { size: 10 })).toBe(30);
    expect(measureText("abcde", { size: 20 })).toBe(60);
  });
});
