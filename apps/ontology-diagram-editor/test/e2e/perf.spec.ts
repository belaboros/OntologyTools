// AC-10 (NFR size): the 200-element fixture opens and is laid out within 3 s. Since spec 0002 a file
// opens at level 1 (a quarter of the fixture); level 4 shows all 200 elements, also within 3 s.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { v5Level2File } from "../support/frames.ts";
import { largeOntology, levelOf } from "../fixtures/generate-large.ts";
import { dragBy, expect, test } from "./support.ts";

test("opening the 200-element fixture renders within 3 s", async ({ page, app }) => {
  const running = await app(["large.owl.ttl"]);
  const { text } = largeOntology();
  const nodes = (text.match(/ a owl:(Class|NamedIndividual)/g) ?? []).length;
  const level1 = (text.match(/^:[CI](\d+) a owl:(Class|NamedIndividual)/gm) ?? []).filter((m) => levelOf(Number(/\d+/.exec(m)![0])) === 1).length;
  const started = Date.now();
  await page.goto(running.url);
  await expect(page.locator("g.node")).toHaveCount(level1, { timeout: 3000 });
  expect(Date.now() - started).toBeLessThan(3000);
  const switched = Date.now();
  await page.locator("select.level").selectOption("4");
  await expect(page.locator("g.node")).toHaveCount(nodes, { timeout: 3000 });
  expect(Date.now() - switched).toBeLessThan(3000);
  expect(await page.locator("g.edge").count()).toBeGreaterThanOrEqual(120);
});

// Spec 0004 AC-14: the 200-element fixture with 20 marked hasValue restrictions and no layout file
// opens within 3 s at level 1, and level 4 (every node and edge, the 20 value edges included) is
// placed and routed within 3 s.
test("AC-14: 200-element fixture + 20 marked hasValue opens and lays out within 3 s", async ({ page, app }) => {
  const running = await app(["large-has-value.owl.ttl"]);
  const { text } = largeOntology({ hasValue: 20 });
  const nodes = (text.match(/ a owl:(Class|NamedIndividual)/g) ?? []).length;
  const started = Date.now();
  await page.goto(running.url);
  await expect(page.locator("g.node").first()).toBeVisible({ timeout: 3000 });
  expect(Date.now() - started).toBeLessThan(3000);
  const switched = Date.now();
  await page.locator("select.level").selectOption("4");
  await expect(page.locator("g.node")).toHaveCount(nodes, { timeout: 3000 });
  await expect(page.locator("g.edge.edge-value")).toHaveCount(20, { timeout: 3000 });
  expect(Date.now() - switched).toBeLessThan(3000);
  // Every value edge has a route of at least two points (path data "M x y L x y …").
  const routes = await page.locator("g.edge.edge-value path.route").evaluateAll((paths) => paths.map((p) => p.getAttribute("d") ?? ""));
  for (const d of routes) {
    expect(d.startsWith("M")).toBe(true);
    expect(d.split(" L").length).toBeGreaterThanOrEqual(2);
  }
});

