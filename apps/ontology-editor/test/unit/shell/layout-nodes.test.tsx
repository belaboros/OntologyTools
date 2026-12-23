// @vitest-environment jsdom
// Spec 0030: the split button Layout Nodes with its options, and right-angled arrows of Layout Edges.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BEND_RADIUS, DEFAULT_NODE_LAYOUT, layOutAll, layOutNodes } from "@diagram-layout/diagram-editor";
import { elkLayouter } from "@diagram-layout/diagram-editor/elk";
import ELK from "elkjs/lib/elk.bundled.js";
import { readDocument } from "../../../src/codec/index.ts";
import { layoutRules, rightAngledAlgorithm, wholeRoute } from "../../../src/layout/index.ts";
import { isRightAngled, visibleGraph, type Layout } from "../../../src/model/index.ts";
import { App } from "../../../src/ui/shell/index.ts";
import { CANVAS, idsOf, routeOf } from "../../support/canvas.ts";
import { editorOf } from "../../support/editor.ts";
import { VARIANT_B } from "../../support/guide.ts";
import { FakeServer, acme, button, dragNode, measure, NS, seedLevel, startApp } from "./support.tsx";

const FILE = "acme-v2.owl.ttl.L1.json";
const OPTIONS = "Layout Nodes: options";

beforeEach(() => {
  window.location.hash = "";
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

const routes = (container: Element) => Object.fromEntries(idsOf(container.querySelectorAll("g.edge")).map((id) => [id, routeOf(container, id).getAttribute("d")!]));
const isRounded = (container: Element) => Object.values(routes(container)).some((d) => /[QAC]/.test(d));
const openOptions = () => fireEvent.click(screen.getByRole("button", { name: OPTIONS }));
const option = (group: string, name: string) => [...screen.getByRole("group", { name: group }).querySelectorAll("button")].find((b) => b.textContent === name)!;
const chooseAlgorithm = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name: "Choose the algorithm" }));
  fireEvent.click(screen.getByRole("menuitemradio", { name }));
};
const chosenAlgorithm = () => button(document.body, "Layout Edges").title;

async function seeded(): Promise<FakeServer> {
  const server = new FakeServer();
  await seedLevel(server);
  return server;
}

async function saved(container: Element, server: FakeServer): Promise<Layout> {
  const count = server.saves.length;
  fireEvent.click(button(container, "Save"));
  await waitFor(() => expect(server.saves.length).toBeGreaterThan(count));
  return JSON.parse(server.layouts.get(FILE)!) as Layout;
}

const diagramOf = (layout: Layout) => {
  const doc = readDocument(acme);
  if ("parseError" in doc) throw new Error("fixture does not parse");
  return editorOf(visibleGraph(doc.graph, 1, {}), VARIANT_B, measure).diagramOf(layout);
};
const routing = { algorithm: rightAngledAlgorithm(), parallelGap: layoutRules(VARIANT_B).laneStep };

it("AC-1: Orthogonal gives the package's right-angled routes with rounded bends", async () => {
  const server = await seeded();
  const { container } = await startApp(server, () => true);
  const laidOut = layOutAll(diagramOf(JSON.parse(server.layouts.get(FILE)!) as Layout), routing);
  chooseAlgorithm("Orthogonal");
  await waitFor(() => expect(isRounded(container)).toBe(true));
  const layout = await saved(container, server);
  for (const { id, points } of laidOut.edges) {
    const route = layout.edges[id]!;
    expect(route.points).toEqual(wholeRoute(points));
    expect(route.bends).toBe("rounded");
    expect(isRightAngled(route.points)).toBe(true);
  }
});

it("AC-2: the option list has four groups, stays open and changes nothing; the keys work in it", async () => {
  const { container } = await startApp(await seeded(), () => true);
  const before = routes(container);
  openOptions();
  const menu = screen.getByRole("menu", { name: OPTIONS });
  expect(screen.getAllByRole("group").map((g) => g.getAttribute("aria-label"))).toEqual(["Direction", "Edges", "Frame content", "Grid content"]);
  const checked = () => [...menu.querySelectorAll('[aria-checked="true"]')].map((b) => b.textContent);
  expect(checked()).toEqual(["Automatic", "Right-angled, rounded bends", "Do not change", "Do not change"]);
  expect(document.activeElement?.textContent).toBe("Automatic");
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(document.activeElement?.textContent).toBe("Down");
  fireEvent.click(option("Direction", "Left"));
  fireEvent.click(option("Grid content", "Re-layout"));
  expect(checked()).toEqual(["Left", "Right-angled, rounded bends", "Do not change", "Re-layout"]);
  expect(routes(container)).toEqual(before);
  expect(container.querySelector(".unsaved")).toBeNull();
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  openOptions();
  fireEvent.pointerDown(document.body);
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
});

