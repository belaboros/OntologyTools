// Spec 0003 T10: Copy for draw.io in the real app and browser (AC-1, AC-2, AC-4, AC-5, AC-6, AC-14,
// AC-15). Clipboard tests run in Chromium only (useClipboard).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { c1, c2, G, gridTtl, r1, r2, r3, VIA, W } from "../support/grids.ts";
import { CANVAS, SHAPE, OUTLINE, SELECTED_EDGE, NS, dragBy, expect, geometry, nodeLocator, openWithCli, readClipboard, readCopied, writeClipboard, useClipboard, test } from "./support.ts";
import { budget } from "../support/perf-budget.ts";

const notice = (page: Page) => page.locator(".banner-info");
const copyButton = (page: Page) => page.getByRole("button", { name: "Copy for draw.io" });

async function copyWithButton(page: Page): Promise<string> {
  await copyButton(page).click();
  await expect(notice(page)).toContainText("for draw.io");
  return readClipboard(page);
}

test.beforeEach(async ({ page, browserName }) => {
  await useClipboard(page, browserName);
});

test("AC-1: Copy at level 1 holds one vertex per drawn shape and one connector per drawn edge", async ({ page, app }) => {
  await openWithCli(page, app);
  const drawn = await geometry(page);
  const copied = await readCopied(page, await copyWithButton(page));
  expect(copied.vertices.map((v) => v.iri).sort()).toEqual(Object.keys(drawn.nodes).sort());
  expect(copied.connectors).toBe(Object.keys(drawn.edges).length);
  expect(copied.vertices.some((v) => v.iri === `${NS}Status`)).toBe(false);
  await expect(notice(page)).toHaveText(`Copied ${copied.vertices.length} shapes and ${copied.connectors} edges for draw.io`);
});

test("AC-2: an unsaved move is copied", async ({ page, app }) => {
  await openWithCli(page, app);
  const before = await readCopied(page, await copyWithButton(page));
  const g0 = await geometry(page);
  await dragBy(page, nodeLocator(page, `${NS}TDS`).locator(OUTLINE), 40, 30, { exact: true });
  await expect(page.locator(".unsaved.current")).toBeVisible();
  const g1 = await geometry(page);
  const moved: [number, number] = [g1.nodes[`${NS}TDS`]!.x - g0.nodes[`${NS}TDS`]!.x, g1.nodes[`${NS}TDS`]!.y - g0.nodes[`${NS}TDS`]!.y];
  expect(moved).not.toEqual([0, 0]);
  await page.locator("rect.background").first().click({ position: { x: 5, y: 5 } });
  const after = await readCopied(page, await copyWithButton(page));
  const rel = (m: typeof before, iri: string): [number, number] => {
    const a = m.vertices.find((v) => v.iri === iri)!;
    const b = m.vertices.find((v) => v.iri === `${NS}Dashboard`)!;
    return [a.x - b.x, a.y - b.y];
  };
  const [bx, by] = rel(before, `${NS}TDS`);
  expect(rel(after, `${NS}TDS`)).toEqual([bx + moved[0], by + moved[1]]);
});

test("AC-4: edge selected keeps 'before' on the clipboard", async ({ page, app }) => {
  await openWithCli(page, app);
  await writeClipboard(page, "before");
  // Labels may overlap until the layout rules of the follow-up spec; click one that is on top.
  const point = await page.evaluate(() => {
    for (const label of document.querySelectorAll("g.edge .edge-label text")) {
      const r = label.getBoundingClientRect();
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
      if (document.elementFromPoint(x, y) === label) return [x, y] as const;
    }
    return undefined;
  });
  if (!point) throw new Error("every edge label is covered");
  await page.mouse.click(point[0], point[1]);
  await expect(page.locator(SELECTED_EDGE)).toHaveCount(1);
  await copyButton(page).click();
  await expect(notice(page)).toHaveText("An edge cannot be copied on its own. Select shapes, or nothing to copy the whole level.");
  expect(await readClipboard(page)).toBe("before");
});

