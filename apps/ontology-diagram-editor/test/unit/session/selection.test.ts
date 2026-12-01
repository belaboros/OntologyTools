// Spec 0002 FR-14, FR-17 and the edge case "a selected shape becomes hidden": the session's
// selection holds several shapes, and loses the ones that are no longer visible.
import { describe, expect, it } from "vitest";
import { pruneSelection, reloadSession, select, selectedNodeKeys, showLevel, type Selection } from "../../../src/session/index.ts";
import { EMPTY_FRAME_TREE, type VisibleGraph } from "../../../src/model/index.ts";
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
