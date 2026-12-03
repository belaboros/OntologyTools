import { expect, test } from "@playwright/test";
import { FILE_PORT, PICKER_PORT } from "../../playwright.config.ts";

// AC-1: started without a file, the app lists the .ttl files; started with one, the chat opens at once.
test("lists the files, opens one and answers with checked citations (AC-1, AC-7)", async ({ page }) => {
  await page.goto(`http://127.0.0.1:${PICKER_PORT}/`);
  await page.getByRole("button", { name: "acme-v2.owl.ttl" }).click();
  await expect(page.getByText(/486 stated/)).toBeVisible();
  await page.getByRole("textbox", { name: /question/i }).fill("What is a Dashboard?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByTestId("usage")).toBeVisible();
  const chips = page.getByTestId("chip");
  await expect(chips).toHaveCount(3);
  expect(await chips.evaluateAll((els) => els.map((e) => e.getAttribute("data-status")))).toEqual(["stated", "inferred", "unverified"]);
  await expect(page.getByRole("alert")).toContainText(/unverified evidence/i);
});

test("opens the file given on the command line at once (AC-1)", async ({ page }) => {
  await page.goto(`http://127.0.0.1:${FILE_PORT}/`);
  await expect(page.getByRole("textbox", { name: /question/i })).toBeVisible();
  await expect(page.getByText("acme-v2.owl.ttl", { exact: true })).toBeVisible();
});

test("refuses a request whose Host is not loopback (AC-1)", async ({ request }) => {
  const res = await request.get(`http://127.0.0.1:${PICKER_PORT}/api/files`, { headers: { host: `example.com:${PICKER_PORT}` } });
  expect(res.status()).toBe(403);
});
