// AC-24: Export SVG.
import { readFileSync } from "node:fs";
import { expect, openWithCli, test } from "./support.ts";

test("Export SVG downloads a parseable SVG with every label", async ({ page, app }) => {
  await openWithCli(page, app);
  const labels = await page.locator("g.shape text, .edge-label text").allTextContents();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export SVG" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("acme-v2.owl.svg");
  const svg = readFileSync((await file.path())!, "utf8");
  const parsed = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    return { error: doc.querySelector("parsererror") !== null, texts: [...doc.querySelectorAll("text")].map((t) => t.textContent), overlays: doc.querySelectorAll(".selection-outline, .end-handle, .resize-handle, .edge-band").length };
  }, svg);
  expect(parsed.error).toBe(false);
  expect(parsed.overlays).toBe(0);
  for (const label of labels) expect(parsed.texts).toContain(label);
});
