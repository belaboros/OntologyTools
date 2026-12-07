import { describe, expect, it } from "vitest";
import { edgeKey, type Layout } from "../../../src/model/index.ts";
import { LAYOUT_FORMAT, LAYOUT_VERSION, parseLayout, serializeLayout } from "../../../src/codec/index.ts";

const B = "http://analytical.platform.acme.org#Dashboard";
const A = "http://analytical.platform.acme.org#AIModel";
const R = "http://analytical.platform.acme.org#PlatformResource";
const SUB = "http://www.w3.org/2000/01/rdf-schema#subClassOf";

/** What a file without frame choices defines. */
const NONE = { made: [], members: {} };

const layout: Layout = {
  nodes: { [B]: { x: 40, y: 300, w: 96, h: 32 }, [A]: { x: 200, y: 300, w: 80, h: 32 }, [R]: { x: 100, y: 100, w: 120, h: 32 } },
  edges: {
    [edgeKey("subclass", B, SUB, R)]: { points: [[88, 300], [88, 132]] },
    [edgeKey("subclass", A, SUB, R)]: { label: { dx: 0, dy: -12 }, points: [[240, 300], [240, 200], [160, 200], [160, 132]] },
  },
};

describe("layout file (FR-15, AC-26; v3 per spec 0019 ADR-1012)", () => {
  const text = serializeLayout(layout);

  it("has format, version, IRI keys", () => {
    const json = JSON.parse(text);
    expect(json.format).toBe(LAYOUT_FORMAT);
    expect(json.version).toBe(LAYOUT_VERSION);
    expect(LAYOUT_FORMAT).toBe("ontology-diagram-editor/layout");
    expect(LAYOUT_VERSION).toBe(3);
    expect(json.frames).toEqual({});
    expect(Object.keys(json.nodes)).toEqual([A, B, R]);
    expect(Object.keys(json.edges)).toEqual([edgeKey("subclass", A, SUB, R), edgeKey("subclass", B, SUB, R)]);
  });

  it("keys sorted; serialize twice gives identical bytes", () => {
    expect(Object.keys(JSON.parse(text))).toEqual(["edges", "format", "frames", "nodes", "version"]);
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
    expect(parseLayout(text)).toEqual({ ok: true, layout, frames: NONE });
  });

  it("reports invalid JSON, an unknown format or version, and a bad shape", () => {
    expect(parseLayout("{ nope")).toMatchObject({ ok: false, problem: expect.stringMatching(/not valid JSON/) });
    expect(parseLayout(JSON.stringify({ format: "other", version: 1, nodes: {}, edges: {} }))).toMatchObject({ ok: false, problem: expect.stringMatching(/format/) });
    expect(parseLayout(JSON.stringify({ format: LAYOUT_FORMAT, version: 4, nodes: {}, frames: {}, edges: {} }))).toMatchObject({ ok: false, problem: expect.stringMatching(/version 4/) });
    expect(parseLayout(JSON.stringify({ format: LAYOUT_FORMAT, version: 1, nodes: { a: { x: "1" } }, edges: {} }))).toMatchObject({ ok: false });
    expect(parseLayout(JSON.stringify({ format: LAYOUT_FORMAT, version: 1, nodes: {}, edges: { e: { points: [[1, 2]] } } }))).toMatchObject({ ok: false });
    expect(parseLayout("[]")).toMatchObject({ ok: false });
  });
});

describe("layout file v3 with frame choices (spec 0019 FR-11, AC-11)", () => {
  const F = "http://analytical.platform.acme.org#Productionization";
  const G = "http://analytical.platform.acme.org#Environment";
  const box = { x: 0, y: 0, w: 400, h: 200 };
  const withFrames: Layout = { ...layout, nodes: { ...layout.nodes, [F]: box, [G]: box }, frames: [G, F] };
  const choices = { made: [F], members: { [F]: [A, B], [G]: [R] } };
  const base = { format: LAYOUT_FORMAT, version: 3, nodes: {}, edges: {} };

  it("v3 round trip: a frame made here, and an inherited one with an added member", () => {
    const text = serializeLayout(withFrames, choices);
    const json = JSON.parse(text);
    expect(json.version).toBe(3);
    expect(json.frames).toEqual({ [G]: { ...box, members: [R] }, [F]: { ...box, made: true, members: [A, B] } });
    expect(Object.keys(json.nodes)).toEqual([A, B, R]);
    const parsed = parseLayout(text);
    expect(parsed).toEqual({ ok: true, layout: withFrames, frames: choices });
    expect(parsed.ok && serializeLayout(parsed.layout, parsed.frames)).toBe(text);
  });

  it("one line per member, sorted; made and members are left out when there is nothing to say", () => {
    const text = serializeLayout(withFrames, { made: [F], members: { [F]: [B, A] } });
    expect(text).toBe(serializeLayout(withFrames, { made: [F], members: { [F]: [A, B] } }));
    expect(text).toContain(`"made": true,\n      "members": [\n        "${A}",\n        "${B}"\n      ],\n      "w": 400`);
    expect(JSON.parse(text).frames[G]).toEqual(box);
  });

  it("v1 and v2 read without frames made; frame boxes of v2 stay frame boxes", () => {
    const v1 = JSON.stringify({ ...base, version: 1, nodes: layout.nodes, edges: layout.edges });
    expect(parseLayout(v1)).toEqual({ ok: true, layout, frames: NONE });
    const v2 = JSON.stringify({ ...base, version: 2, nodes: layout.nodes, edges: layout.edges, frames: { [F]: { ...box, made: true, members: [A] } } });
    expect(parseLayout(v2)).toEqual({ ok: true, layout: { ...layout, nodes: { ...layout.nodes, [F]: box }, frames: [F] }, frames: NONE });
  });

  it("unknown version 4 is reported", () => {
    expect(parseLayout(JSON.stringify({ ...base, version: 4, frames: {} }))).toEqual({ ok: false, problem: "The layout file has an unknown version 4." });
  });

  it.each([2, 3])("v%i needs a valid frames object, and a key in both nodes and frames is invalid", (version) => {
    const file = { ...base, version };
    expect(parseLayout(JSON.stringify(file))).toMatchObject({ ok: false });
    expect(parseLayout(JSON.stringify({ ...file, frames: { a: { x: 1 } } }))).toMatchObject({ ok: false });
    expect(parseLayout(JSON.stringify({ ...file, nodes: { a: box }, frames: { a: box } }))).toMatchObject({ ok: false });
  });

  it("invalid made or members are reported", () => {
    for (const bad of [{ made: "yes" }, { members: "x" }, { members: [1] }]) {
      expect(parseLayout(JSON.stringify({ ...base, frames: { a: { ...box, ...bad } } })), JSON.stringify(bad)).toMatchObject({ ok: false });
    }
  });
});