test("AC-5: empty level keeps 'before'", async ({ page, app }) => {
  const running = await app(["external.owl.ttl"]);
  await page.goto(running.url);
  await expect(page.locator(".diagram-empty")).toBeVisible();
  await writeClipboard(page, "before");
  await copyButton(page).click();
  await expect(notice(page)).toHaveText("Nothing to copy at level 1: core.");
  expect(await readClipboard(page)).toBe("before");
});

test("AC-6: Cmd/Ctrl+C on the diagram equals the button", async ({ page, app }) => {
  await openWithCli(page, app);
  const byButton = await copyWithButton(page);
  await writeClipboard(page, "before");
  await page.locator(CANVAS).focus();
  await page.keyboard.press("ControlOrMeta+c");
  await expect.poll(() => readClipboard(page)).toBe(byButton);
});

test("AC-6: Cmd/Ctrl+C in the source pane copies source text", async ({ page, app }) => {
  await openWithCli(page, app);
  await writeClipboard(page, "before");
  const line = page.locator(".source .line", { hasText: ":Dashboard a owl:Class ;" });
  await line.click();
  const selected = await line.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString();
  });
  expect(selected).toContain(":Dashboard a owl:Class ;");
  await page.keyboard.press("ControlOrMeta+c");
  await expect.poll(() => readClipboard(page)).toBe(selected);
  await expect(notice(page)).toHaveCount(0);
});

test("AC-14: a refused clipboard write shows an error and changes nothing", async ({ page, app }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException("Denied by the test.", "NotAllowedError"));
  });
  await openWithCli(page, app);
  const before = await geometry(page);
  const toolbar = await page.locator(".toolbar").innerHTML();
  await copyButton(page).click();
  await expect(page.locator(".banner-error")).toContainText("Copy for draw.io failed: Denied by the test.");
  await expect(notice(page)).toHaveCount(0);
  expect(await page.locator(".toolbar").innerHTML()).toBe(toolbar);
  expect(await geometry(page)).toEqual(before);
});

test("AC-15: 200-element fixture at level 4: written within 1 s, twice identical", async ({ page, app }) => {
  await openWithCli(page, app, "large.owl.ttl");
  await page.locator("select.level").selectOption("4");
  // The fixture's 200 elements: at level 4, 80 shapes and the edges between them (perf.spec.ts).
  await expect(page.locator(SHAPE)).toHaveCount(80);
  const drawn = await geometry(page);
  await writeClipboard(page, "before");
  const started = Date.now();
  await copyButton(page).click();
  await expect(notice(page)).toBeVisible({ timeout: budget(1000) });
  expect(Date.now() - started).toBeLessThan(budget(1000));
  const first = await readClipboard(page);
  expect(first.startsWith("<mxGraphModel>")).toBe(true);
  await copyButton(page).click();
  await expect.poll(() => readClipboard(page)).toBe(first);
  const copied = await readCopied(page, first);
  expect(copied.vertices).toHaveLength(Object.keys(drawn.nodes).length);
  expect(copied.connectors).toBe(Object.keys(drawn.edges).length);
});

test("AC-17 (spec 0021) a selected grid is copied with its bars, a selected dot is refused", async ({ page, app, root }) => {
  writeFileSync(join(root, "mine.owl.ttl"), gridTtl(`${VIA}:r1 :via :c1 .\n`));
  await openWithCli(page, app, "mine.owl.ttl");
  await nodeLocator(page, W).click();
  await page.getByRole("button", { name: "Convert to grid" }).click();
  await page.getByRole("radio", { name: "Grey text" }).check();
  await page.getByRole("button", { name: "Copy for draw.io" }).click();
  await expect(page.locator(".banner-info")).toHaveText("Copied 6 shapes and 0 edges for draw.io");
  const { vertices } = await readCopied(page, await readClipboard(page));
  expect(vertices.map((v) => v.iri).sort()).toEqual([W, c1, c2, r1, r2, r3, `${G}via`].sort());
  await writeClipboard(page, "before");
  await page.getByRole("button", { name: "c1 × r1", exact: true }).click(); // the dot in the panel of the grid
  await page.locator(CANVAS).press("ControlOrMeta+c");
  await expect(page.locator(".banner-info")).toContainText("A dot cannot be copied on its own.");
  expect(await readClipboard(page)).toBe("before");
});
