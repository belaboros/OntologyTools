// Spec 0021: the user draws a whole that is split two ways as a crossing grid (AC-1, AC-5, AC-9, AC-10, AC-15).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { C, c1, c2, G, gridTtl, individual, R, r1, r2, r3, VIA, W } from "../support/grids.ts";
import { box, dragBy, expect, NS, nodeLocator, openWithCli, test, type RunningApp } from "./support.ts";

const FILE = "mine.owl.ttl";
const FACTS = `${VIA}:r1 :via :c1 .\n:c1 :hosts :r1 .\n`;
type App = (args?: string[]) => Promise<RunningApp>;

const frame = (page: Page, key = W) => page.locator(`g.frame[data-key="${key}"]`);
const bar = (page: Page, key: string) => page.locator(`g.bar[data-key="${key}"]`);
const bars = (page: Page, kind: "column" | "row") => page.locator(`g.bar-${kind}`).evaluateAll((all) => all.map((g) => g.getAttribute("data-key")));
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const choice = (page: Page, name: string) => page.getByRole("combobox", { name });

async function open(page: Page, app: App, root: string, more = ""): Promise<RunningApp> {
  writeFileSync(join(root, FILE), gridTtl(more));
  return openWithCli(page, app, FILE);
}

/** Selects W and makes it a grid with C as columns. */
async function makeGrid(page: Page): Promise<void> {
  await nodeLocator(page, W).click();
  await choice(page, "Columns").selectOption({ label: "C (2)" });
  await button(page, "Convert to grid").click();
  await expect(frame(page)).toBeVisible();
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** World boxes of the grid W and its bars. */
function boxes(page: Page): Promise<Record<string, Rect>> {
  return page.evaluate((owner) => {
    const of = (rect: Element) => Object.fromEntries((["x", "y", "width", "height"] as const).map((a) => [a, Number(rect.getAttribute(a) ?? 0)])) as Record<string, number>;
    const g = document.querySelector(`g.frame[data-key="${owner}"]`)!;
    const [x, y] = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(g.getAttribute("transform")!)!.slice(1).map(Number) as [number, number];
    const f = of(g.querySelector("rect.frame-box")!);
    const all: Record<string, Rect> = { [owner]: { x, y, w: f["width"]!, h: f["height"]! } };
    for (const b of document.querySelectorAll("g.bar")) {
      const r = of(b.querySelector("rect.bar-box")!);
      all[b.getAttribute("data-key")!] = { x: r["x"]!, y: r["y"]!, w: r["width"]!, h: r["height"]! };
    }
    return all;
  }, W);
}

/** Places of the bars relative to the grid. */
const inside = (all: Record<string, Rect>) => Object.fromEntries(Object.entries(all).map(([k, b]) => [k, { ...b, x: b.x - all[W]!.x, y: b.y - all[W]!.y }]));

async function save(page: Page): Promise<void> {
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator(".unsaved")).toHaveCount(0);
}

/** Clicks where a name is drawn; the press goes to the shape under the text. */
async function clickAt(page: Page, text: Locator): Promise<void> {
  const b = await box(text);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}

/** Reaches a control with the keyboard alone and presses it. */
async function pressKey(locator: Locator, key: "Enter" | "Space"): Promise<void> {
  await locator.focus();
  await locator.page().keyboard.press(key);
}

test("AC-1 convert to a grid", async ({ page, app, root }) => {
  await open(page, app, root);
  const before = /translate\(([^)]+)\)/.exec((await nodeLocator(page, W).getAttribute("transform"))!)![1];
  await nodeLocator(page, W).click();
  await expect(choice(page, "Columns")).toHaveValue(R);
  await expect(choice(page, "Rows")).toHaveValue(C);
  await choice(page, "Columns").selectOption({ label: "C (2)" });
  await expect(choice(page, "Rows")).toHaveValue(R);
  await button(page, "Convert to grid").click();
  expect(await bars(page, "column")).toEqual([c1, c2]);
  expect(await bars(page, "row")).toEqual([r1, r2, r3]);
  expect(await frame(page).getAttribute("transform")).toBe(`translate(${before})`);
  await expect(page.locator("g.edge")).toHaveCount(0);
  await expect(page.locator("g.crossing")).toHaveCount(0);
  await expect(page.locator(".grid-links li")).toHaveText(["c1", "c2", "r1", "r2", "r3"].map((k) => `consists of → ${k}`));
  await expect(button(page, "Convert to frame")).toBeDisabled();
  await button(page, "Convert to shape").click();
  await expect(page.locator("g.edge")).toHaveCount(10);
  await button(page, "Undo").click();
  await expect(frame(page)).toBeVisible();
});

