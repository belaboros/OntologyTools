import { expect, test } from "@playwright/test";
import { PICKER_PORT } from "../../playwright.config.ts";

test("shows a syntax error with its line and starts no chat (AC-2)", async ({ page }) => {
  await page.goto(`http://127.0.0.1:${PICKER_PORT}/`);
  await page.getByRole("button", { name: "syntax-error.ttl" }).click();
  await expect(page.getByRole("alert")).toContainText(/line \d+/);
  await expect(page.getByRole("textbox", { name: /question/i })).toHaveCount(0);
});
