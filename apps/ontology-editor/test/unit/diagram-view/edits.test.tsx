// @vitest-environment jsdom
// Spec 0025 AC-2, AC-3: the committed ontologies are drawn as their layouts say, and what a user does in the canvas
// arrives as one edit of the layout, in whole units.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { currentLayout, openSession, showLevel, visibleAt, type Level, type LevelFiles } from "../../../src/session/index.ts";
import type { Layout, VisibleGraph } from "../../../src/model/index.ts";
import { DiagramView, type DiagramSelection } from "../../../src/ui/diagram/index.ts";
import { arrowOf, drag, idsOf, outlineOf, pathThrough, routeOf, shapeOf } from "../../support/canvas.ts";
import { invalidRoutes } from "../../support/edits.ts";
import { measureText, VARIANT_B } from "../../support/guide.ts";

const DATA = join(import.meta.dirname, "../../../../../data");
const FILE = "ontology.owl.ttl";
const LEVELS: Level[] = [1, 2, 3, 4];
const options = { guide: VARIANT_B, measure: measureText };
const ontologies = readdirSync(DATA).filter((dir) => existsSync(join(DATA, dir, `${FILE}.L1.json`)));

afterEach(cleanup);

async function open(dir: string, level: Level): Promise<{ graph: VisibleGraph; layout: Layout }> {
  const read = (name: string) => readFileSync(join(DATA, dir, name), "utf8");
  const files: LevelFiles = Object.fromEntries(LEVELS.map((l) => [l, read(`${FILE}.L${l}.json`)]));
  const s = await showLevel(await openSession({ path: FILE, text: read(FILE), files }, options), level, options);
  return { graph: visibleAt(s), layout: currentLayout(s) };
}

describe.each(ontologies)("%s", (dir) => {
  it.each(LEVELS)("level %i: every shape and arrow once, at its place in the guide's colours (AC-2)", async (level) => {
    const { graph, layout } = await open(dir, level);
    const { container } = render(<DiagramView {...options} graph={graph} layout={layout} onSelect={vi.fn()} onEdit={vi.fn()} />);
    expect(idsOf(container.querySelectorAll("g.shape")).sort()).toEqual(graph.nodes.map((n) => n.key).sort());
    expect(idsOf(container.querySelectorAll("g.edge")).sort()).toEqual(graph.edges.map((e) => e.key).sort());
    for (const { key, kind } of graph.nodes) {
      const [box, outline] = [layout.nodes[key]!, outlineOf(container, key)];
      expect(["x", "y", "width", "height"].map((name) => Number(outline.getAttribute(name))), key).toEqual([box.x, box.y, box.w, box.h]);
      if (shapeOf(container, key)!.getAttribute("class") === "shape shape") expect(outline.getAttribute("fill"), key).toBe(VARIANT_B.shapes[kind].fill);
    }
    for (const { key } of graph.edges) expect(routeOf(container, key).getAttribute("d"), key).toBe(pathThrough(layout.edges[key]!.points));
  });
});

describe("edits in the canvas (AC-3)", () => {
  async function canvas(selected?: (graph: VisibleGraph) => DiagramSelection) {
    const { graph, layout } = await open("ontology-acme-analytical-platform-v4.0", 2);
    const onEdit = vi.fn<(edit: (layout: Layout) => Layout) => void>();
    const { container } = render(<DiagramView {...options} graph={graph} layout={layout} selection={selected?.(graph)} onSelect={vi.fn()} onEdit={onEdit} />);
    /** The layout after the only edit; Alt switches snapping off. */
    const edited = () => {
      expect(onEdit).toHaveBeenCalledTimes(1);
      return onEdit.mock.calls[0]![0](layout);
    };
    return { container, graph, layout, edited, onEdit };
  }
  const nodes = (...keys: string[]): DiagramSelection => ({ kind: "nodes", keys });
  const freely = { altKey: true };
  const frameOf = (graph: VisibleGraph) => graph.frames.frames.find((f) => !f.grid)!;
  const freeShapes = (graph: VisibleGraph) => graph.nodes.map((n) => n.key).filter((key) => !graph.frames.parent.has(key) && !graph.frames.frames.some((f) => f.key === key));

  it("a dragged shape moves alone, and its arrows follow", async () => {
    const { container, graph, layout, edited } = await canvas();
    const key = freeShapes(graph).find((k) => graph.edges.some((e) => e.source === k))!;
    drag(shapeOf(container, key)!, 33, 21, freely);
    const after = edited();
    const { x, y } = layout.nodes[key]!;
    expect(after.nodes).toEqual({ ...layout.nodes, [key]: { ...layout.nodes[key]!, x: x + 33, y: y + 21 } });
    expect(invalidRoutes(after)).toEqual([]);
    for (const e of graph.edges) if (e.source !== key && e.target !== key) expect(after.edges[e.key]).toBe(layout.edges[e.key]);
  });

  it("a multiple selection moves together", async () => {
    let keys: string[] = [];
    const { container, layout, edited } = await canvas((graph) => {
      keys = freeShapes(graph).slice(0, 2);
      return nodes(...keys);
    });
    drag(shapeOf(container, keys[1]!)!, -40, 17, freely);
    const after = edited();
    for (const key of keys) expect(after.nodes[key]).toMatchObject({ x: layout.nodes[key]!.x - 40, y: layout.nodes[key]!.y + 17 });
  });

  it("a frame moves with its members, and grows at a handle", async () => {
    const { container, graph, layout, edited } = await canvas();
    const { key, members } = frameOf(graph);
    drag(shapeOf(container, key)!, 50, 50, freely);
    const after = edited();
    for (const k of [key, ...members]) expect(after.nodes[k]).toMatchObject({ x: layout.nodes[k]!.x + 50, y: layout.nodes[k]!.y + 50 });
    cleanup();
    const sized = await canvas((g) => nodes(frameOf(g).key));
    drag(sized.container.querySelector('.resize-handle[data-handle="se"]')!, 30, 45, freely);
    const { w, h } = layout.nodes[key]!;
    expect(sized.edited().nodes).toEqual({ ...layout.nodes, [key]: { ...layout.nodes[key]!, w: w + 30, h: h + 45 } });
  });

  it("a label moves alone, and an end is placed on the outline", async () => {
    const { container, graph, layout, edited } = await canvas();
    const { key } = graph.edges.find((e) => e.label)!;
    drag(arrowOf(container, key).querySelector(".edge-label")!, 12, -9);
    const { dx, dy } = layout.edges[key]!.label!;
    expect(edited()).toEqual({ ...layout, edges: { ...layout.edges, [key]: { ...layout.edges[key]!, label: { dx: dx + 12, dy: dy - 9 } } } });
    cleanup();
    const ends = await canvas(() => ({ kind: "edge", key }));
    drag(ends.container.querySelector('.end-handle[data-end="source"]')!, 15, 15);
    const after = ends.edited();
    expect(after.edges[key]!.placed?.source).toBeDefined();
    expect(after.edges[key]!.placed?.target).toBeUndefined();
    expect(invalidRoutes(after)).toEqual([]);
  });

  it("a press without a drag edits nothing", async () => {
    const { container, graph, onEdit } = await canvas();
    drag(shapeOf(container, freeShapes(graph)[0]!)!, 0, 0);
    expect(onEdit).not.toHaveBeenCalled();
  });
});
