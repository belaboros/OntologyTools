// Spec 0007 FR-7, AC-8: the guide's spacing reaches the ELK options and the router.
import type { ElkNode } from "elkjs/lib/elk-api";
import { describe, expect, it } from "vitest";
import type { DiagramGraph } from "../../../src/model/index.ts";
import { autoLayout, type ElkLike } from "../../../src/autolayout/index.ts";
import { layoutRules, routeBetween } from "../../../src/layout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { measureText, VARIANT_B, WIDE, withGuide } from "../../support/guide.ts";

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

  it("the router uses the lane step from the guide", () => {
    const rules = layoutRules(withGuide({ lines: { lineShape: "orthogonal" } }, WIDE));
    const a = { x: 0, y: 0, w: 150, h: 50 };
    const b = { x: 0, y: 200, w: 150, h: 50 };
    const lane0 = routeBetween(a, b, 0, rules);
    const lane1 = routeBetween(a, b, 1, rules);
    expect(lane1[0]![0] - lane0[0]![0]).toBe(WIDE.spacing.laneStep);
  });
});
