import { expect, test, type Page } from "@playwright/test";
import { LAYOUT_PORT } from "../../playwright.config.ts";

// Spec 0009: the options panel (FR-11), the legend (FR-8) and the settings kept in localStorage (FR-14).
const URL = `http://127.0.0.1:${LAYOUT_PORT}/`;
const KEY = "domain-ai-expert.settings";

async function start(page: Page) {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto(URL);
  await expect(page.getByRole("textbox", { name: /question/i })).toBeVisible();
  return page.getByRole("complementary", { name: "Options" });
}

async function ask(page: Page) {
  const sent = page.waitForRequest((r) => r.url().endsWith("/api/chat"));
  await page.getByRole("textbox", { name: /question/i }).fill("Which environments are there?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByTestId("usage").last()).toBeVisible();
  return (await sent).postDataJSON() as { level: number; showTechnical: boolean };
}

async function openElement(page: Page) {
  await ask(page);
  const chip = page.getByTestId("chip").first();
  if ((await chip.evaluate((el) => el.tagName)) === "BUTTON") await chip.click();
  await page.getByTestId("chip").first().getByRole("button", { name: ":LAB", exact: true }).click();
  await expect(page.getByRole("complementary", { name: /element/i })).toBeVisible();
}

test("the options panel lists its controls in order and each works (AC-14)", async ({ page }) => {
  const options = await start(page);
  const text = (await options.textContent()) ?? "";
  const order = ["acme-v2.owl.ttl", "stated,", "Choose another file", "New conversation", "Export", "Teacher level", "Show technical", "Detail level", "Legend"];
  const at = order.map((t) => text.indexOf(t));
  expect(at.every((i) => i >= 0)).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);

  // Teacher level and show technical go with the question; detail level changes the chips.
  await options.getByRole("combobox", { name: /teacher level/i }).selectOption("1");
  await options.getByRole("checkbox", { name: /show technical/i }).check();
  expect(await ask(page)).toMatchObject({ level: 1, showTechnical: true });
  await expect(page.getByTestId("chip").first()).toHaveText("▸");
  await options.getByRole("combobox", { name: /detail level/i }).selectOption("3");
  await expect(page.getByTestId("chip").first()).toContainText("stated");

  // Export downloads the conversation as Markdown.
  const download = page.waitForEvent("download");
  await options.getByRole("link", { name: "Export" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.md$/);

  // New conversation clears the turns.
  await options.getByRole("button", { name: "New conversation" }).click();
  await expect(page.getByTestId("turn")).toHaveCount(0);

  // Choose another file goes back to the picker.
  await options.getByRole("button", { name: "Choose another file" }).click();
  await expect(page.getByRole("region", { name: /choose an ontology/i })).toBeVisible();
});

test("the legend is open on a first visit, lists the five entries, and stays folded after a reload (AC-10)", async ({ page }) => {
  await start(page);
  const legend = page.getByTestId("legend");
  await expect(legend).toHaveAttribute("open", "");
  const items = legend.locator("li");
  await expect(items).toHaveCount(5);
  await expect(items.nth(0)).toContainText(/stated.*green/);
  await expect(items.nth(1)).toContainText(/inferred.*blue/);
  await expect(items.nth(2)).toContainText(/unverified.*red/);
  await expect(items.nth(3)).toContainText(/steps.*grey/);
  await expect(items.nth(4)).toContainText("⚠");
  await legend.locator("summary").click();
  await expect(legend).not.toHaveAttribute("open", "");
  // The details element's toggle event (which stores the choice) arrives a task after the click.
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), KEY)).toContain('"legendOpen":false');
  await page.reload();
  await expect(page.getByTestId("legend")).toBeVisible();
  await expect(page.getByTestId("legend")).not.toHaveAttribute("open", "");
});

test("settings survive a reload and a browser restart (AC-19)", async ({ page, browser }) => {
  const options = await start(page);
  await options.getByRole("combobox", { name: /detail level/i }).selectOption("2");
  await options.getByRole("combobox", { name: /teacher level/i }).selectOption("1");
  await options.getByRole("checkbox", { name: /show technical/i }).check();
  const handle = page.getByTestId("handle-options");
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  // Widen the element panel (it shows once an IRI is clicked): ← on its inner (left) edge grows it.
  await openElement(page);
  await page.getByTestId("handle-element").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: /^fold options panel/i }).click();

  const check = async (p: Page) => {
    await expect(p.getByRole("button", { name: /unfold options panel/i })).toBeVisible();
    await p.getByRole("button", { name: /unfold options panel/i }).click();
    const o = p.getByRole("complementary", { name: "Options" });
    await expect(o.getByRole("combobox", { name: /detail level/i })).toHaveValue("2");
    await expect(o.getByRole("combobox", { name: /teacher level/i })).toHaveValue("1");
    await expect(o.getByRole("checkbox", { name: /show technical/i })).toBeChecked();
    expect((await p.getByTestId("panel-options").boundingBox())!.width).toBeCloseTo(280 + 32, 0);
    await openElement(p);
    expect((await p.getByTestId("panel-element").boundingBox())!.width).toBeCloseTo(420 + 32, 0);
  };
  await page.reload();
  await check(page);

  // A browser restart: a new context with the first one's storage.
  await page.getByRole("button", { name: /^fold options panel/i }).click();
  const state = await page.context().storageState();
  const restarted = await browser.newContext({ storageState: state, viewport: { width: 1600, height: 900 } });
  const again = await restarted.newPage();
  await again.goto(URL);
  await check(again);
  await restarted.close();
});

test("a corrupted stored value falls back to the defaults without an error (AC-19)", async ({ page }) => {
  await start(page);
  await page.evaluate((key) => localStorage.setItem(key, "{not json"), KEY);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.reload();
  const options = page.getByRole("complementary", { name: "Options" });
  await expect(options.getByRole("combobox", { name: /detail level/i })).toHaveValue("1");
  await expect(options.getByRole("combobox", { name: /teacher level/i })).toHaveValue("3");
  await expect(page.getByTestId("legend")).toHaveAttribute("open", "");
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});
