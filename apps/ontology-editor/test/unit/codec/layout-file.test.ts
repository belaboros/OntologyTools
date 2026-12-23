import { describe, expect, it } from "vitest";
import { edgeKey, type Layout, type LevelFrames, type Point } from "../../../src/model/index.ts";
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

describe("layout file (FR-15, AC-26; v7 per spec 0030 ADR-1022)", () => {
  const text = serializeLayout(layout);

  it("has format, version, IRI keys", () => {
    const json = JSON.parse(text);
    expect(json.format).toBe(LAYOUT_FORMAT);
    expect(json.version).toBe(LAYOUT_VERSION);
    expect(LAYOUT_FORMAT).toBe("ontology-diagram-editor/layout");
    expect(LAYOUT_VERSION).toBe(7);
    expect(json.frames).toEqual({});
    expect(json.grids).toEqual({});
    expect(Object.keys(json.nodes)).toEqual([A, B, R]);
    expect(Object.keys(json.edges)).toEqual([edgeKey("subclass", A, SUB, R), edgeKey("subclass", B, SUB, R)]);
  });

  it("keys sorted; serialize twice gives identical bytes", () => {
    expect(Object.keys(JSON.parse(text))).toEqual(["edges", "format", "frames", "grids", "nodes", "version"]);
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
    expect(parseLayout(JSON.stringify({ format: LAYOUT_FORMAT, version: 8, nodes: {}, frames: {}, grids: {}, edges: {} }))).toMatchObject({ ok: false, problem: expect.stringMatching(/version 8/) });
    expect(parseLayout(JSON.stringify({ format: LAYOUT_FORMAT, version: 1, nodes: { a: { x: "1" } }, edges: {} }))).toMatchObject({ ok: false });
    expect(parseLayout(JSON.stringify({ format: LAYOUT_FORMAT, version: 1, nodes: {}, edges: { e: { points: [[1, 2]] } } }))).toMatchObject({ ok: false });
    expect(parseLayout("[]")).toMatchObject({ ok: false });
  });
});

