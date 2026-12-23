// Spec 0002 AC-13, AC-16 on the ACME ontology: a rubberband selects without panning; Cmd/Ctrl+A then
// a drag moves every visible shape and edge by one offset, as one undo step.
import { CANVAS, OUTLINE, SELECTED_SHAPE, SELECTED_EDGE, NS, box, expect, geometry, nodeLocator, openWithCli, test } from "./support.ts";

test("AC-13: a rubberband from empty canvas selects the enclosed shapes and does not pan", async ({ page, app }) => {
  await openWithCli(page, app);
  const viewport = page.locator("g.viewport");
  const before = await viewport.getAttribute("transform");
  const target = await box(nodeLocator(page, `${NS}PlatformService`).locator(OUTLINE));
  const svg = await box(page.locator(CANVAS));
  // Start left of the shape on empty canvas (the grid background), end beyond its bottom-right corner.
  const start = { x: Math.max(svg.x + 2, target.x - 12), y: Math.max(svg.y + 2, target.y - 12) };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width + 8, target.y + target.height + 8, { steps: 6 });
  await page.mouse.up();
  await expect(viewport).toHaveAttribute("transform", before!);
  await expect(nodeLocator(page, `${NS}PlatformService`).locator(".selection-outline")).toHaveCount(1);
  await expect(page.locator(SELECTED_EDGE)).toHaveCount(0);
});

test("AC-16: Cmd/Ctrl+A then a drag moves every visible shape and edge by the same offset; one undo restores", async ({ page, app }) => {
  await openWithCli(page, app);
  const before = await geometry(page);
  const first = nodeLocator(page, `${NS}PlatformService`).locator(OUTLINE);
  await nodeLocator(page, `${NS}PlatformService`).click();
  await page.keyboard.press("ControlOrMeta+a");
  await expect(page.locator(SELECTED_SHAPE)).toHaveCount(Object.keys(before.nodes).length);
  const b = await box(first);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2 + 20, { steps: 4 });
  await page.keyboard.down("Alt"); // exact drop, no snapping (S19)
  await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2 + 40, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up("Alt");
  const after = await geometry(page);
  const key = `${NS}PlatformService`;
  const [dx, dy] = [after.nodes[key]!.x - before.nodes[key]!.x, after.nodes[key]!.y - before.nodes[key]!.y];
  expect(dx).not.toBe(0);
  for (const [k, n] of Object.entries(before.nodes)) expect([after.nodes[k]!.x - n.x, after.nodes[k]!.y - n.y], k).toEqual([dx, dy]);
  for (const [k, e] of Object.entries(before.edges)) expect(after.edges[k]!.points, k).toEqual(e.points.map(([x, y]) => [x + dx, y + dy]));
  await page.keyboard.press("ControlOrMeta+z");
  expect((await geometry(page)).nodes).toEqual(before.nodes);
});
