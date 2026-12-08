// Spec 0007 FR-4, AC-5 (width): box size from the guide's text lines, fonts, padding and minimum width.
import { describe, expect, it } from "vitest";
import type { DiagramNode } from "../../../src/model/index.ts";
import { nodeSize } from "../../../src/autolayout/index.ts";
import { nodeSize as fromGuide } from "../../../src/guide/index.ts";
import { measureText, VARIANT_B } from "../../support/guide.ts";

const n = (extra: Partial<DiagramNode> & Pick<DiagramNode, "kind" | "label">): DiagramNode => ({ key: "k", iri: "k", level: 1, ...extra });

describe("nodeSize (FR-4)", () => {
  it("is owned by design-guide and still exported by auto-layout (plan 0022)", () => {
    expect(nodeSize).toBe(fromGuide);
  });

  it("a short node has the guide's minimum width and height", () => {
    const shape = VARIANT_B.shapes.individual;
    expect(nodeSize(n({ kind: "individual", label: ":x", types: [":T"] }), VARIANT_B, measureText)).toEqual({ w: shape.size.minWidth, h: shape.size.height });
  });

  it("a long name widens the box so every line fits inside its padding", () => {
    const shape = VARIANT_B.shapes.class;
    const label = ":AVeryLongClassNameThatIsWiderThanTheMinimum";
    const { w } = nodeSize(n({ kind: "class", label }), VARIANT_B, measureText);
    const text = measureText(label, shape.text[0]);
    expect(text).toBeGreaterThan(shape.size.minWidth);
    expect(w).toBe(Math.ceil(text + 2 * shape.size.paddingX));
  });

  it("each line is measured in its own font; the second line can decide the width", () => {
    const shape = VARIANT_B.shapes.individual;
    const types = [":FirstTypeWithALongName", ":SecondTypeWithALongName", ":Third"];
    const node = n({ kind: "individual", label: ":x", types });
    const second = measureText(`a ${types.join(", ")}`, shape.text[1]);
    expect(nodeSize(node, VARIANT_B, measureText).w).toBe(Math.ceil(second + 2 * shape.size.paddingX));
    const fonts: number[] = [];
    nodeSize(node, VARIANT_B, (t, f) => (fonts.push(f.size), 0));
    expect(fonts).toEqual([shape.text[0].size, shape.text[1].size]);
  });

  it("an external term is measured on its one line", () => {
    const shape = VARIANT_B.shapes.external;
    expect(nodeSize(n({ kind: "external", label: "foaf:Person" }), VARIANT_B, measureText)).toEqual({ w: shape.size.minWidth, h: shape.size.height });
  });
});