test("AC-5 choose a link behind a dot", async ({ page, app, root }) => {
  await open(page, app, root, FACTS);
  await makeGrid(page);
  const highlighted = page.locator(".pane-source .line.hl .code");
  await expect(page.locator("g.crossing")).toHaveCount(1);
  // With the mouse.
  await page.locator("g.crossing circle.dot").click();
  await expect(page.locator(".crossing-details h2")).toHaveText("r1 × c1");
  await expect(page.locator(".crossing-links li")).toHaveCount(2);
  const all = await highlighted.allTextContents();
  await button(page, "r1 via → c1").click();
  await expect(button(page, "r1 via → c1")).toHaveAttribute("aria-pressed", "true");
  const one = await highlighted.allTextContents();
  expect(one.join("\n")).toContain(":r1 :via :c1");
  expect(one.join("\n")).not.toContain(":c1 :hosts :r1");
  expect(all.join("\n")).toContain(":c1 :hosts :r1");
  // From the panel of the grid, with the keyboard alone.
  await pressKey(button(page, "Grid W"), "Enter");
  await pressKey(button(page, "r1 × c1"), "Enter");
  await pressKey(button(page, "c1 hosts → r1"), "Space");
  expect((await highlighted.allTextContents()).join("\n")).toContain(":c1 :hosts :r1");
  await expect(button(page, "c1 hosts → r1")).toHaveAttribute("aria-pressed", "true");
});

test("AC-9 reorder with the keyboard, save, reopen, reordered source", async ({ page, app, root }) => {
  const lists = (rows: string) => `:C owl:oneOf ( :c2 :c1 ) .\n:R owl:oneOf ( ${rows} ) .\n`;
  await open(page, app, root, lists(":r1 :r2 :r3"));
  await makeGrid(page);
  expect(await bars(page, "column")).toEqual([c2, c1]);
  await pressKey(button(page, "Move r3 earlier"), "Enter");
  await expect(button(page, "Move r3 earlier")).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await bars(page, "row")).toEqual([r3, r1, r2]);
  await expect(button(page, "Move r3 later")).toBeFocused();
  await pressKey(button(page, "Move c1 earlier"), "Space");
  expect(await bars(page, "column")).toEqual([c1, c2]);
  await save(page);

  writeFileSync(join(root, FILE), gridTtl(lists(":r2 :r1 :r3")));
  const again = await app([FILE]);
  await page.goto(again.url);
  await expect(frame(page)).toBeVisible();
  expect(await bars(page, "column")).toEqual([c1, c2]);
  expect(await bars(page, "row")).toEqual([r3, r1, r2]);
});

test("AC-10 drag, resize and click", async ({ page, app, root }) => {
  await open(page, app, root);
  await makeGrid(page);
  const before = await boxes(page);
  const name = bar(page, c1).locator("text");
  await dragBy(page, name, 60, 40);
  const dragged = await boxes(page);
  expect(dragged[W]!.x).not.toBe(before[W]!.x);
  expect(inside(dragged)).toEqual(inside(before));
  await expect(page.locator(".details .iri").first()).toHaveText(c1);

  await clickAt(page, name);
  await expect(page.locator(".details .iri").first()).toHaveText(c1);
  await expect(page.locator(".frame-section")).toContainText("A column of the grid W.");
  await clickAt(page, frame(page).locator("text.frame-name"));
  await expect(page.locator(".details .iri").first()).toHaveText(W);

  // An empty part of the grid: between the frame and the first column, above the first row.
  await clickAt(page, name);
  const [g, r] = [await box(frame(page).locator("rect.frame-box")), await box(bar(page, r1).locator("rect"))];
  await page.mouse.click(g.x + (r.x - g.x) / 2, r.y - 8);
  await expect(page.locator(".details .iri").first()).toHaveText(W);

  const equal = (all: Record<string, Rect>) => {
    const [a, b] = [all[c1]!, all[c2]!];
    const rows = [r1, r2, r3].map((k) => all[k]!);
    expect(a.w).toBe(b.w);
    expect(new Set(rows.map((r) => r.h)).size).toBe(1);
    expect(rows[2]!.y - rows[1]!.y).toBe(rows[1]!.y - rows[0]!.y);
    for (const r of [a, b, ...rows]) expect(r.x >= all[W]!.x && r.y >= all[W]!.y && r.x + r.w <= all[W]!.x + all[W]!.w && r.y + r.h <= all[W]!.y + all[W]!.h).toBe(true);
  };
  const corner = page.locator('g.resize-handles rect[data-handle="se"]');
  await dragBy(page, corner, 83, 61);
  const larger = await boxes(page);
  expect(larger[c1]!.w).toBeGreaterThan(dragged[c1]!.w);
  equal(larger);
  await button(page, "Fit").click(); // the enlarged grid may reach out of the pane
  await dragBy(page, corner, -900, -900);
  const smallest = await boxes(page);
  expect(smallest[c1]!.w).toBeLessThan(dragged[c1]!.w);
  equal(smallest);
  const label = await box(bar(page, c1).locator("text"));
  const column = await box(bar(page, c1).locator("rect"));
  expect(label.width).toBeLessThan(column.width);
  await dragBy(page, corner, -200, -200);
  expect(await boxes(page)).toEqual(smallest);

  await button(page, "Auto-layout").click();
  await expect.poll(async () => (await boxes(page))[W]!.x !== smallest[W]!.x || (await boxes(page))[W]!.y !== smallest[W]!.y).toBe(true);
  const { w, h } = (await boxes(page))[W]!;
  expect([w, h]).toEqual([smallest[W]!.w, smallest[W]!.h]);
});

