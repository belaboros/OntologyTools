// Spec 0007 AC-12 (FR-1 - FR-6): the ACME ontology's promotion steps (acme-v5.owl.ttl, level 2)
// drawn with the shipped variant-b guide. The baseline is approved by the user against Variant B
// on the research page before it is committed (plan 0007 T22); Chromium on macOS only, as the
// spec 0006 frame screenshot.
import { expect, openWithCli, test } from "./support.ts";

test.use({ viewport: { width: 1600, height: 1100 } });

test("ACME v4 promotion steps in variant-b", async ({ page, app, browserName }) => {
  test.skip(process.platform !== "darwin" || browserName !== "chromium", "the baseline is for Chromium on macOS (plan 0007)");
  await openWithCli(page, app, "acme-v5.owl.ttl");
  await page.getByRole("button", { name: "Hide the source pane" }).click();
  await page.getByRole("button", { name: "Hide the details panel" }).click();
  await page.locator("select.level").selectOption("2");
  // Level 2 has no layout file, so it opens auto-laid out with the guide.
  await expect(page.locator("g.frame")).toHaveCount(2);
  await page.getByRole("button", { name: "Fit" }).click();
  // Wait for fonts, so text is measured and drawn in the guide's fonts or their fallbacks.
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("svg.diagram")).toHaveScreenshot("acme-promotion-variant-b.png", { maxDiffPixelRatio: 0.01 });
});
