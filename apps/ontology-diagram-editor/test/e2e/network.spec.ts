// AC-25 (NFR security): no request leaves localhost during open, auto-layout, save and export.
import { NS, dragBy, expect, nodeLocator, test } from "./support.ts";

test("every request goes to 127.0.0.1 during open, layout, save and export", async ({ page, app }) => {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  const running = await app(["acme-v2.owl.ttl"]);
  await page.goto(running.url);
  await expect(page.locator("g.node").first()).toBeVisible();
  await page.getByRole("button", { name: "Auto-layout" }).click();
  await dragBy(page, nodeLocator(page, `${NS}TDS`).locator("rect"), 30, 30);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export SVG" }).click();
  await download;
  expect(urls.length).toBeGreaterThan(3);
  const foreign = urls.filter((u) => {
    const url = new URL(u);
    return !(url.protocol === "blob:" || url.protocol === "data:" || url.hostname === "127.0.0.1");
  });
  expect(foreign).toEqual([]);
});
