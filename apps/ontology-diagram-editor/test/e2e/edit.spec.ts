// AC-11, AC-13, AC-14: node and label drags; undo and redo (spec 0001, spec 0025 AC-3).
import type { Page } from "@playwright/test";
import { OUTLINE, NS, dragBy, expect, geometry, nodeLocator, onBorder, openWithCli, test, type Geometry } from "./support.ts";

function attachedValid(g: Geometry, key: string): boolean {
  return Object.entries(g.edges)
    .filter(([edge]) => edge.split(" ")[1] === key || edge.split(" ")[3] === key)
    .every(([edge, e]) => {
      const [, s, , t] = edge.split(" ");
      return onBorder(e.points[0]!, g.nodes[s!]!) && onBorder(e.points.at(-1)!, g.nodes[t!]!);
    });
}

/** A labelled arrow whose label nothing covers. */
async function labelledEdge(page: Page): Promise<string> {
  const key = await page.locator("g.edge:has(.edge-label)").evaluateAll((edges) =>
    edges.find((g) => {
      const r = g.querySelector(".edge-label text")!.getBoundingClientRect();
      return g.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    })?.getAttribute("data-id"),
  );
  if (!key) throw new Error("no free label in the layout");
  return key;
}

const edgeLocator = (page: Page, key: string) => page.locator(`g.edge[data-id="${key}"]`);

test("drag node", async ({ page, app }) => {
  await openWithCli(page, app);
  const before = await geometry(page);
  const key = `${NS}Dashboard`;
  await dragBy(page, nodeLocator(page, key).locator(OUTLINE), 80, 40, { exact: true });
  const after = await geometry(page);
  const moved = after.nodes[key]!;
  expect(moved.x - before.nodes[key]!.x).toBeCloseTo(80 / before.scale, -0.5);
  expect(moved.y - before.nodes[key]!.y).toBeCloseTo(40 / before.scale, -0.5);
  expect(attachedValid(after, key)).toBe(true);
  for (const other of Object.keys(before.nodes).filter((k) => k !== key)) expect(after.nodes[other]).toEqual(before.nodes[other]);
});

test("drag label, then node", async ({ page, app }) => {
  await openWithCli(page, app);
  const key = await labelledEdge(page);
  const label = edgeLocator(page, key).locator(".edge-label text");
  const start = (await geometry(page)).edges[key]!.label!;
  await dragBy(page, label, 40, -25);
  const dragged = (await geometry(page)).edges[key]!.label!;
  expect(dragged).not.toEqual(start);
  const target = key.split(" ")[3]!;
  await dragBy(page, nodeLocator(page, target).locator(OUTLINE), 120, 60);
  const followed = (await geometry(page)).edges[key]!;
  expect(followed.label).not.toEqual(dragged);
  expect(attachedValid(await geometry(page), target)).toBe(true);
});

test("undo/redo with buttons and shortcuts", async ({ page, app }) => {
  await openWithCli(page, app);
  const initial = await geometry(page);
  await dragBy(page, nodeLocator(page, `${NS}Dashboard`).locator(OUTLINE), 60, 30);
  const key = await labelledEdge(page);
  await edgeLocator(page, key).locator(".edge-label text").click();
  await dragBy(page, page.locator('.end-handle[data-end="target"]'), 25, 25);
  await dragBy(page, edgeLocator(page, key).locator(".edge-label text"), 30, 20);
  await nodeLocator(page, `${NS}TDS`).click();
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
