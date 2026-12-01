// Spec 0004: hasValue edges on screen, in the SVG export, through save and reopen, on reload, and
// the read-only promise (AC-7, AC-9, AC-10, AC-15). The fixture opens at level 1.
import type { Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dragBy, expect, geometry, nodeLocator, openWithCli, test } from "./support.ts";

const H = "http://example.org/hv#";
const FILE = "has-value.owl.ttl";
const VALUE_KEY = `value ${H}PlatformResource ${H}createdIn ${H}LAB`;
const MARKED = "owl:hasValue :LAB ; :level 1 ]";
const UNMARKED = "owl:hasValue :LAB ]";
const WATCH_TIMEOUT = 15_000;

const edgeLocator = (page: Page, key: string) => page.locator(`g.edge[data-key="${key}"]`);
const sha256 = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

interface EdgeLook {
  stroke: string;
  width: string;
  dash: string;
  marker: string | null;
  label: string;
}

/**
 * Computed look of the first some and only edge and of the value edge VALUE_KEY inside
 * `rootSelector`. All three start at a class: an edge takes its source shape's colour (spec 0007
 * FR-3), so only edges whose sources are of the same kind look the same.
 */
function edgeLooks(page: Page, rootSelector: string): Promise<Record<string, EdgeLook>> {
  return page.evaluate(([selector, valueKey]) => {
    const root = document.querySelector(selector)!;
    const look = (kind: string) => {
      const g = kind === "value" ? root.querySelector(`g.edge[data-key="${valueKey}"]`)! : root.querySelector(`g.edge.edge-${kind}`)!;
      const route = getComputedStyle(g.querySelector("path.route")!);
      return {
        stroke: route.stroke,
        width: route.strokeWidth,
        dash: route.strokeDasharray,
        marker: g.querySelector("path.route")!.getAttribute("marker-end"),
        label: getComputedStyle(g.querySelector("text.edge-label")!).fill,
      };
    };
    return { some: look("some"), only: look("only"), value: look("value") };
  }, [rootSelector, VALUE_KEY] as const);
}

test("AC-7: some, only and value edges have equal stroke, dash, marker and label colour on screen and in the exported SVG", async ({ page, app }) => {
  await openWithCli(page, app, FILE);
  await expect(edgeLocator(page, VALUE_KEY)).toBeVisible();
  const screen = await edgeLooks(page, "svg.diagram");
  expect(screen.value).toEqual(screen.some);
  expect(screen.value).toEqual(screen.only);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export SVG" }).click();
  const svg = readFileSync((await (await download).path())!, "utf8");
  expect(svg).toContain("created in value");
  await page.evaluate((text) => {
    const holder = document.createElement("div");
    holder.id = "exported";
    holder.innerHTML = text;
    document.body.append(holder);
  }, svg);
  const exported = await edgeLooks(page, "#exported svg");
  expect(exported.value).toEqual(exported.some);
  expect(exported.value).toEqual(exported.only);
  expect(exported.value).toEqual(screen.value);
});

test("AC-9: move label, save, reopen → label kept; click edge → details", async ({ page, app, root }) => {
  const first = await openWithCli(page, app, FILE);
  const edge = edgeLocator(page, VALUE_KEY);
  await expect(edge).toBeVisible();
  const before = (await geometry(page)).edges[VALUE_KEY]!;
  await dragBy(page, edge.locator("text.edge-label"), 40, -25);
  const moved = (await geometry(page)).edges[VALUE_KEY]!;
  expect(moved.label).not.toEqual(before.label);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  expect(readFileSync(join(root, `${FILE}.L1.json`), "utf8")).toContain(VALUE_KEY);
  await first.stop();

  await openWithCli(page, app, FILE);
  const reopened = (await geometry(page)).edges[VALUE_KEY]!;
  expect(reopened).toEqual(moved);

  await edgeLocator(page, VALUE_KEY).locator("text.edge-label").click();
  await expect(edgeLocator(page, VALUE_KEY)).toHaveClass(/selected/);
  const facts = page.locator(".details section.value-edge");
  await expect(facts).toContainText("created in");
  await expect(facts).toContainText("LAB");
  await expect(facts).toContainText("PlatformResource");
  await expect(facts).toContainText("Level 1 (core)");
});

test("AC-10: adding :level 1 on disk draws and routes the edge, nodes unmoved, '1 new'", async ({ page, app, root }) => {
  const ttl = join(root, FILE);
  const marked = readFileSync(ttl, "utf8");
  writeFileSync(ttl, marked.replace(MARKED, UNMARKED));
  const watching = page.waitForResponse((r) => r.url().includes("/api/watch"));
  await openWithCli(page, app, FILE);
  await watching;
  await expect(edgeLocator(page, VALUE_KEY)).toHaveCount(0);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const saved = await geometry(page);

  writeFileSync(ttl, marked);
  await expect(edgeLocator(page, VALUE_KEY)).toBeVisible({ timeout: WATCH_TIMEOUT });
  await expect(page.locator(".banner-merge")).toContainText("1 new, 0 removed");
  const reloaded = await geometry(page);
  expect(reloaded.nodes).toEqual(saved.nodes);
  const route = reloaded.edges[VALUE_KEY]!.points;
  expect(route.length).toBeGreaterThanOrEqual(2);
  // The shipped guide draws straight lines (spec 0007 FR-6): the route runs from border to border.
  const onBorder = ([x, y]: [number, number], b: { x: number; y: number; w: number; h: number }) =>
    ((x === b.x || x === b.x + b.w) && y >= b.y && y <= b.y + b.h) || ((y === b.y || y === b.y + b.h) && x >= b.x && x <= b.x + b.w);
  expect(onBorder(route[0]!, reloaded.nodes[`${H}PlatformResource`]!)).toBe(true);
  expect(onBorder(route.at(-1)!, reloaded.nodes[`${H}LAB`]!)).toBe(true);
  await expect(nodeLocator(page, `${H}LAB`)).toBeVisible();
});

test("AC-15: .ttl sha256 unchanged; layout file format and its current version (2 since spec 0006, ADR-0007)", async ({ page, app, root }) => {
  const ttl = join(root, FILE);
  const hash = sha256(ttl);
  await openWithCli(page, app, FILE);
  await expect(edgeLocator(page, VALUE_KEY)).toBeVisible();
  await page.getByRole("button", { name: "Auto-layout" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  expect(sha256(ttl)).toBe(hash);
  const layout = JSON.parse(readFileSync(join(root, `${FILE}.L1.json`), "utf8")) as { format: string; version: number; edges: Record<string, unknown> };
  expect(layout.format).toBe("ontology-diagram-editor/layout");
  expect(layout.version).toBe(2);
  expect(Object.keys(layout.edges)).toContain(VALUE_KEY);
});
