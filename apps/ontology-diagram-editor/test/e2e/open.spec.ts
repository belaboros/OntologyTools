// AC-1, AC-2, AC-3, AC-4: start, open, two panes, acme v2 subclass edges.
import { NS, box, expect, nodeLocator, openWithCli, test } from "./support.ts";

test("UI loads at the printed URL", async ({ page, app }) => {
  const running = await app();
  expect(running.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
  await page.goto(running.url);
  await expect(page.locator(".toolbar")).toBeVisible();
});

test("opens the file given on the command line", async ({ page, app }) => {
  const running = await openWithCli(page, app);
  expect(running.url).toContain("#file=acme-v2.owl.ttl");
  await expect(page.locator(".file-name")).toContainText("acme-v2.owl.ttl");
});

test("opens a file picked in the file browser", async ({ page, app }) => {
  const running = await app();
  await page.goto(running.url);
  await page.locator(".file-browser li", { hasText: "acme-v2.owl.ttl" }).click();
  await expect(nodeLocator(page, `${NS}PlatformResource`)).toBeVisible();
  await expect(page.locator(".file-browser")).toHaveCount(0);
});

test("source left, diagram right", async ({ page, app, root }) => {
  await openWithCli(page, app);
  const source = await box(page.locator(".pane-source"));
  const diagram = await box(page.locator(".pane-diagram"));
  expect(source.x + source.width).toBeLessThanOrEqual(diagram.x + 1);
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(`${root}/acme-v2.owl.ttl`, "utf8");
  const lines = await page.locator(".source .line .code").allTextContents();
  expect(lines.join("\n")).toBe(text);
  await expect(page.locator(".source [contenteditable], .source textarea")).toHaveCount(0);
});

test("acme v2 diagram shows subclass edges", async ({ page, app }) => {
  await openWithCli(page, app);
  for (const sub of ["TDS", "Dashboard", "MLModel", "AnalyticalApplication", "AIModel", "AIApplication"]) {
    const key = `subclass ${NS}${sub} http://www.w3.org/2000/01/rdf-schema#subClassOf ${NS}PlatformResource`;
    await expect(page.locator(`g.edge[data-key="${key}"] path.route`)).toHaveCount(1);
  }
});
