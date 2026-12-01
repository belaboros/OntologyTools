// Spec 0006 FR-8 (auto-layout with frames): AC-8. Frames are ELK compound nodes; members lie inside
// with at least the padding, nested frames inside their parent, frames of one depth never overlap.
import { describe, expect, it } from "vitest";
import { visibleGraph, type Box, type Layout, type VisibleGraph } from "../../../src/model/index.ts";
import { autoLayout, type ElkLike } from "../../../src/autolayout/index.ts";
import { reloadLevel } from "../../../src/codec/index.ts";
import { fixtureText, readFixture, readText } from "../reader/helpers.ts";
import { invalidRoutes } from "../layout/helpers.ts";
import { ORTHOGONAL, RULES } from "../../support/guide.ts";

const measure = (text: string) => text.length * 7;

/** Members inside with padding on every side (and the label band at the bottom). */
function insideWithPadding(frame: Box, member: Box): boolean {
  return (
    member.x - frame.x >= RULES.frame.padding &&
    member.y - frame.y >= RULES.frame.padding &&
    frame.x + frame.w - (member.x + member.w) >= RULES.frame.padding &&
    frame.y + frame.h - (member.y + member.h) >= RULES.frame.padding + RULES.frame.labelBand
  );
}

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Checks AC-8 on a layout; returns the problems found. */
export function frameProblems(graph: VisibleGraph, layout: Layout): string[] {
  const problems: string[] = [];
  for (const f of graph.frames.frames) {
    const frame = layout.nodes[f.key];
    if (!frame) {
      problems.push(`no box for frame ${f.key}`);
      continue;
    }
    for (const m of f.members) if (!insideWithPadding(frame, layout.nodes[m]!)) problems.push(`${m} not inside ${f.key}`);
  }
  const frames = graph.frames.frames;
  for (let i = 0; i < frames.length; i++) {
    for (let j = i + 1; j < frames.length; j++) {
      const [a, b] = [frames[i]!, frames[j]!];
      if (a.depth === b.depth && overlaps(layout.nodes[a.key]!, layout.nodes[b.key]!)) problems.push(`${a.key} overlaps ${b.key}`);
    }
  }
  return problems;
}

describe("auto-layout with frames (FR-8, AC-8)", () => {
  const graph = visibleGraph(readFixture("acme-v5.owl.ttl"), 2);

  it("v5 level 2", async () => {
    const layout = await autoLayout(graph, { guide: ORTHOGONAL, measure });
    expect(graph.frames.frames).toHaveLength(2);
    expect(frameProblems(graph, layout)).toEqual([]);
    expect(layout.frames).toEqual(graph.frames.frames.map((f) => f.key).sort());
    expect(invalidRoutes(layout)).toEqual([]);
    for (const n of graph.nodes) expect(layout.nodes[n.key], n.key).toBeDefined();
  });

  it("nested frames lie inside their parent", async () => {
    const node = (key: string) => ({ key, kind: "individual" as const, label: key, iri: key, level: 1 as const });
    const link = (s: string, t: string) => ({ key: `assertion ${s} p ${t}`, kind: "assertion" as const, source: s, target: t, predicate: "p", label: "p", definedBy: s, frameLink: true as const });
    const nested = visibleGraph({ nodes: ["a", "b", "c", "d", "e"].map(node), edges: [link("a", "b"), link("b", "c"), link("b", "d"), { ...link("c", "e"), frameLink: undefined as never, key: "assertion c q e" }] }, 4);
    const layout = await autoLayout(nested, { guide: ORTHOGONAL, measure });
    expect(frameProblems(nested, layout)).toEqual([]);
    expect(invalidRoutes(layout)).toEqual([]);
  });

  it("ELK failure falls back", async () => {
    const failing: ElkLike = {
      layout: (g) => (g.children?.some((c) => c.children?.length) ? Promise.reject(new Error("compound not supported")) : import("elkjs/lib/elk.bundled.js").then(({ default: ELK }) => new ELK().layout(g))),
    };
    const layout = await autoLayout(graph, { guide: ORTHOGONAL, measure, elk: failing });
    expect(frameProblems(graph, layout).filter((p) => p.includes("not inside"))).toEqual([]);
    expect(invalidRoutes(layout)).toEqual([]);
    expect(layout.frames).toEqual(graph.frames.frames.map((f) => f.key).sort());
  });
});

describe("placing new elements with frames (FR-8, AC-8)", () => {
  const ACME = "http://analytical.platform.acme.org#";
  const text = fixtureText("acme-v5.owl.ttl");
  const before = readText(text);

  it("new hasStep fact", async () => {
    const kept = await autoLayout(visibleGraph(before, 2), { guide: ORTHOGONAL, measure });
    const after = readText(`${text}
:X a owl:NamedIndividual , :PromotionStep ; rdfs:label "promotion X"@en ; :level 2 .
:Productionization :hasStep :X .
`);
    const { layout } = reloadLevel(after, 2, kept, { guide: ORTHOGONAL, measure });
    const visible = visibleGraph(after, 2);
    expect(visible.frames.frames.find((f) => f.key === `${ACME}Productionization`)?.members).toContain(`${ACME}X`);
    expect(frameProblems(visible, layout).filter((p) => p.includes("not inside"))).toEqual([]);
    const frameKeys = new Set(visible.frames.frames.map((f) => f.key));
    for (const [key, box] of Object.entries(kept.nodes)) if (!frameKeys.has(key)) expect(layout.nodes[key], key).toEqual(box);
    expect(invalidRoutes(layout)).toEqual([]);
    expect(layout.frames).toEqual(kept.frames);
  });

  it("new frames are fitted around kept members", async () => {
    const flat = visibleGraph({ nodes: before.nodes, edges: before.edges.map(({ frameLink: _f, ...e }) => e) }, 2);
    const kept = await autoLayout(flat, { guide: ORTHOGONAL, measure });
    const { layout } = reloadLevel(before, 2, kept, { guide: ORTHOGONAL, measure });
    const visible = visibleGraph(before, 2);
    expect(frameProblems(visible, layout).filter((p) => p.includes("not inside"))).toEqual([]);
    expect(layout.frames).toEqual([`${ACME}Environment`, `${ACME}Productionization`]);
    expect(invalidRoutes(layout)).toEqual([]);
  });
});

