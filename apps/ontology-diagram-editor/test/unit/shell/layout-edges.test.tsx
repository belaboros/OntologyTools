// @vitest-environment jsdom
// Spec 0028: the split button Layout Edges with its algorithms (spec 0030: also Orthogonal), wired to the diagram and the undo history.
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/preact";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { layOutAll } from "@diagram-layout/diagram-editor";
import { readDocument } from "../../../src/codec/index.ts";
import { layoutRules } from "../../../src/layout/index.ts";
import { visibleGraph, type Layout } from "../../../src/model/index.ts";
import { layOutEdges } from "../../../src/ui/diagram/index.ts";
import { editorOf } from "../../support/editor.ts";
import { VARIANT_B } from "../../support/guide.ts";
import { idsOf, routeOf } from "../../support/canvas.ts";
import { FakeServer, acme, button, dragNode, measure, NS, seedLevel, startApp } from "./support.tsx";

const FILE = "acme-v2.owl.ttl.L1.json";
const IMPROVED = "center-to-center-improved";

beforeEach(() => {
  window.location.hash = "";
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

const routes = (container: Element) => Object.fromEntries(idsOf(container.querySelectorAll("g.edge")).map((id) => [id, routeOf(container, id).getAttribute("d")]));
const openList = () => fireEvent.click(screen.getByRole("button", { name: "Choose the algorithm" }));
const choose = (name: string) => {
  openList();
  fireEvent.click(screen.getByRole("menuitemradio", { name }));
};
const choices = () => screen.getAllByRole("menuitemradio").map((item) => [item.textContent, item.getAttribute("aria-checked")]);

function graphOf() {
  const doc = readDocument(acme);
  if ("parseError" in doc) throw new Error("fixture does not parse");
  return visibleGraph(doc.graph, 1, {});
}

/** The seeded layout with every box in one row, so that center-to-center arrows cross the boxes between. */
async function serverWithRow(): Promise<FakeServer> {
  const server = new FakeServer();
  await seedLevel(server);
  const file = JSON.parse(server.layouts.get(FILE)!) as Layout;
  Object.values(file.nodes).forEach((box, i) => Object.assign(box, { x: i * 260, y: (i % 2) * 20 }));
  server.layouts.set(FILE, JSON.stringify(file));
  return server;
}

it("AC-1: the list has the algorithms, center-to-center chosen; Escape closes it", async () => {
  await startApp(new FakeServer(), () => true);
  expect(screen.queryByRole("menu")).toBeNull();
  openList();
  expect(choices()).toEqual([
    ["Center-to-center", "true"],
    ["Center-to-center improved", "false"],
    ["Orthogonal", "false"],
  ]);
  expect(document.activeElement?.textContent).toBe("Center-to-center");
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(document.activeElement?.textContent).toBe("Center-to-center improved");
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  openList();
  fireEvent.pointerDown(document.body);
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
});

it("AC-2, AC-3: each choice routes the arrows at once, in one undo step, and the button repeats it", async () => {
  const server = await serverWithRow();
  const { container } = await startApp(server, () => true);
  choose("Center-to-center");
  const plain = routes(container);
  choose("Center-to-center improved");
  await waitFor(() => expect(routes(container)).not.toEqual(plain));
  const improved = routes(container);
  fireEvent.click(button(container, "Undo"));
  await waitFor(() => expect(routes(container)).toEqual(plain));
  fireEvent.click(button(container, "Layout Edges"));
  await waitFor(() => expect(routes(container)).toEqual(improved));
  openList();
  expect(choices().map(([, checked]) => checked)).toEqual(["false", "true", "false"]);
});

it("AC-4: a drag routes the arrows of the moved shape with the chosen algorithm", async () => {
  const server = await serverWithRow();
  const { container } = await startApp(server, () => true);
  choose("Center-to-center improved");
  const id = `${NS}Dashboard`;
  dragNode(container, id);
  await waitFor(() => expect(container.querySelector(".unsaved")).not.toBeNull());
  const dragged = routes(container);
  fireEvent.click(button(container, "Undo"));
  choose("Center-to-center");
  dragNode(container, id);
  await waitFor(() => expect(routes(container)).not.toEqual(dragged));
});

it("AC-2, AC-5: the result is the package's Layout Edges in whole units, and it survives saving and opening", async () => {
  const server = await serverWithRow();
  const { container } = await startApp(server, () => true);
  choose("Center-to-center improved");
  const improved = routes(container);
  fireEvent.click(button(container, "Save"));
  await waitFor(() => expect(server.saves.length).toBeGreaterThan(0));
  const saved = JSON.parse(server.layouts.get(FILE)!) as Layout;
  const graph = graphOf();
  const laidOut = layOutAll(editorOf(graph, VARIANT_B, measure).diagramOf(saved), { algorithm: IMPROVED, parallelGap: layoutRules(VARIANT_B).laneStep });
  for (const { id, points } of laidOut.edges) expect(saved.edges[id]!.points).toEqual(points.map((p) => p.map(Math.round)));
  expect(layOutEdges(graph, saved, { guide: VARIANT_B, measure }, { algorithm: IMPROVED })).toBe(saved);
  cleanup();
  const again = await startApp(server, () => true);
  expect(routes(again.container)).toEqual(improved);
  expect(again.container.querySelector(".unsaved")).toBeNull();
});
