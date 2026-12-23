// Spec 0001 AC-23: zoom, pan, fit; spec 0002 AC-18: draw.io's pan and zoom gestures.
import type { Page } from "@playwright/test";
import { CANVAS, SHAPE, OUTLINE, box, expect, geometry, openWithCli, test } from "./support.ts";

test("fit shows every node", async ({ page, app }) => {
  await openWithCli(page, app);
  const viewport = page.locator("g.viewport");
  const initial = await viewport.getAttribute("transform");
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(viewport).not.toHaveAttribute("transform", initial!);
  const svg = await box(page.locator(CANVAS));
  await page.mouse.move(svg.x + 30, svg.y + 30);
  await page.mouse.down();
  await page.mouse.move(svg.x + 230, svg.y + 130, { steps: 5 });
  await page.mouse.up();
  await page.mouse.move(svg.x + svg.width / 2, svg.y + svg.height / 2);
  await page.mouse.wheel(0, 300);
  await page.getByRole("button", { name: "Fit" }).click();
  const pane = await box(page.locator(".pane-diagram"));
  for (const rect of await page.locator(`${SHAPE} > ${OUTLINE}`).all()) {
    const b = await box(rect);
    expect(b.x).toBeGreaterThanOrEqual(pane.x - 1);
    expect(b.y).toBeGreaterThanOrEqual(pane.y - 1);
    expect(b.x + b.width).toBeLessThanOrEqual(pane.x + pane.width + 1);
    expect(b.y + b.height).toBeLessThanOrEqual(pane.y + pane.height + 1);
  }
});

const transformOf = (page: Page) => page.locator("g.viewport").getAttribute("transform");
const scaleOf = async (page: Page) => Number(/scale\(([\d.]+)\)/.exec((await transformOf(page))!)![1]);

/** A wheel event as a trackpad sends it in Chromium: legacy wheelDelta 3x the pixel delta on macOS, 1x on Windows. */
async function trackpadScroll(page: Page, at: { x: number; y: number }, dx: number, dy: number) {
  await page.evaluate(
    ([x, y, deltaX, deltaY]) => {
      const e = new WheelEvent("wheel", { deltaX, deltaY, deltaMode: 0, clientX: x, clientY: y, bubbles: true, cancelable: true });
      const ratio = /Mac OS X|Macintosh/.test(navigator.userAgent) ? 3 : 1;
      Object.defineProperty(e, "wheelDeltaX", { value: Math.trunc(-ratio * deltaX) });
      Object.defineProperty(e, "wheelDeltaY", { value: Math.trunc(-ratio * deltaY) });
      document.querySelector("svg.diagram-editor")!.dispatchEvent(e);
    },
    [at.x, at.y, dx, dy] as const,
  );
}

test("spec 0029: choosing a level fits its diagram; an edit keeps the view", async ({ page, app }) => {
  await openWithCli(page, app);
  const zoomIn = () => page.getByRole("button", { name: "Zoom in" }).click();
  for (const level of ["4", "2", "1"]) {
    for (let i = 0; i < 6; i++) await zoomIn();
    const zoomed = await transformOf(page);
    await page.locator("select.level").selectOption(level);
    await expect.poll(() => transformOf(page)).not.toBe(zoomed);
    const shown = await transformOf(page);
    await page.getByRole("button", { name: "Fit", exact: true }).click();
    expect(await transformOf(page), `level ${level}`).toBe(shown);
  }
  await zoomIn();
  const view = await transformOf(page);
  await page.getByRole("button", { name: "Choose the algorithm" }).click();
  await page.getByRole("menuitemradio", { name: "Center-to-center improved" }).click();
  expect(await transformOf(page)).toBe(view);
});