test("AC-15 save and reopen", async ({ page, app, root }) => {
  // W is a grid from level 1 on, V from level 3 on; l2 and l4 tell the other levels apart.
  const more = `${individual("l2", undefined, 2)}${individual("l4", undefined, 4)}${individual("V")}${individual("c9", "C")}${individual("r9", "R")}:V :consistsOf :c9 , :r9 .\n${FACTS}`;
  const show = async (level: number) => {
    await page.locator("select.level").selectOption(String(level));
    await expect(nodeLocator(page, `${G}l2`)).toHaveCount(level >= 2 ? 1 : 0);
    await expect(nodeLocator(page, `${G}l4`)).toHaveCount(level >= 4 ? 1 : 0);
  };
  await open(page, app, root, more);
  await makeGrid(page);
  await dragBy(page, bar(page, r2).locator("text"), 37, 23);
  await show(2);
  await show(3);
  await nodeLocator(page, `${G}V`).click();
  await button(page, "Convert to grid").click();
  await expect(page.locator("g.grid")).toHaveCount(2);
  const files = () => Object.fromEntries(readdirSync(root).filter((n) => n.startsWith(FILE)).map((n) => [n, readFileSync(join(root, n), "utf8")]));
  const drawn = async () => {
    const all: string[] = [];
    for (const level of [4, 1, 2, 3]) {
      await show(level);
      await expect(page.locator("g.grid")).toHaveCount(level < 3 ? 1 : 2);
      all.push(await page.locator("g.viewport > g.frames").evaluate((g) => [...g.querySelectorAll("rect.bar-box, rect.frame-box, g.frame, circle.dot")].map((el) => [...el.attributes].filter((a) => a.name !== "class").map((a) => a.value).join(" ")).join("\n")));
    }
    return all;
  };
  const shown = await drawn();
  await save(page);
  const saved = files();
  expect(Object.keys(saved)).toHaveLength(5);
  expect(saved[FILE]).toBe(gridTtl(more));

  const again = await app([FILE]);
  await page.goto(again.url);
  await expect(frame(page)).toBeVisible();
  expect(await drawn()).toEqual(shown);
  await expect(page.locator(".banner")).toHaveCount(0);
  await save(page);
  expect(files()).toEqual(saved);
});

test("AC-3 screenshot", async ({ page, app, browserName }) => {
  test.skip(process.platform !== "darwin" || browserName !== "chromium", "the baseline is for Chromium on macOS, as in spec 0006");
  await openWithCli(page, app, "acme-b.owl.ttl");
  const platform = `${NS}AcmeAnalyticalPlatform`;
  await nodeLocator(page, platform).click();
  await expect(choice(page, "Columns")).toHaveValue(`${NS}Environment`);
  await button(page, "Convert to grid").click();
  await button(page, "Auto-layout").click();
  await expect(page.locator(".frames .frame")).toHaveCount(1);
  await button(page, "Fit").click();
  await page.locator("rect.background").click({ position: { x: 4, y: 4 } });
  const b = await box(frame(page, platform).locator("rect.frame-box"));
  const clip = { x: Math.floor(b.x) - 8, y: Math.floor(b.y) - 8, width: Math.ceil(b.width) + 16, height: Math.ceil(b.height) + 16 };
  await expect(page).toHaveScreenshot("acme-b-grid.png", { clip, maxDiffPixelRatio: 0.01 });
});
