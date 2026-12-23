// Spec 0002 AC-2, AC-3, AC-6: the level selector, what each level draws, and a source click on an
// element hidden at the current level.
import { SELECTED_SHAPE, NS, expect, nodeLocator, openWithCli, test } from "./support.ts";

test("opens at level 1", async ({ page, app }) => {
  await openWithCli(page, app);
  const select = page.locator("select.level");
  await expect(select).toHaveValue("1");
  await expect(select.locator("option")).toHaveText(["1: core", "2: basic", "3: detailed", "4: technical"]);
  await select.selectOption("3");
  // Auto-laid-out levels count as unsaved (plan 0002), so opening another file asks first.
  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Open…" }).click();
  await page.locator(".file-browser li", { hasText: "labels.owl.ttl" }).click();
  await expect(page.locator(".file-name")).toContainText("labels.owl.ttl");
  await expect(select).toHaveValue("1");
});

test("acme at level 1 and 4", async ({ page, app }) => {
  await openWithCli(page, app);
  const status = ["Status", "FROM_SOURCE_ONTOLOGY", "DRAFT", "CONFIRMED", "EXCLUDED"];
  await expect(nodeLocator(page, `${NS}AcmeAnalyticalPlatform`)).toBeVisible();
  await expect(nodeLocator(page, `${NS}PlatformService`)).toBeVisible();
  for (const local of status) await expect(nodeLocator(page, NS + local), local).toHaveCount(0);
  await page.locator("select.level").selectOption("4");
  for (const local of [...status, "AcmeAnalyticalPlatform", "PlatformService"]) await expect(nodeLocator(page, NS + local), local).toBeVisible();
});

test("source click on hidden :DRAFT names level 4 and keeps level 1", async ({ page, app }) => {
  await openWithCli(page, app);
  await page.locator(".source .line", { hasText: ":DRAFT a owl:NamedIndividual, :Status ;" }).click();
  await expect(page.locator(".banner-hidden")).toContainText("level 4 (technical)");
  await expect(page.locator(SELECTED_SHAPE)).toHaveCount(0);
  await expect(page.locator("select.level")).toHaveValue("1");
});
