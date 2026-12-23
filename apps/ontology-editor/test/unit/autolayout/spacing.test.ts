// Spec 0007 FR-7, AC-8: the guide's spacing reaches the ELK options and the router.
import type { ElkNode } from "elkjs/lib/elk-api";
import { describe, expect, it } from "vitest";
import type { DiagramGraph } from "../../../src/model/index.ts";
import { autoLayout, type ElkLike } from "../../../src/autolayout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { measureText, VARIANT_B, WIDE } from "../../support/guide.ts";

const ttl = `@prefix : <http://x#> . @prefix owl: <http://www.w3.org/2002/07/owl#> . @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:A a owl:Class . :B a owl:Class ; rdfs:subClassOf :A .`;

function graph(): DiagramGraph {
  const r = readOntology(ttl);
  if (!r.ok) throw new Error(r.error.message);
  return r.graph;
}

/** An ELK stand-in that records the root options and places every child in a row. */
function recordingElk(seen: Record<string, string>[]): ElkLike {
  return {
    layout: (g: ElkNode) => {
      seen.push(g.layoutOptions ?? {});
      return Promise.resolve({ ...g, children: (g.children ?? []).map((c, i) => ({ ...c, x: i * 300, y: 0 })), edges: [] });
    },
  };
}

describe("spacing from the guide (AC-8)", () => {
  it("node spacing and layer spacing reach the auto-layout options", async () => {
    const seen: Record<string, string>[] = [];
    await autoLayout(graph(), { guide: WIDE, measure: measureText, elk: recordingElk(seen) });
    expect(seen[0]!["elk.spacing.nodeNode"]).toBe(String(WIDE.spacing.nodeNode));
    expect(seen[0]!["elk.layered.spacing.nodeNodeBetweenLayers"]).toBe(String(WIDE.spacing.betweenLayers));
    expect(seen[0]!["elk.spacing.edgeNode"]).toBe(String(WIDE.spacing.edgeNode));
    expect(seen[0]!["elk.spacing.edgeEdge"]).toBe(String(WIDE.spacing.edgeEdge));
    expect(WIDE.spacing.nodeNode).not.toBe(VARIANT_B.spacing.nodeNode);
  });

  it("parallel arrows are one lane step of the guide apart", async () => {
    const [a, b] = graph().nodes.map((n) => n.key) as [string, string];
    const edges = ["p", "q"].map((p) => ({ ...graph().edges[0]!, key: `property ${a} ${p} ${b}`, source: a, target: b }));
    const layout = await autoLayout({ nodes: graph().nodes, edges }, { guide: WIDE, measure: measureText });
    const [first, second] = edges.map(({ key }) => layout.edges[key]!.points[0]!) as [[number, number], [number, number]];
    expect(Math.hypot(first[0] - second[0], first[1] - second[1])).toBeCloseTo(WIDE.spacing.laneStep, 0);
  });
});
