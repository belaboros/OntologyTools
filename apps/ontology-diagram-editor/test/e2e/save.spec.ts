// AC-15, AC-16, AC-17: save, reopen after a restart, unsaved marker and confirmations. Since spec
// 0002 (FR-7) the level-1 layout is saved to `<name>.owl.ttl.L1.json`.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NS, dragBy, expect, geometry, nodeLocator, openWithCli, test } from "./support.ts";

const sha = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const mod = process.platform === "darwin" ? "Meta" : "Control";

test("Save writes `<name>.owl.ttl.L1.json`; `.ttl` sha256 unchanged", async ({ page, app, root }) => {
  const ttl = join(root, "acme-v2.owl.ttl");
  const before = sha(ttl);
  await openWithCli(page, app);
  await dragBy(page, nodeLocator(page, `${NS}Dashboard`).locator("rect.node-box"), 50, 20);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const layoutFile = join(root, "acme-v2.owl.ttl.L1.json");
  expect(existsSync(layoutFile)).toBe(true);
  const json = JSON.parse(readFileSync(layoutFile, "utf8"));
  expect(json.format).toBe("ontology-diagram-editor/layout");
  expect(json.version).toBe(3); // spec 0019 FR-11, ADR-1012
  expect(json.frames).toEqual({});
  expect(Object.keys(json.nodes)).toContain(`${NS}Dashboard`);
  expect(sha(ttl)).toBe(before);
});

test("restart server, reopen: every node box, route and label equals the saved file", async ({ page, app, root }) => {
  const first = await openWithCli(page, app);
  await dragBy(page, nodeLocator(page, `${NS}MLModel`).locator("rect.node-box"), -70, 45);
  await page.keyboard.press(`${mod}+s`);
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const saved = await geometry(page);
  await first.stop();
  const second = await app(["acme-v2.owl.ttl"]);
  await page.goto(second.url);
  await expect(page.locator("g.node").first()).toBeVisible();
  const reopened = await geometry(page);
  expect(reopened.nodes).toEqual(saved.nodes);
  expect(reopened.edges).toEqual(saved.edges);
  const file = JSON.parse(readFileSync(join(root, "acme-v2.owl.ttl.L1.json"), "utf8"));
  for (const [key, b] of Object.entries(reopened.nodes)) expect(file.nodes[key], key).toEqual(b);
  for (const [key, e] of Object.entries(reopened.edges)) expect(file.edges[key].points, key).toEqual(e.points);
  await expect(page.locator(".unsaved")).toHaveCount(0);
});

test("marker visible; opening another file asks; marker gone after Save", async ({ page, app }) => {
  await openWithCli(page, app);
  await dragBy(page, nodeLocator(page, `${NS}TDS`).locator("rect.node-box"), 40, 40);
  await expect(page.locator(".unsaved")).toBeVisible();
  let asked = 0;
  page.on("dialog", (dialog) => {
    asked++;
    void dialog.dismiss();
  });
  await page.getByRole("button", { name: "Open…" }).click();
  await page.locator(".file-browser li", { hasText: "labels.owl.ttl" }).click();
  await expect.poll(() => asked).toBe(1);
  await expect(page.locator(".file-name")).toContainText("acme-v2.owl.ttl");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
});
