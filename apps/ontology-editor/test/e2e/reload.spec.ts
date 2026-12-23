// AC-18, AC-19, AC-22: merge report on reopen, reload on external edits, parse errors. Added classes
// carry `:level 1` so they are visible at level 1, where a file opens (spec 0002 FR-2).
import type { Page } from "@playwright/test";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CANVAS, SHAPE, NS, expect, geometry, nodeLocator, openWithCli, test } from "./support.ts";

const mod = process.platform === "darwin" ? "Meta" : "Control";


/** The file watcher reports a change within a second when idle; a busy machine can take longer (review T27). */
const WATCH_TIMEOUT = 15_000;

/** Opens the file and waits until the server watches it, so an edit right after cannot be missed (review T27). */
async function openWatched(page: Page, app: Parameters<typeof openWithCli>[1]): Promise<void> {
  const watching = page.waitForResponse((r) => r.url().includes("/api/watch"));
  await openWithCli(page, app);
  await watching;
}
test("reopen after edit shows '1 new, 1 removed'", async ({ page, app, root }) => {
  const ttl = join(root, "acme-v2.owl.ttl");
  const original = readFileSync(ttl, "utf8");
  writeFileSync(ttl, original + "\n:Retired a owl:Class ; :level 1 .\n");
  const first = await openWithCli(page, app);
  await page.keyboard.press(`${mod}+s`);
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const saved = await geometry(page);
  await first.stop();
  writeFileSync(ttl, original + "\n:Brand a owl:Class ; :level 1 .\n");
  const second = await app(["acme-v2.owl.ttl"]);
  await page.goto(second.url);
  await expect(page.locator(".banner")).toContainText("1 new, 1 removed");
  const reopened = await geometry(page);
  for (const [key, b] of Object.entries(saved.nodes)) if (key !== `${NS}Retired`) expect(reopened.nodes[key], key).toEqual(b);
  await expect(nodeLocator(page, `${NS}Brand`)).toBeVisible();
  await expect(nodeLocator(page, `${NS}Retired`)).toHaveCount(0);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const file = readFileSync(join(root, "acme-v2.owl.ttl.L1.json"), "utf8");
  expect(file).not.toContain(`${NS}Retired`);
  expect(file).toContain(`${NS}Brand`);
});

// An auto-laid-out level counts as unsaved (plan 0002), so a reload asks first; these tests accept.
test("external edit updates source and diagram", async ({ page, app, root }) => {
  page.on("dialog", (dialog) => void dialog.accept());
  await openWatched(page, app);
  appendFileSync(join(root, "acme-v2.owl.ttl"), "\n:AddedOutside a owl:Class ;\n    rdfs:label \"Added outside\"@en ;\n    :level 1 .\n");
  await expect(nodeLocator(page, `${NS}AddedOutside`)).toBeVisible({ timeout: WATCH_TIMEOUT });
  await expect(page.locator(".source")).toContainText(":AddedOutside a owl:Class ;");
});

test("broken file on open: error + line, no diagram", async ({ page, app, root }) => {
  writeFileSync(join(root, "broken.owl.ttl"), "@prefix : <http://x#> .\n:a a :B .\n:c :d\n");
  const running = await app(["broken.owl.ttl"]);
  await page.goto(running.url);
  await expect(page.locator(".parse-error")).toContainText("Line 4");
  await expect(page.locator(".source")).toContainText(":c :d");
  await expect(page.locator(CANVAS)).toHaveCount(0);
});

test("broken on disk: banner + old diagram; fixed: updated, banner gone", async ({ page, app, root }) => {
  const ttl = join(root, "acme-v2.owl.ttl");
  const good = readFileSync(ttl, "utf8");
  page.on("dialog", (dialog) => void dialog.accept());
  await openWatched(page, app);
  const nodes = await page.locator(SHAPE).count();
  writeFileSync(ttl, good + "\n:broken :statement\n");
  await expect(page.locator(".banner-parse-error")).toContainText("no longer parses", { timeout: WATCH_TIMEOUT });
  await expect(page.locator(SHAPE)).toHaveCount(nodes);
  writeFileSync(ttl, good + "\n:Fixed a owl:Class ; :level 1 .\n");
  await expect(nodeLocator(page, `${NS}Fixed`)).toBeVisible({ timeout: WATCH_TIMEOUT });
  await expect(page.locator(".banner-parse-error")).toHaveCount(0);
});
