// Spec 0025 AC-4: after Auto-layout and after a frame or grid change, every route is the one that edge-layouter
// gives for the same boxes, in whole units.
import { layoutEdges } from "@diagram-layout/edge-layouter";
import { describe, expect, it } from "vitest";
import { autoLayout, reframe } from "../../../src/autolayout/index.ts";
import { outlinesOf, ROUTING_ALGORITHM } from "../../../src/layout/index.ts";
import { settleFrames, visibleGraph, type DiagramGraph, type FrameChoices, type Layout, type VisibleGraph } from "../../../src/model/index.ts";
import { largeOntology } from "../../fixtures/generate-large.ts";
import { choicesOf } from "../../support/frames.ts";
import { G, gridOf, gridTtl, individual, VIA, W } from "../../support/grids.ts";
import { measureText, RULES, VARIANT_B } from "../../support/guide.ts";
import { readText } from "../reader/helpers.ts";

const options = { guide: VARIANT_B, measure: measureText };
const visibleOf = (graph: DiagramGraph, choices: FrameChoices = {}, level: 1 | 4 = 1) => visibleGraph(graph, level, settleFrames(graph, choices).choices);

function expectRoutesOfPackage(layout: Layout, graph: VisibleGraph) {
  const outlineOf = outlinesOf(graph, RULES);
  const shapes = Object.entries(layout.nodes).map(([id, box]) => ({ id, ...box, outline: outlineOf(id) }));
  const edges = graph.edges.map(({ key, source, target }) => ({ id: key, source, target }));
  const routes = layoutEdges({ shapes, edges }, { algorithm: ROUTING_ALGORITHM, parallelGap: RULES.laneStep });
  const whole = (points: readonly (readonly number[])[]) => points.map((point) => point.map((v) => Math.round(v) + 0));
  expect(edges.length).toBeGreaterThan(0);
  expect(Object.fromEntries(edges.map(({ id }) => [id, layout.edges[id]!.points]))).toEqual(Object.fromEntries(edges.map(({ id }) => [id, whole(routes[id]!)])));
}

describe("routes are edge-layouter's (AC-4)", () => {
  it("after Auto-layout of the 200-element fixture", async () => {
    const graph = visibleOf(readText(largeOntology().text), {}, 4);
    expectRoutesOfPackage(await autoLayout(graph, options), graph);
  }, 20_000);

  it("after converting a shape to a frame with a member, and to a grid", async () => {
    const P = `${G}P`;
    const ontology = readText(gridTtl(`${VIA}${individual("P")}:P :hosts :W , :c1 .\n`));
    const plain = await autoLayout(visibleOf(ontology), options);
    const framed = visibleOf(ontology, choicesOf(1, { [P]: [W] }));
    expectRoutesOfPackage(reframe(plain, framed, { entered: [W], released: [] }, options), framed);
    const grid = visibleOf(ontology, gridOf(1));
    const entered = [...grid.frames.parent.keys()];
    expectRoutesOfPackage(reframe(plain, grid, { entered, released: [] }, options), grid);
  });
});
