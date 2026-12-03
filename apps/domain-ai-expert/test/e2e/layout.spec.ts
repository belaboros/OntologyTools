import { expect, test, type Page } from "@playwright/test";
import { LAYOUT_PORT } from "../../playwright.config.ts";

// Spec 0009: the three-column layout, folding, resizing, auto-fold, the element panel and level-2
// clipping. The LAYOUT server answers every question with the same looping Markdown recording.

async function ask(page: Page, width = 1600) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`http://127.0.0.1:${LAYOUT_PORT}/`);
  await page.getByRole("textbox", { name: /question/i }).fill("Which environments are there?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByTestId("usage")).toBeVisible();
}

async function openElement(page: Page, iri = ":LAB") {
  await page.getByTestId("chip").first().click();
  await page.getByTestId("chip").first().getByRole("button", { name: iri, exact: true }).click();
  await expect(page.getByRole("complementary", { name: /element/i })).toBeVisible();
}

const width = async (page: Page, testId: string) => (await page.getByTestId(testId).boundingBox())!.width;
const x = async (page: Page, testId: string) => (await page.getByTestId(testId).boundingBox())!.x;

test("three columns fill 1600 px; at 1200 px the chat narrows and the panels keep their widths (AC-13)", async ({ page }) => {
  await ask(page);
  await openElement(page);
  expect(await x(page, "panel-options")).toBe(0);
  expect(await x(page, "chat-column")).toBeGreaterThan(await x(page, "panel-options"));
  expect(await x(page, "panel-element")).toBeGreaterThan(await x(page, "chat-column"));
  const [options, chat, element] = [await width(page, "panel-options"), await width(page, "chat-column"), await width(page, "panel-element")];
  expect(options + chat + element).toBeCloseTo(1600, 0);
  await page.setViewportSize({ width: 1200, height: 900 });
  await expect.poll(() => width(page, "chat-column")).toBeCloseTo(chat - 400, 0);
  expect(await width(page, "panel-options")).toBeCloseTo(options, 0);
  expect(await width(page, "panel-element")).toBeCloseTo(element, 0);
});

test("folding the options panel leaves a strip and widens the chat; unfolding restores it (AC-15)", async ({ page }) => {
  await ask(page);
  const [options, chat] = [await width(page, "panel-options"), await width(page, "chat-column")];
  await page.getByRole("button", { name: /^fold options panel/i }).click();
  await expect(page.getByRole("complementary", { name: "Options" })).toHaveCount(0);
  await expect.poll(() => width(page, "panel-options")).toBeLessThan(40);
  expect(await width(page, "chat-column")).toBeCloseTo(chat + options - (await width(page, "panel-options")), 0);
  await page.getByRole("button", { name: /unfold options panel/i }).click();
  await expect.poll(() => width(page, "panel-options")).toBeCloseTo(options, 0);
  expect(await width(page, "chat-column")).toBeCloseTo(chat, 0);
});

test("dragging the element panel's edge by 100 px changes it by 100 px and the chat by −100 px (AC-16)", async ({ page }) => {
  await ask(page);
  await openElement(page);
  const [element, chat] = [await width(page, "panel-element"), await width(page, "chat-column")];
  const handle = (await page.getByTestId("handle-element").boundingBox())!;
  const [hx, hy] = [handle.x + handle.width / 2, handle.y + handle.height / 2];
  await page.mouse.move(hx, hy);
  await page.mouse.down();
  await page.mouse.move(hx - 50, hy, { steps: 5 });
  await page.mouse.move(hx - 100, hy, { steps: 5 });
  await page.mouse.up();
  expect(await width(page, "panel-element")).toBeCloseTo(element + 100, 0);
  expect(await width(page, "chat-column")).toBeCloseTo(chat - 100, 0);
});

test("below 1000 px both panels fold and unfold again when widened; a user-folded panel stays folded (AC-17)", async ({ page }) => {
  await ask(page);
  await openElement(page);
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(page.getByRole("button", { name: /unfold options panel/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /unfold element panel/i })).toBeVisible();
  expect(await width(page, "chat-column")).toBeGreaterThanOrEqual(480);
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect(page.getByRole("complementary", { name: "Options" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: /element/i })).toBeVisible();
  await page.getByRole("button", { name: /^fold options panel/i }).click();
  await page.setViewportSize({ width: 900, height: 900 });
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect(page.getByRole("complementary", { name: /element/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /unfold options panel/i })).toBeVisible();
});

test("the element panel appears on an IRI click, changes on another, and closes with × (AC-18)", async ({ page }) => {
  await ask(page);
  await expect(page.getByRole("complementary", { name: /element/i })).toHaveCount(0);
  await expect(page.getByTestId("panel-element")).toHaveCount(0);
  await openElement(page, ":LAB");
  const panel = page.getByRole("complementary", { name: /element/i });
  await expect(panel).toContainText(":LAB a :Environment");
  await page.getByTestId("chip").first().getByRole("button", { name: ":Environment", exact: true }).click();
  await expect(panel.locator("header code")).toHaveText(":Environment");
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("complementary", { name: /element/i })).toHaveCount(0);
});

test("a long level-2 citation is clipped with … on one line (AC-6)", async ({ page }) => {
  await ask(page, 1100);
  await page.getByRole("combobox", { name: /detail level/i }).selectOption("2");
  const chip = page.getByTestId("chip").filter({ has: page.locator(".chip-triple", { hasText: "skos:definition" }) });
  await expect(chip).toHaveCount(1);
  const metrics = await chip.locator(".chip-triple").evaluate((el) => {
    const style = getComputedStyle(el);
    const lineHeight = parseFloat(getComputedStyle(el.parentElement!).lineHeight);
    return { overflow: style.textOverflow, wrap: style.whiteSpace, scroll: el.scrollWidth, client: el.clientWidth, height: el.parentElement!.getBoundingClientRect().height, lineHeight };
  });
  expect(metrics.overflow).toBe("ellipsis");
  expect(metrics.wrap).toBe("nowrap");
  expect(metrics.scroll).toBeGreaterThan(metrics.client);
  expect(metrics.height).toBeLessThanOrEqual(1.5 * metrics.lineHeight + 4);
});

test("the recorded answer renders as Markdown with checked citations", async ({ page }) => {
  await ask(page);
  const turn = page.getByTestId("turn");
  await expect(turn.locator("h2")).toHaveText("Environments");
  await expect(turn.locator(".answer table")).toBeVisible();
  expect(await page.getByTestId("chip").evaluateAll((els) => els.map((e) => e.getAttribute("data-status")))).toEqual(["stated", "inferred", "stated", "stated"]);
});
