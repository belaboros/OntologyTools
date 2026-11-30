import { describe, expect, it } from "vitest";
import { edgeKey, type Layout } from "../../../src/model/index.ts";
import { LAYOUT_FORMAT, LAYOUT_VERSION, parseLayout, serializeLayout } from "../../../src/codec/index.ts";

const B = "http://analytical.platform.acme.org#Dashboard";
const A = "http://analytical.platform.acme.org#AIModel";
const R = "http://analytical.platform.acme.org#PlatformResource";
const SUB = "http://www.w3.org/2000/01/rdf-schema#subClassOf";

const layout: Layout = {
  nodes: { [B]: { x: 40, y: 300, w: 96, h: 32 }, [A]: { x: 200, y: 300, w: 80, h: 32 }, [R]: { x: 100, y: 100, w: 120, h: 32 } },
  edges: {
    [edgeKey("subclass", B, SUB, R)]: { points: [[88, 300], [88, 132]] },
    [edgeKey("subclass", A, SUB, R)]: { label: { dx: 0, dy: -12 }, points: [[240, 300], [240, 200], [160, 200], [160, 132]] },
  },
};

describe("layout file v1 (FR-15, AC-26)", () => {
  const text = serializeLayout(layout);

  it("has format, version, IRI keys", () => {
    const json = JSON.parse(text);
    expect(json.format).toBe(LAYOUT_FORMAT);
    expect(json.version).toBe(LAYOUT_VERSION);
    expect(LAYOUT_FORMAT).toBe("ontology-diagram-editor/layout");
    expect(LAYOUT_VERSION).toBe(1);
    expect(Object.keys(json.nodes)).toEqual([A, B, R]);
    expect(Object.keys(json.edges)).toEqual([edgeKey("subclass", A, SUB, R), edgeKey("subclass", B, SUB, R)]);
  });

  it("keys sorted; serialize twice gives identical bytes", () => {
    expect(Object.keys(JSON.parse(text))).toEqual(["edges", "format", "nodes", "version"]);
    expect(text).toContain('"h": 32,\n      "w": 96,\n      "x": 40,\n      "y": 300');
    expect(serializeLayout(structuredClone(layout))).toBe(text);
    const reordered: Layout = { nodes: Object.fromEntries(Object.entries(layout.nodes).reverse()), edges: Object.fromEntries(Object.entries(layout.edges).reverse()) };
    expect(serializeLayout(reordered)).toBe(text);
  });

  it("2-space indent, points inline, trailing newline", () => {
    expect(text.startsWith('{\n  "edges": {\n')).toBe(true);
    expect(text).toContain('"points": [[240, 300], [240, 200], [160, 200], [160, 132]]');
    expect(text.endsWith("}\n")).toBe(true);
  });

  it("writes integer coordinates", () => {
    const fractional: Layout = { nodes: { [A]: { x: 1.4, y: 2.6, w: 80, h: 32 } }, edges: {} };
    expect(JSON.parse(serializeLayout(fractional)).nodes[A]).toEqual({ h: 32, w: 80, x: 1, y: 3 });
  });

  it("parses back what it wrote", () => {
    expect(parseLayout(text)).toEqual({ ok: true, layout });
  });

  it("reports invalid JSON, an unknown format or version, and a bad shape", () => {
    expect(parseLayout("{ nope")).toMatchObject({ ok: false, problem: expect.stringMatching(/not valid JSON/) });
    expect(parseLayout(JSON.stringify({ format: "other", version: 1, nodes: {}, edges: {} }))).toMatchObject({ ok: false, problem: expect.stringMatching(/format/) });
    expect(parseLayout(JSON.stringify({ format: LAYOUT_FORMAT, version: 2, nodes: {}, edges: {} }))).toMatchObject({ ok: false, problem: expect.stringMatching(/version 2/) });
    expect(parseLayout(JSON.stringify({ format: LAYOUT_FORMAT, version: 1, nodes: { a: { x: "1" } }, edges: {} }))).toMatchObject({ ok: false });
    expect(parseLayout(JSON.stringify({ format: LAYOUT_FORMAT, version: 1, nodes: {}, edges: { e: { points: [[1, 2]] } } }))).toMatchObject({ ok: false });
    expect(parseLayout("[]")).toMatchObject({ ok: false });
  });
});