it("AC-3, AC-6: Layout Nodes gives the package's result in one undo step, chooses Orthogonal, and survives saving", async () => {
  const server = await seeded();
  const { container } = await startApp(server, () => true);
  const before = routes(container);
  const wanted = await layOutNodes(diagramOf(JSON.parse(server.layouts.get(FILE)!) as Layout), {
    layouter: elkLayouter({ measure: (text) => measure(text) }),
    options: { ...DEFAULT_NODE_LAYOUT, direction: "right" },
    routing,
  });
  openOptions();
  fireEvent.click(option("Direction", "Right"));
  fireEvent.click(button(container, "Layout Nodes"));
  await waitFor(() => expect(routes(container)).not.toEqual(before));
  expect(chosenAlgorithm()).toContain("Orthogonal");
  const layout = await saved(container, server);
  for (const { id, x, y, w, h } of wanted.shapes) expect(layout.nodes[id], id).toEqual({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
  for (const { id, points, look } of wanted.edges) {
    expect(look.bendRadius).toBe(BEND_RADIUS);
    expect(layout.edges[id]).toMatchObject({ points: wholeRoute(points), bends: "rounded" });
  }
  const after = routes(container);
  fireEvent.click(button(container, "Undo"));
  await waitFor(() => expect(routes(container)).toEqual(before));
  expect(button(container, "Undo").disabled).toBe(true);
  cleanup();
  const again = await startApp(server, () => true);
  expect(routes(again.container)).toEqual(after);
  expect(again.container.querySelector(".unsaved")).toBeNull();
});

it("AC-4: with sharp bends nothing is rounded, also after a drag and Layout Edges", async () => {
  const server = await seeded();
  const { container } = await startApp(server, () => true);
  const before = routes(container);
  openOptions();
  fireEvent.click(option("Edges", "Right-angled, sharp bends"));
  fireEvent.click(button(container, "Layout Nodes"));
  await waitFor(() => expect(routes(container)).not.toEqual(before));
  expect(isRounded(container)).toBe(false);
  dragNode(container, `${NS}Dashboard`);
  fireEvent.click(button(container, "Layout Edges"));
  expect(isRounded(container)).toBe(false);
  const layout = await saved(container, server);
  for (const { bends, points } of Object.values(layout.edges)) {
    expect(bends).toBe("sharp");
    expect(isRightAngled(points)).toBe(true);
  }
});

type Graph = Parameters<InstanceType<typeof ELK>["layout"]>[0];

async function startWith(server: FakeServer, layout: (graph: Graph) => Promise<Graph>) {
  const utils = render(<App client={server} measure={measure} elk={{ layout }} confirm={() => true} />);
  await waitFor(() => expect(utils.container.querySelector(CANVAS)).not.toBeNull());
  return utils.container;
}

it("AC-9: an edit made while it runs is kept, and it runs once at a time", async () => {
  const elk = new ELK();
  let finish = () => {};
  const waiting = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const layout = vi.fn(async (graph: Graph) => {
    await waiting;
    return elk.layout(graph);
  });
  const container = await startWith(await seeded(), layout);
  fireEvent.click(button(container, "Layout Nodes"));
  fireEvent.click(button(container, "Layout Nodes"));
  await waitFor(() => expect(layout).toHaveBeenCalledTimes(1));
  dragNode(container, `${NS}Dashboard`);
  const edited = routes(container);
  finish();
  await layout.mock.results[0]!.value;
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(routes(container)).toEqual(edited);
  expect(layout).toHaveBeenCalledTimes(1);
  expect(chosenAlgorithm()).toContain("Center-to-center");
});

it("AC-9: a failure keeps the diagram and shows a banner", async () => {
  const container = await startWith(await seeded(), () => Promise.reject(new Error("no room")));
  const before = routes(container);
  fireEvent.click(button(container, "Layout Nodes"));
  await waitFor(() => expect(container.querySelector(".banner-error")?.textContent).toContain("no room"));
  expect(routes(container)).toEqual(before);
});
