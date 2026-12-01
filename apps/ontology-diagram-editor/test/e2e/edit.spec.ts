// AC-11 – AC-14: node, segment and label drags; undo and redo.
import type { Page } from "@playwright/test";
import { NS, ORTHOGONAL_GUIDE, dragBy, expect, geometry, nodeLocator, openWithCli, orthogonal, test, type Geometry } from "./support.ts";

// Segment drags and orthogonal routes need orthogonal lines (spec 0007 FR-6, idea Q12).
test.use({ guideFile: ORTHOGONAL_GUIDE });

const onBorder = ([x, y]: [number, number], b: { x: number; y: number; w: number; h: number }) =>
  ((x === b.x || x === b.x + b.w) && y >= b.y && y <= b.y + b.h) || ((y === b.y || y === b.y + b.h) && x >= b.x && x <= b.x + b.w);

function attachedValid(g: Geometry, key: string): boolean {
  return Object.entries(g.edges)
    .filter(([edge]) => edge.split(" ")[1] === key || edge.split(" ")[3] === key)
    .every(([edge, e]) => {
      const [, s, , t] = edge.split(" ");
      return orthogonal(e.points) && onBorder(e.points[0]!, g.nodes[s!]!) && onBorder(e.points.at(-1)!, g.nodes[t!]!);
    });
}

/** A labelled edge whose route has a middle segment. */
async function bentLabelledEdge(page: Page): Promise<string> {
  const g = await geometry(page);
  const key = Object.keys(g.edges).find((k) => g.edges[k]!.label && g.edges[k]!.points.length >= 4);
  if (!key) throw new Error("no bent labelled edge in the layout");
  return key;
}

const edgeLocator = (page: Page, key: string) => page.locator(`g.edge[data-key="${key}"]`);

test("drag node", async ({ page, app }) => {
  await openWithCli(page, app);
  const before = await geometry(page);
  const key = `${NS}Dashboard`;
  await dragBy(page, nodeLocator(page, key).locator("rect.node-box"), 80, 40, { exact: true });
  const after = await geometry(page);
  const moved = after.nodes[key]!;
  expect(moved.x - before.nodes[key]!.x).toBeCloseTo(80 / before.scale, -0.5);
  expect(moved.y - before.nodes[key]!.y).toBeCloseTo(40 / before.scale, -0.5);
  expect(attachedValid(after, key)).toBe(true);
  for (const other of Object.keys(before.nodes).filter((k) => k !== key)) expect(after.nodes[other]).toEqual(before.nodes[other]);
});

test("drag segment", async ({ page, app }) => {
  await openWithCli(page, app);
  const key = await bentLabelledEdge(page);
  await edgeLocator(page, key).locator("text.edge-label").click();
  const handle = page.locator(".segment-handle[data-index='1']");
  await expect(handle).toHaveCount(1);
  const before = (await geometry(page)).edges[key]!.points;
  const horizontal = before[1]![1] === before[2]![1];
  await dragBy(page, handle, horizontal ? 0 : 30, horizontal ? 30 : 0);
  const after = await geometry(page);
  const points = after.edges[key]!.points;
  expect(points).not.toEqual(before);
  expect(orthogonal(points)).toBe(true);
  const [, s, , t] = key.split(" ");
  expect(onBorder(points[0]!, after.nodes[s!]!)).toBe(true);
  expect(onBorder(points.at(-1)!, after.nodes[t!]!)).toBe(true);
});

test("drag label, then node", async ({ page, app }) => {
  await openWithCli(page, app);
  const key = await bentLabelledEdge(page);
  const label = edgeLocator(page, key).locator("text.edge-label");
  const start = (await geometry(page)).edges[key]!.label!;
  await dragBy(page, label, 40, -25);
  const dragged = (await geometry(page)).edges[key]!.label!;
  expect(dragged).not.toEqual(start);
  const target = key.split(" ")[3]!;
  await dragBy(page, nodeLocator(page, target).locator("rect.node-box"), 120, 60);
  const followed = (await geometry(page)).edges[key]!;
  expect(followed.label).not.toEqual(dragged);
  expect(orthogonal(followed.points)).toBe(true);
});

test("undo/redo with buttons and shortcuts", async ({ page, app }) => {
  await openWithCli(page, app);
  const initial = await geometry(page);
  await dragBy(page, nodeLocator(page, `${NS}Dashboard`).locator("rect.node-box"), 60, 30);
  const key = await bentLabelledEdge(page);
  await edgeLocator(page, key).locator("text.edge-label").click();
  const handle = page.locator(".segment-handle[data-index='1']");
  const pts = (await geometry(page)).edges[key]!.points;
  const horizontal = pts[1]![1] === pts[2]![1];
  await dragBy(page, handle, horizontal ? 0 : 25, horizontal ? 25 : 0);
  await dragBy(page, edgeLocator(page, key).locator("text.edge-label"), 30, 20);
  await nodeLocator(page, `${NS}TDS`).locator("rect.node-box").click();
  await page.getByRole("button", { name: "Auto-layout" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  await page.waitForTimeout(300);
  const final = await geometry(page);
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  const undone = await geometry(page);
  expect({ nodes: undone.nodes, edges: undone.edges }).toEqual({ nodes: initial.nodes, edges: initial.edges });
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  for (let i = 0; i < 4; i++) await page.keyboard.press(`${mod}+Shift+z`);
  await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
  const redone = await geometry(page);
  expect({ nodes: redone.nodes, edges: redone.edges }).toEqual({ nodes: final.nodes, edges: final.edges });
});
