// Spec 0022: the two classes of a crossing grid as shapes at its edges (AC-3, AC-8, AC-12).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { C, c1, c2, G, gridTtl, individual, R, r1, r2, r3, VIA, W } from "../support/grids.ts";
import { box, dragBy, expect, nodeLocator, openWithCli, test, type RunningApp } from "./support.ts";

const FILE = "mine.owl.ttl";
const X = `${G}X`;
const OTHERS = `${individual("X")}${individual("Y")}`;
type App = (args?: string[]) => Promise<RunningApp>;

const frame = (page: Page, key = W) => page.locator(`g.frame[data-key="${key}"]`);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const radio = (page: Page, name: string) => page.getByRole("radio", { name });
const details = (page: Page) => page.locator(".details .iri").first();

async function open(page: Page, app: App, root: string, more = OTHERS): Promise<void> {
  writeFileSync(join(root, FILE), gridTtl(more));
  await openWithCli(page, app, FILE);
}

async function makeGrid(page: Page, owner = W): Promise<void> {
  await nodeLocator(page, owner).click();
  await page.getByRole("combobox", { name: "Columns" }).selectOption({ value: C });
  await button(page, "Convert to grid").click();
  await expect(frame(page, owner)).toBeVisible();
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** World boxes of every shape, grid and bar; a turned shape with the box it covers. */
function boxes(page: Page): Promise<Record<string, Rect>> {
  return page.evaluate(() => {
    const viewport = document.querySelector<SVGGElement>("g.viewport")!.getScreenCTM()!.inverse();
    const all: Record<string, Rect> = {};
    for (const g of document.querySelectorAll<SVGGElement>("g.frame, g.node, g.bar")) {
      const rect = g.querySelector<SVGRectElement>("rect.frame-box, rect.node-box, rect.bar-box")!;
      const m = viewport.multiply(rect.getScreenCTM()!);
      const [x, y, w, h] = [rect.x, rect.y, rect.width, rect.height].map((v) => v.baseVal.value) as [number, number, number, number];
      const [a, b] = [new DOMPoint(x, y).matrixTransform(m), new DOMPoint(x + w, y + h).matrixTransform(m)];
      const round = (n: number) => Math.round(n * 10) / 10;
      all[g.getAttribute("data-key")!] = { x: round(Math.min(a.x, b.x)), y: round(Math.min(a.y, b.y)), w: round(Math.abs(a.x - b.x)), h: round(Math.abs(a.y - b.y)) };
    }
    return all;
  });
}

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const relative = (all: Record<string, Rect>, keys: string[]) => keys.map((k) => ({ ...all[k]!, x: Math.round(all[k]!.x - all[W]!.x), y: Math.round(all[k]!.y - all[W]!.y) }));

/** The heading of C spans the columns, and that of R the rows. */
function expectSpanning(all: Record<string, Rect>, rows = [r1, r2, r3]): void {
  const [c, r, first, last] = [all[C]!, all[R]!, all[rows[0]!]!, all[rows.at(-1)!]!];
  expect(c.x).toBeCloseTo(all[c1]!.x, 0);
  expect(c.x + c.w).toBeCloseTo(all[c2]!.x + all[c2]!.w, 0);
  expect(r.y).toBeCloseTo(first.y, 0);
  expect(r.y + r.h).toBeCloseTo(last.y + last.h, 0);
}

async function save(page: Page): Promise<void> {
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator(".unsaved")).toHaveCount(0);
}

test("AC-3 switch with the keyboard", async ({ page, app, root }) => {
  await open(page, app, root);
  await makeGrid(page);
  await expect(radio(page, "Class shapes")).toBeChecked();
  await expect(page.locator("text.grid-axis")).toHaveCount(0);
  const on = await boxes(page);
  expectSpanning(on);

  await radio(page, "Class shapes").focus();
  await page.keyboard.press("ArrowDown");
  await expect(radio(page, "Grey text")).toBeChecked();
  await expect(radio(page, "Grey text")).toBeFocused();
  await expect(page.locator("text.grid-axis")).toHaveText(["C", "R"]);
  const off = await boxes(page);
  for (const key of [C, R]) for (const [other, b] of Object.entries(off)) if (other !== key) expect(overlap(off[key]!, b), `${key} ${other}`).toBe(false);
  expect([off[W]!.x, off[W]!.y, off[X], off[`${G}Y`]]).toEqual([on[W]!.x, on[W]!.y, on[X], on[`${G}Y`]]);

  await page.keyboard.press("ArrowUp");
  await expect(radio(page, "Class shapes")).toBeChecked();
  await expect(page.locator("text.grid-axis")).toHaveCount(0);
  expect(await boxes(page)).toEqual(on);
});

