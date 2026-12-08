// Spec 0002 FR-14, FR-17 and the edge case "a selected shape becomes hidden": the session's
// selection holds several shapes, and loses the ones that are no longer visible.
import { describe, expect, it } from "vitest";
import { convertGridToShape, crossingLinks, pruneSelection, reloadSession, select, selectedNodeKeys, showLevel, visibleAt, type Selection } from "../../../src/session/index.ts";
import { EMPTY_FRAME_TREE, type VisibleGraph } from "../../../src/model/index.ts";
import { c1, G, gridTtl, r1, r2, VIA, W } from "../../support/grids.ts";
import { options } from "./frame-helpers.ts";
import { makeGrid, openGrid } from "./grid-helpers.ts";
import { NS, acme, measure, opened } from "./helpers.ts";
import { ORTHOGONAL } from "../../support/guide.ts";

const visible: VisibleGraph = {
  nodes: ["a", "b"].map((key) => ({ key, kind: "class", label: key, iri: key, level: 1 })),
  edges: [{ key: "e", kind: "subclass", source: "a", target: "b", predicate: "p", label: "", definedBy: "a" }],
  frames: EMPTY_FRAME_TREE,
};

describe("selection (FR-14, FR-17)", () => {
  it("selectedNodeKeys: the shapes of a nodes selection, nothing otherwise", () => {
    expect(selectedNodeKeys({ kind: "nodes", keys: ["a", "b"] })).toEqual(["a", "b"]);
    expect(selectedNodeKeys({ kind: "edge", key: "e" })).toEqual([]);
    expect(selectedNodeKeys({ kind: "ontology" })).toEqual([]);
    expect(selectedNodeKeys(undefined)).toEqual([]);
  });

  it("pruneSelection keeps visible shapes and edges, drops hidden ones, and empties to none", () => {
    expect(pruneSelection({ kind: "nodes", keys: ["a", "x", "b"] }, visible)).toEqual({ kind: "nodes", keys: ["a", "b"] });
    expect(pruneSelection({ kind: "nodes", keys: ["x"] }, visible)).toBeUndefined();
    expect(pruneSelection({ kind: "edge", key: "e" }, visible)).toEqual({ kind: "edge", key: "e" });
    expect(pruneSelection({ kind: "edge", key: "hidden" }, visible)).toBeUndefined();
    const element: Selection = { kind: "element", key: "anything" };
    expect(pruneSelection(element, visible)).toBe(element);
    expect(pruneSelection({ kind: "ontology" }, visible)).toEqual({ kind: "ontology" });
  });

  it("a level switch drops only the shapes that become hidden", async () => {
    let s = await showLevel(await opened(), 4, { guide: ORTHOGONAL, measure });
    s = select(s, { kind: "nodes", keys: [`${NS}PlatformService`, `${NS}Status`, `${NS}Dashboard`] });
    s = await showLevel(s, 1, { guide: ORTHOGONAL, measure });
    expect(s.selection).toEqual({ kind: "nodes", keys: [`${NS}PlatformService`, `${NS}Dashboard`] });
  });

  it("a reload drops shapes that no longer exist", async () => {
    let s = select(await opened(), { kind: "nodes", keys: [`${NS}PlatformService`, `${NS}Dashboard`] });
    s = await reloadSession(s, acme.replace(/:Dashboard a owl:Class ;[\s\S]*?:status :CONFIRMED \.\n/, ""), { guide: ORTHOGONAL, measure });
    expect(s.selection).toEqual({ kind: "nodes", keys: [`${NS}PlatformService`] });
  });
});

describe("a selected crossing (spec 0021 FR-5)", () => {
  const FACTS = `${VIA}:r1 :via :c1 .\n:c1 :hosts :r1 .\n`;
  const dot = { kind: "crossing" as const, grid: W, column: c1, row: r1 };
  const graphOf = async () => visibleAt(makeGrid(await openGrid(1, FACTS)));

  it("stays while the dot is there", async () => {
    const graph = await graphOf();
    expect(pruneSelection(dot, graph)).toBe(dot);
    expect(pruneSelection({ ...dot, row: r2 }, graph)).toBeUndefined();
    expect(pruneSelection({ ...dot, grid: `${G}X` }, graph)).toBeUndefined();
  });

  it("AC-5 crossingLinks: all links, or the chosen one; a chosen link that is gone is forgotten", async () => {
    const graph = await graphOf();
    const links = crossingLinks(graph, dot);
    expect(links.map((e) => [e.source, e.target]).sort()).toEqual([[c1, r1], [r1, c1]]);
    const link = links[1]!.key;
    expect(crossingLinks(graph, { ...dot, link })).toEqual([links[1]]);
    expect(pruneSelection({ ...dot, link }, graph)).toEqual({ ...dot, link });
    expect(pruneSelection({ ...dot, link: "gone" }, graph)).toEqual(dot);
    expect(crossingLinks(graph, { kind: "nodes", keys: [W] })).toEqual([]);
  });

  it("is dropped when the last link is removed, or the grid is a shape again", async () => {
    const s = select(makeGrid(await openGrid(1, FACTS)), dot);
    expect((await reloadSession(s, gridTtl(`${VIA}:r1 :via :c1 .\n`), options)).selection).toEqual(dot);
    expect((await reloadSession(s, gridTtl(VIA), options)).selection).toBeUndefined();
    expect(convertGridToShape(s, W, options).selection).toBeUndefined();
  });
});
