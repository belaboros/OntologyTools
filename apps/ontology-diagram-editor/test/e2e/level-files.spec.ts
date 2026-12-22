// Spec 0002 AC-7, AC-8, AC-22: one layout file per level next to the ontology, restored exactly
// after a restart, merged when the ontology changed, and saved level by level.
import { createHash } from "node:crypto";
import { appendFileSync, chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUTLINE, NS, dragBy, expect, geometry, nodeLocator, openWithCli, test } from "./support.ts";

const sha = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const LEGACY = JSON.stringify({ format: "ontology-diagram-editor/layout", version: 1, nodes: { [`${NS}Dashboard`]: { x: 77777, y: 77777, w: 100, h: 32 } }, edges: {} });

test("save writes L1 and L4 only with visible keys; legacy x.owl.layout.json unchanged and without effect", async ({ page, app, root }) => {
  const legacy = join(root, "acme-v2.owl.layout.json");
  writeFileSync(legacy, LEGACY);
  const before = sha(legacy);
  await openWithCli(page, app);
  expect((await geometry(page)).nodes[`${NS}Dashboard`]!.x).not.toBe(77777);
  await dragBy(page, nodeLocator(page, `${NS}Dashboard`).locator(OUTLINE), 50, 20);
  await page.locator("select.level").selectOption("4");
  await expect(nodeLocator(page, `${NS}Status`)).toBeVisible();
  await dragBy(page, nodeLocator(page, `${NS}Status`).locator(OUTLINE), -40, 30);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const file = (n: number) => join(root, `acme-v2.owl.ttl.L${n}.json`);
  expect([1, 2, 3, 4].map((n) => existsSync(file(n)))).toEqual([true, false, false, true]);
  const l1 = JSON.parse(readFileSync(file(1), "utf8"));
  expect(Object.keys(l1.nodes)).toContain(`${NS}Dashboard`);
  expect(Object.keys(l1.nodes)).not.toContain(`${NS}Status`);
  expect(Object.keys(JSON.parse(readFileSync(file(4), "utf8")).nodes)).toContain(`${NS}Status`);
  expect(sha(legacy)).toBe(before);
});

test("restart restores L1 and L4 exactly; added level-1 class → '1 new, 0 removed'", async ({ page, app, root }) => {
  const first = await openWithCli(page, app);
  await dragBy(page, nodeLocator(page, `${NS}MLModel`).locator(OUTLINE), -70, 45);
  const level1 = await geometry(page);
  await page.locator("select.level").selectOption("4");
  await expect(nodeLocator(page, `${NS}Status`)).toBeVisible();
  await dragBy(page, nodeLocator(page, `${NS}DRAFT`).locator(OUTLINE), 60, -30);
  const level4 = await geometry(page);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  await first.stop();

  const second = await openWithCli(page, app);
  const reopened1 = await geometry(page);
  expect(reopened1.nodes).toEqual(level1.nodes);
  expect(reopened1.edges).toEqual(level1.edges);
  await page.locator("select.level").selectOption("4");
  await expect(nodeLocator(page, `${NS}Status`)).toBeVisible();
  const reopened4 = await geometry(page);
  expect(reopened4.nodes).toEqual(level4.nodes);
  expect(reopened4.edges).toEqual(level4.edges);
  await expect(page.locator(".unsaved")).toHaveCount(0);
  await second.stop();

  appendFileSync(join(root, "acme-v2.owl.ttl"), "\n:Brand a owl:Class ; :level 1 .\n");
  await openWithCli(page, app);
  await expect(page.locator(".banner-merge")).toContainText("1 new, 0 removed");
  const merged = await geometry(page);
  for (const [key, b] of Object.entries(level1.nodes)) expect(merged.nodes[key], key).toEqual(b);
  await expect(nodeLocator(page, `${NS}Brand`)).toBeVisible();
});

test("read-only L2.json: error names level 2, L1 saved, L2 stays unsaved", async ({ page, app, root }) => {
  const l2 = join(root, "acme-v2.owl.ttl.L2.json");
  await openWithCli(page, app);
  await page.locator("select.level").selectOption("2");
  // Level 2 is laid out in the background; a save before that would leave it unsaved.
  await expect(page.locator(".unsaved.current")).toContainText("also L1");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const saved = readFileSync(l2, "utf8");
  chmodSync(l2, 0o444);
  try {
    await dragBy(page, nodeLocator(page, `${NS}Dashboard`).locator(OUTLINE), 50, 20);
    await page.locator("select.level").selectOption("1");
    await dragBy(page, nodeLocator(page, `${NS}Dashboard`).locator(OUTLINE), -30, 40);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator(".banner-save-failed")).toContainText("level 2 (basic)");
    await expect(page.locator(".banner-save-failed")).toContainText("read-only");
    await expect(page.locator(".unsaved")).toContainText("L2 unsaved");
    await expect(page.locator(".unsaved.current")).toHaveCount(0);
    expect(readFileSync(l2, "utf8")).toBe(saved);
    expect(JSON.parse(readFileSync(join(root, "acme-v2.owl.ttl.L1.json"), "utf8")).nodes).toHaveProperty([`${NS}Dashboard`]);
  } finally {
    chmodSync(l2, 0o644);
  }
});
