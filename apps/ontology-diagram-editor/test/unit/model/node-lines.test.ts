// Spec 0007 FR-4: the one or two text lines of a node.
import { describe, expect, it } from "vitest";
import { nodeLines, type DiagramNode } from "../../../src/model/index.ts";

const base = { key: "k", iri: "k", level: 1 } as const;
const n = (extra: Partial<DiagramNode> & Pick<DiagramNode, "kind" | "label">): DiagramNode => ({ ...base, ...extra });

describe("nodeLines (FR-4)", () => {
  it("individual: name and `a <types>`, joined with `, `", () => {
    expect(nodeLines(n({ kind: "individual", label: ":LAB_to_DEV", types: [":PromotionStep"] }))).toEqual([":LAB_to_DEV", "a :PromotionStep"]);
    expect(nodeLines(n({ kind: "individual", label: ":x", types: [":A", ":B"] }))).toEqual([":x", "a :A, :B"]);
  });

  it("individual without a named type: `individual`", () => {
    expect(nodeLines(n({ kind: "individual", label: ":x" }))).toEqual([":x", "individual"]);
  });

  it("class: name and `⊑ <superclasses>`, or `class`", () => {
    expect(nodeLines(n({ kind: "class", label: ":TDS", superclasses: [":PlatformResource"] }))).toEqual([":TDS", "⊑ :PlatformResource"]);
    expect(nodeLines(n({ kind: "class", label: ":C", superclasses: [":A", ":B"] }))).toEqual([":C", "⊑ :A, :B"]);
    expect(nodeLines(n({ kind: "class", label: ":Status" }))).toEqual([":Status", "class"]);
  });

  it("external term: one line", () => {
    expect(nodeLines(n({ kind: "external", label: "foaf:Person" }))).toEqual(["foaf:Person"]);
  });
});