describe("layout file with frame choices (spec 0019 FR-11, AC-11)", () => {
  const F = "http://analytical.platform.acme.org#Productionization";
  const G = "http://analytical.platform.acme.org#Environment";
  const box = { x: 0, y: 0, w: 400, h: 200 };
  const withFrames: Layout = { ...layout, nodes: { ...layout.nodes, [F]: box, [G]: box }, frames: [G, F] };
  const choices = { made: [F], members: { [F]: [A, B], [G]: [R] } };
  const base = { format: LAYOUT_FORMAT, version: 3, nodes: {}, edges: {} };

  it("round trip: a frame made here, and an inherited one with an added member", () => {
    const text = serializeLayout(withFrames, choices);
    const json = JSON.parse(text);
    expect(json.version).toBe(7);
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

  it("v3 reads its frames and choices; it has no grids, whatever it says", () => {
    const v3 = JSON.stringify({ ...base, nodes: layout.nodes, edges: layout.edges, frames: { [F]: { ...box, made: true, members: [A] } }, grids: { [G]: { ...box, bars: [] } } });
    expect(parseLayout(v3)).toEqual({ ok: true, layout: { ...layout, nodes: { ...layout.nodes, [F]: box }, frames: [F] }, frames: { made: [F], members: { [F]: [A] } } });
  });

  it("unknown version 8 is reported", () => {
    expect(parseLayout(JSON.stringify({ ...base, version: 8, frames: {}, grids: {} }))).toEqual({ ok: false, problem: "The layout file has an unknown version 8." });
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

describe("layout file v4 with grids (spec 0021 FR-15, ADR-1014)", () => {
  const W = "http://x#W";
  const V = "http://x#V";
  const box = { x: 10, y: 20, w: 600, h: 300 };
  const bar = { x: 1, y: 2, w: 3, h: 4 };
  const grids = { [V]: ["http://x#v1"], [W]: ["http://x#c1", "http://x#r1", "http://x#r2"] };
  const choices: LevelFrames = { made: [], members: {}, grids: { [W]: { columns: { class: "http://x#C" }, rows: { class: "http://x#R", order: ["http://x#r2", "http://x#r1"] } } } };
  const stored: Layout = { ...layout, nodes: { ...layout.nodes, [W]: box, [V]: box }, grids };
  const base = { format: LAYOUT_FORMAT, version: 4, nodes: {}, edges: {}, frames: {} };
  const gridFile = (entry: object, more: object = {}) => JSON.stringify({ ...base, grids: { [W]: { ...box, bars: ["a"], ...entry } }, ...more });

  it("v4 round trip: a grid defined here and an inherited one; the bars by name only", () => {
    const text = serializeLayout({ ...stored, nodes: { ...stored.nodes, "http://x#c1": bar, "http://x#r1": bar } }, choices);
    const json = JSON.parse(text);
    expect(json.grids).toEqual({ [V]: { ...box, bars: grids[V] }, [W]: { ...box, bars: grids[W], columns: { class: "http://x#C" }, rows: { class: "http://x#R", order: ["http://x#r2", "http://x#r1"] } } });
    expect(Object.keys(json.nodes)).toEqual([A, B, R]);
    expect(json.frames).toEqual({});
    const parsed = parseLayout(text);
    expect(parsed).toEqual({ ok: true, layout: stored, frames: choices });
    expect(parsed.ok && serializeLayout(parsed.layout, parsed.frames)).toBe(text);
  });

  it("one line per bar, sorted; order as chosen; rank only from the second grid on", () => {
    const text = serializeLayout({ ...stored, grids: { [W]: ["http://x#r2", "http://x#c1"], [V]: [] } }, choices);
    expect(text).toContain(`"bars": [\n        "http://x#c1",\n        "http://x#r2"\n      ],\n      "columns": {\n        "class": "http://x#C"\n      },`);
    expect(text).toContain(`"order": [\n          "http://x#r2",\n          "http://x#r1"\n        ]`);
    const ranked = (rank: number) => serializeLayout(stored, { ...choices, grids: { [W]: { ...choices.grids![W]!, rank } } });
    expect(ranked(1)).toBe(serializeLayout(stored, choices));
    const second = parseLayout(ranked(2));
    expect(second.ok && second.frames.grids![W]!.rank).toBe(2);
  });

  it("needs a valid grids object", () => {
    expect(parseLayout(JSON.stringify(base))).toMatchObject({ ok: false });
    const axis = { class: "http://x#C" };
    const bad = [{ x: "1" }, { bars: "a" }, { bars: [1] }, { columns: axis }, { rows: axis }, { columns: axis, rows: {} }, { columns: axis, rows: { ...axis, order: "r" } }, { columns: axis, rows: axis, rank: 0 }, { columns: axis, rows: axis, rank: 1.5 }];
    for (const entry of bad) expect(parseLayout(gridFile(entry)), JSON.stringify(entry)).toMatchObject({ ok: false });
    expect(parseLayout(gridFile({ columns: axis, rows: axis }))).toMatchObject({ ok: true });
  });

  it("a key in both nodes and grids is invalid; a bar that is also in nodes is a plain shape", () => {
    expect(parseLayout(gridFile({}, { nodes: { [W]: box } }))).toMatchObject({ ok: false });
    expect(parseLayout(gridFile({ bars: ["a", "b"] }, { nodes: { a: bar } }))).toMatchObject({ ok: true, layout: { nodes: { a: bar }, grids: { [W]: ["b"] } } });
  });

  it("the same shape as frame and grid: the box is the frame's, and both choices are read", () => {
    const own = { columns: { class: "http://x#C" }, rows: { class: "http://x#R" } };
    const parsed = parseLayout(gridFile(own, { frames: { [W]: { ...bar, made: true } } }));
    expect(parsed).toEqual({ ok: true, layout: { nodes: { [W]: bar }, edges: {}, frames: [W] }, frames: { made: [W], members: {}, grids: { [W]: own } } });
  });
});

describe("layout file v5 with class shapes (spec 0022 FR-12, ADR-1016)", () => {
  const [W, V, C, D] = ["W", "V", "C", "D"].map((k) => `http://x#${k}`) as [string, string, string, string];
  const box = { x: 10, y: 20, w: 600, h: 300 };
  const axes = { columns: { class: C }, rows: { class: D } };
  const stored: Layout = { nodes: { [W]: box, [V]: box }, edges: {}, grids: { [V]: [], [W]: [C, D, "http://x#c1"] } };
  const choices: LevelFrames = { made: [], members: {}, grids: { [W]: { ...axes, classShapes: true }, [V]: { ...axes, rank: 2 } } };
  const file = (version: number, classShapes: unknown) => JSON.stringify({ format: LAYOUT_FORMAT, version, nodes: {}, edges: {}, frames: {}, grids: { [W]: { ...box, bars: ["a"], ...axes, classShapes } } });

  it("v5 round trip: a grid with class shapes and one with grey text; the classes are listed in `bars`, not in `nodes`", () => {
    const text = serializeLayout({ ...stored, nodes: { ...stored.nodes, [C]: box, [D]: box } }, choices);
    const json = JSON.parse(text);
    expect(json.grids).toEqual({ [V]: { ...box, bars: [], ...axes, rank: 2 }, [W]: { ...box, bars: [C, D, "http://x#c1"], classShapes: true, ...axes } });
    expect(json.nodes).toEqual({});
    const parsed = parseLayout(text);
    expect(parsed).toEqual({ ok: true, layout: stored, frames: choices });
    expect(parsed.ok && serializeLayout(parsed.layout, parsed.frames)).toBe(text);
  });

  it("only the defining level says it", () => {
    expect(JSON.parse(serializeLayout(stored)).grids[W]).toEqual({ ...box, bars: [C, D, "http://x#c1"] });
  });

  it("false is grey text; anything else than a boolean is invalid", () => {
    expect(parseLayout(file(5, true))).toMatchObject({ ok: true, frames: { grids: { [W]: { classShapes: true } } } });
    const off = parseLayout(file(5, false));
    expect(off.ok && off.frames.grids![W]).toEqual(axes);
    for (const bad of ["yes", 1, null]) expect(parseLayout(file(5, bad))).toMatchObject({ ok: false });
  });

  it("AC-4 v4 has grey text, whatever it says", () => {
    for (const value of [true, "yes"]) {
      const parsed = parseLayout(file(4, value));
      expect(parsed.ok && parsed.frames.grids![W]).toEqual(axes);
    }
  });
});

describe("layout file v6 with placed ends (spec 0023 FR-13, ADR-1018)", () => {
  const [both, one, none] = [edgeKey("subclass", A, SUB, R), edgeKey("subclass", B, SUB, R), edgeKey("subclass", A, SUB, B)];
  const points: [number, number][] = [[240, 300], [160, 132]];
  const stored: Layout = {
    nodes: layout.nodes,
    edges: {
      [both]: { points, label: { dx: 0, dy: -12 }, placed: { source: { side: "top", at: 0.5 }, target: { side: "bottom", at: 0.3333 } } },
      [one]: { points, placed: { target: { side: "left", at: 0 } } },
      [none]: { points },
    },
  };
  const file = (version: number, placed: unknown) => JSON.stringify({ format: LAYOUT_FORMAT, version, nodes: {}, frames: {}, grids: {}, edges: { e: { points, placed } } });

  it("AC-13: v6 round trip with identical bytes; only placed ends are listed", () => {
    const text = serializeLayout(stored);
    const { edges } = JSON.parse(text) as { edges: Record<string, object> };
    expect(edges[one]).toEqual({ points, placed: { target: { side: "left", at: 0 } } });
    expect(edges[none]).toEqual({ points });
    const parsed = parseLayout(text);
    expect(parsed).toEqual({ ok: true, layout: stored, frames: NONE });
    expect(parsed.ok && serializeLayout(parsed.layout, parsed.frames)).toBe(text);
  });

  it("AC-14: v1 to v5 have no placed ends, whatever they say", () => {
    for (const version of [1, 2, 3, 4, 5]) {
      for (const placed of [{ source: { side: "top", at: 0.5 } }, "nonsense"]) {
        expect(parseLayout(file(version, placed)), `v${version}`).toEqual({ ok: true, layout: { nodes: {}, edges: { e: { points } } }, frames: NONE });
      }
    }
  });

  it("an invalid placed end makes the file invalid", () => {
    const ends = [null, "top", {}, { side: "top" }, { at: 0.5 }, { side: "middle", at: 0.5 }, { side: "top", at: "0.5" }, { side: "top", at: -0.1 }, { side: "top", at: 1.1 }, { side: "top", at: null }];
    for (const end of ends) {
      for (const placed of [{ source: end }, { source: { side: "top", at: 1 }, target: end }]) expect(parseLayout(file(6, placed)), JSON.stringify(placed)).toMatchObject({ ok: false });
    }
    for (const placed of [null, "source", [1]]) expect(parseLayout(file(6, placed)), JSON.stringify(placed)).toMatchObject({ ok: false });
  });

  it("an empty `placed` is the same as none", () => {
    expect(parseLayout(file(6, {}))).toEqual({ ok: true, layout: { nodes: {}, edges: { e: { points } } }, frames: NONE });
  });

  it("class shapes of grids are still read", () => {
    const grid = { x: 1, y: 2, w: 3, h: 4, bars: ["a"], columns: { class: "C" }, rows: { class: "D" }, classShapes: true };
    const text = JSON.stringify({ format: LAYOUT_FORMAT, version: LAYOUT_VERSION, nodes: {}, frames: {}, edges: {}, grids: { W: grid } });
    expect(parseLayout(text)).toMatchObject({ ok: true, frames: { grids: { W: { classShapes: true } } } });
  });
});

describe("right-angled routes (spec 0030 FR-6, ADR-1022)", () => {
  const points: Point[] = [[0, 0], [0, 50], [90, 50]];
  const file = (version: number, bends: unknown) => JSON.stringify({ format: LAYOUT_FORMAT, version, nodes: {}, frames: {}, grids: {}, edges: { e: { points, bends } } });

  it("AC-6: round trip with identical bytes; a straight route has no `bends`", () => {
    const layout: Layout = { nodes: {}, edges: { a: { points, bends: "rounded" }, b: { points, bends: "sharp", label: { dx: 1, dy: 2 } }, c: { points } } };
    const text = serializeLayout(layout);
    expect((JSON.parse(text) as Layout).edges.c).toEqual({ points });
    const parsed = parseLayout(text);
    expect(parsed).toMatchObject({ ok: true, layout });
    expect(parsed.ok && serializeLayout(parsed.layout, parsed.frames)).toBe(text);
  });

  it("AC-6: v1 to v6 have none, and an unknown value makes a v7 file invalid", () => {
    for (const version of [1, 2, 3, 4, 5, 6]) expect(parseLayout(file(version, "rounded")), `v${version}`).toMatchObject({ ok: true, layout: { edges: { e: { points } } } });
    const parsed = parseLayout(file(6, "rounded"));
    expect(parsed.ok && parsed.layout.edges.e).toEqual({ points });
    for (const bends of [null, "round", true, {}]) expect(parseLayout(file(7, bends)), JSON.stringify(bends)).toMatchObject({ ok: false });
  });
});