// Spec 0006 NFR speed: ACME v5 at level 2 (two frames, ELK compound layout) shows within the same
// 3 s budget as the 200-element fixture, and as fast as v4's content without frames (v3 + v4 facts).
test("spec 0006: v5 at level 2 with frames opens within 3 s", async ({ page, app, root }) => {
  writeFileSync(join(root, "acme-v5.owl.ttl.L2.json"), v5Level2File());
  const running = await app(["acme-v5.owl.ttl"]);
  await page.goto(running.url);
  await expect(page.locator("g.node").first()).toBeVisible({ timeout: 3000 });
  const started = Date.now();
  await page.locator("select.level").selectOption("2");
  await expect(page.locator("g.frame")).toHaveCount(2, { timeout: 3000 });
  expect(Date.now() - started).toBeLessThan(3000);
  const laidOut = Date.now();
  await page.getByRole("button", { name: "Auto-layout" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled({ timeout: 3000 });
  expect(Date.now() - laidOut).toBeLessThan(3000);
});

// Spec 0002 AC-23: with a saved layout for every level, each level switch shows within 1 s.
test("switching levels on the 200-element fixture < 1 s each", async ({ page, app }) => {
  const first = await app(["large.owl.ttl"]);
  await page.goto(first.url);
  await expect(page.locator("g.node").first()).toBeVisible();
  const select = page.locator("select.level");
  for (const level of [2, 3, 4]) {
    await select.selectOption(String(level));
    await expect(page.locator("g.node")).toHaveCount(20 * level);
  }
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  await first.stop();
  const second = await app(["large.owl.ttl"]);
  await page.goto(second.url);
  await expect(page.locator("g.node").first()).toBeVisible();
  // levelOf gives every class and individual level (i % 4) + 1: 15 classes + 5 individuals per level.
  for (const level of [4, 2, 3, 1, 4]) {
    const started = Date.now();
    await select.selectOption(String(level));
    await expect(page.locator("g.node")).toHaveCount(20 * level, { timeout: 1000 });
    expect(Date.now() - started, `level ${level}`).toBeLessThan(1000);
  }
});

// Spec 0002 AC-12: auto-layout of level 1 on the 200-element fixture within 3 s.
test("auto-layout level 1", async ({ page, app }) => {
  const running = await app(["large.owl.ttl"]);
  await page.goto(running.url);
  await expect(page.locator("g.node").first()).toBeVisible();
  await dragBy(page, page.locator("g.node rect.node-box").first(), 400, 300);
  await expect(page.locator(".unsaved")).toBeVisible();
  const before = await page.locator("g.node").evaluateAll((gs) => gs.map((g) => g.getAttribute("transform")).join());
  const started = Date.now();
  await page.getByRole("button", { name: "Auto-layout" }).click();
  await expect.poll(() => page.locator("g.node").evaluateAll((gs) => gs.map((g) => g.getAttribute("transform")).join()), { timeout: 3000 }).not.toBe(before);
  expect(Date.now() - started).toBeLessThan(3000);
});

// Spec 0002 NFR speed (T22): dragging a selection of at least 50 shapes stays smooth: every pointer
// move of the drag is previewed in well under a frame budget of 50 ms on average.
test("dragging 60 selected shapes stays smooth", async ({ page, app }) => {
  const running = await app(["large.owl.ttl"]);
  await page.goto(running.url);
  await expect(page.locator("g.node").first()).toBeVisible();
  await page.locator("select.level").selectOption("3");
  await expect(page.locator("g.node")).toHaveCount(60);
  await page.getByRole("button", { name: "Fit" }).click();
  await page.locator("svg.diagram").focus();
  await page.keyboard.press("ControlOrMeta+a");
  await expect(page.locator("g.node.selected")).toHaveCount(60);
  const first = page.locator("g.node rect.node-box").first();
  const b = await first.boundingBox();
  const [x, y] = [b!.x + b!.width / 2, b!.y + b!.height / 2];
  const before = await first.evaluate((r) => r.parentElement!.getAttribute("transform"));
  await page.mouse.move(x, y);
  await page.mouse.down();
  const steps = 40;
  const started = Date.now();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x + i * 3, y + i * 2);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
  }
  const perMove = (Date.now() - started) / steps;
  await page.mouse.up();
  expect(perMove).toBeLessThan(50);
  expect(await first.evaluate((r) => r.parentElement!.getAttribute("transform"))).not.toBe(before);
});

// Spec 0023 AC-18: dragging the end of an arrow around its shape, with all elements of the fixture drawn, has
// the same budget.
test("dragging an arrow's end stays smooth", async ({ page, app }) => {
  const running = await app(["large.owl.ttl"]);
  await page.goto(running.url);
  await expect(page.locator("g.node").first()).toBeVisible();
  await page.locator("select.level").selectOption("4");
  await expect(page.locator("g.node")).toHaveCount(80);
  await page.getByRole("button", { name: "Fit" }).click();
  // The first label that nothing covers.
  const key = await page.locator("g.edge:has(text.edge-label)").evaluateAll((edges) => {
    const free = edges.find((g) => {
      const r = g.querySelector("text.edge-label")!.getBoundingClientRect();
      return g.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
    return free?.getAttribute("data-key");
  });
  const edge = page.locator(`g.edge[data-key="${key}"]`);
  await edge.locator("text.edge-label").click();
  const handle = page.locator('.end-handle[data-end="target"]');
  const b = await handle.boundingBox();
  const [x, y] = [b!.x + b!.width / 2, b!.y + b!.height / 2];
  const route = () => edge.locator("path.route").getAttribute("d");
  const before = await route();
  await page.mouse.move(x, y);
  await page.mouse.down();
  const steps = 40;
  const started = Date.now();
  for (let i = 1; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    await page.mouse.move(x + 60 * Math.sin(angle), y + 60 * (1 - Math.cos(angle)) + 10);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
    if (i === steps / 2) expect(await route()).not.toBe(before);
  }
  const perMove = (Date.now() - started) / steps;
  await page.mouse.up();
  expect(perMove).toBeLessThan(50);
});