test("AC-8 click, drag and resize", async ({ page, app, root }) => {
  await open(page, app, root);
  await makeGrid(page);
  const all = [C, R, c1, c2, r1, r2, r3];
  const before = await boxes(page);
  const heading = nodeLocator(page, R);

  await heading.click();
  await expect(details(page)).toHaveText(R);
  await expect(page.locator(".frame-section")).toContainText("A heading of the grid W.");
  expect((await page.locator(".pane-source .line.hl .code").allTextContents()).join("\n")).toContain(":R a owl:Class");
  await expect(page.locator("g.resize-handles")).toHaveCount(0);

  await dragBy(page, heading, 60, 40);
  const dragged = await boxes(page);
  expect(dragged[W]!.x).not.toBe(before[W]!.x);
  expect(relative(dragged, all)).toEqual(relative(before, all));
  expect(dragged[X]).toEqual(before[X]);

  const g = await box(frame(page).locator("text.frame-name"));
  await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2);
  await expect(details(page)).toHaveText(W);
  await dragBy(page, page.locator('g.resize-handles rect[data-handle="se"]'), 83, 61);
  const larger = await boxes(page);
  expect(larger[C]!.w).toBeGreaterThan(dragged[C]!.w);
  expect(larger[R]!.h).toBeGreaterThan(dragged[R]!.h);
  expectSpanning(larger);

  await button(page, "Auto-layout").click();
  await expect.poll(async () => (await boxes(page))[W]!.x !== larger[W]!.x || (await boxes(page))[W]!.y !== larger[W]!.y).toBe(true);
  const laid = await boxes(page);
  expectSpanning(laid);
  for (const key of [X, `${G}Y`]) expect(overlap(laid[key]!, laid[W]!), key).toBe(false);
});

test("AC-12 save and reopen", async ({ page, app, root }) => {
  // W has class shapes; V has grey text, because W has its classes.
  const more = `${OTHERS}${VIA}${individual("V")}${individual("c9", "C")}${individual("r9", "R")}:V :consistsOf :c9 , :r9 .\n:r1 :via :c1 .\n`;
  await open(page, app, root, more);
  await makeGrid(page);
  await makeGrid(page, `${G}V`);
  await expect(page.locator(".banner")).toContainText("the grid V shows grey text, because C is a heading of the grid W at level 1 (core)");
  await expect(radio(page, "Class shapes")).toBeDisabled();
  await expect(page.locator("g.grid")).toHaveCount(2);
  const show = async (level: number) => {
    await page.locator("select.level").selectOption(String(level));
    await expect(page.locator("g.grid")).toHaveCount(2);
    return { boxes: await boxes(page), grey: await page.locator("text.grid-axis").allTextContents() };
  };
  const drawn = async () => [await show(2), await show(3), await show(4), await show(1)];
  const files = () => Object.fromEntries(readdirSync(root).filter((n) => n.startsWith(FILE)).map((n) => [n, readFileSync(join(root, n), "utf8")]));
  const shown = await drawn();
  expect(shown.map((s) => s.grey)).toEqual(Array.from({ length: 4 }, () => ["C", "R"]));
  await save(page);
  const saved = files();
  expect(Object.keys(saved)).toHaveLength(5);
  expect(saved[FILE]).toBe(gridTtl(more));
  expect(saved[`${FILE}.L1.json`]).toContain('"classShapes": true');

  const again = await app([FILE]);
  await page.goto(again.url);
  await expect(frame(page)).toBeVisible();
  expect(await drawn()).toEqual(shown);
  await expect(page.locator(".banner")).toHaveCount(0);
  await expect(page.locator(".unsaved")).toHaveCount(0);
  // Only unsaved levels are written, so change all four, save, undo and save again.
  const name = await box(frame(page).locator("text.frame-name"));
  await page.mouse.click(name.x + name.width / 2, name.y + name.height / 2);
  await radio(page, "Grey text").check();
  await expect(page.locator(".unsaved")).not.toHaveCount(0);
  await save(page);
  for (const level of [1, 2, 3, 4]) expect(files()[`${FILE}.L${level}.json`], `level ${level}`).not.toBe(saved[`${FILE}.L${level}.json`]);
  await button(page, "Undo").click();
  await expect(page.locator(".unsaved")).not.toHaveCount(0);
  await save(page);
  expect(files()).toEqual(saved);
});
