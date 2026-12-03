import { expect, test } from "@playwright/test";
import { PICKER_PORT } from "../../playwright.config.ts";

test("shows the inconsistency with its chain when the file loads (AC-17)", async ({ page }) => {
  await page.goto(`http://127.0.0.1:${PICKER_PORT}/`);
  await page.getByRole("button", { name: "inconsistent.ttl" }).click();
  const notice = page.getByRole("region", { name: /inconsistent/i });
  await expect(notice).toContainText("cax-dw");
  await expect(notice).toContainText(":Tom a :Cat");
  await expect(notice).toContainText("cax-sco");
});