test("spec 0030: Layout Nodes runs in the Web Worker, fits the diagram, gives right-angled arrows, and one Undo reverts it", async ({ page, app }) => {
  await openWithCli(page, app);
  const before = await geometry(page);
  await page.getByRole("button", { name: "Layout Nodes: options" }).click();
  await page.getByRole("menuitemradio", { name: "Right-angled, sharp bends" }).click();
  await page.getByRole("menuitemradio", { name: "Right", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Layout Nodes", exact: true }).click();
  await expect.poll(() => geometry(page)).not.toEqual(before);
  const shown = await transformOf(page);
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  expect(await transformOf(page)).toBe(shown);
  const paths = await page.locator("g.edge path.route").evaluateAll((all) => all.map((path) => path.getAttribute("d")!));
  expect(paths.length).toBeGreaterThan(0);
  for (const path of paths) {
    const points = path.replace("M", "").split(" L").map((point) => point.split(" ").map(Number));
    for (const [i, [x, y]] of points.entries()) if (i) expect(x === points[i - 1]![0] || y === points[i - 1]![1], path).toBe(true);
  }
  await page.getByRole("button", { name: "Undo" }).click();
  const { nodes, edges } = await geometry(page);
  expect({ nodes, edges }).toEqual({ nodes: before.nodes, edges: before.edges });
});

test("spec 0031: Layout Nodes 0 fits the diagram", async ({ page, app }) => {
  await openWithCli(page, app);
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Zoom in" }).click();
  const zoomed = await transformOf(page);
  await page.getByRole("button", { name: "Layout Nodes 0" }).click();
  await expect.poll(() => transformOf(page)).not.toBe(zoomed);
  const shown = await transformOf(page);
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  expect(await transformOf(page)).toBe(shown);
});

test("zoom buttons change the scale", async ({ page, app }) => {
  await openWithCli(page, app);
  const start = await scaleOf(page);
  await page.getByRole("button", { name: "Zoom in" }).click();
  expect(await scaleOf(page)).toBeGreaterThan(start);
  await page.getByRole("button", { name: "Zoom out" }).click();
  await page.getByRole("button", { name: "Zoom out" }).click();
  expect(await scaleOf(page)).toBeLessThan(start);
});

// Spec 0002 AC-18, drawio-reference S33 - S41: draw.io's pan and zoom gestures; a left drag on empty canvas no longer pans.
test("AC-18: trackpad scroll, right-drag and Space+drag pan; mouse wheel and Cmd/Ctrl+wheel zoom; nothing is edited", async ({ page, app }) => {
  await openWithCli(page, app);
  const before = await geometry(page);
  const unsaved = await page.locator(".unsaved").count();
  const svg = await box(page.locator(CANVAS));
  const corner = { x: svg.x + 10, y: svg.y + svg.height - 10 };
  const drag = async (button: "left" | "right") => {
    await page.mouse.move(corner.x, corner.y);
    await page.mouse.down({ button });
    await page.mouse.move(corner.x + 50, corner.y - 30, { steps: 4 });
    await page.mouse.up({ button });
  };
  let t = await transformOf(page);
  await drag("left");
  expect(await transformOf(page)).toBe(t);
  await drag("right");
  expect(await transformOf(page)).not.toBe(t);
  t = await transformOf(page);
  await page.locator(CANVAS).focus();
  await page.keyboard.down(" ");
  await drag("left");
  await page.keyboard.up(" ");
  expect(await transformOf(page)).not.toBe(t);
  t = await transformOf(page);
  const scale = await scaleOf(page);
  await trackpadScroll(page, { x: svg.x + svg.width / 2, y: svg.y + svg.height / 2 }, 0, 40);
  expect(await transformOf(page)).not.toBe(t);
  expect(await scaleOf(page)).toBe(scale);
  await page.mouse.move(svg.x + svg.width / 2, svg.y + svg.height / 2);
  t = await transformOf(page);
  await page.waitForTimeout(300); // draw.io keeps the detected device until wheel events pause for 250 ms
  await page.mouse.wheel(0, -100);
  // A plain mouse wheel zooms where draw.io detects the device (Chrome), and scrolls on Safari (drawio-reference S39).
  if (page.context().browser()?.browserType().name() === "webkit") await expect.poll(() => transformOf(page)).not.toBe(t);
  else await expect.poll(() => scaleOf(page)).toBeGreaterThan(scale);
  const zoomed = await scaleOf(page);
  await page.keyboard.down("ControlOrMeta");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("ControlOrMeta");
  await expect.poll(() => scaleOf(page)).toBeGreaterThan(zoomed);
  const after = await geometry(page);
  expect(after.nodes).toEqual(before.nodes);
  await expect(page.locator(".unsaved")).toHaveCount(unsaved);
});
