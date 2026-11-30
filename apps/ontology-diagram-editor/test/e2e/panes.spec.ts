// Spec 0002 AC-19 - AC-21: resizable, collapsible side panes whose widths are remembered.
import type { Page } from "@playwright/test";
import { box, expect, openWithCli, test } from "./support.ts";

const width = async (page: Page, selector: string) => Math.round((await box(page.locator(selector))).width);

/** Drags a splitter by dx pixels, grabbing it below its toggle button. */
async function dragSplitter(page: Page, side: "source" | "details", dx: number) {
  const b = await box(page.locator(`.splitter-${side}`));
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 3 });
  await page.mouse.move(x + dx, y, { steps: 3 });
  await page.mouse.up();
}

/** Sets a side pane to `target` px by dragging its handle. */
async function setWidth(page: Page, side: "source" | "details", target: number) {
  const current = await width(page, `.pane-${side}`);
  await dragSplitter(page, side, side === "source" ? target - current : current - target);
  await expect.poll(() => width(page, `.pane-${side}`)).toBe(target);
}

test("drag each handle to 0, handle visible, drag back", async ({ page, app }) => {
  await openWithCli(page, app);
  await dragSplitter(page, "source", -3000);
  await expect.poll(() => width(page, ".pane-source")).toBe(0);
  await expect(page.locator(".splitter-source")).toBeVisible();
  await dragSplitter(page, "source", 300);
  await expect.poll(() => width(page, ".pane-source")).toBe(300);
  await dragSplitter(page, "details", 3000);
  await expect.poll(() => width(page, ".pane-details")).toBe(0);
  await expect(page.locator(".splitter-details")).toBeVisible();
  await dragSplitter(page, "details", -200);
  await expect.poll(() => width(page, ".pane-details")).toBe(200);
});

test("dragging a handle into the diagram stops at the diagram's minimum width", async ({ page, app }) => {
  await openWithCli(page, app);
  await dragSplitter(page, "source", 3000);
  await expect.poll(() => width(page, ".pane-diagram")).toBe(240);
  await dragSplitter(page, "details", -3000);
  await expect.poll(() => width(page, ".pane-diagram")).toBe(240);
});

test("toggle 320 → 0 → 320", async ({ page, app }) => {
  await openWithCli(page, app);
  await setWidth(page, "details", 320);
  await page.getByRole("button", { name: "Hide the details panel" }).click();
  await expect.poll(() => width(page, ".pane-details")).toBe(0);
  await page.getByRole("button", { name: "Show the details panel" }).click();
  await expect.poll(() => width(page, ".pane-details")).toBe(320);
});

test("widths 0 and 250 survive reload and another file", async ({ page, app }) => {
  await openWithCli(page, app);
  await page.getByRole("button", { name: "Hide the source pane" }).click();
  await setWidth(page, "details", 250);
  await page.reload();
  await expect(page.locator("svg.diagram g.node").first()).toBeVisible();
  expect(await width(page, ".pane-source")).toBe(0);
  expect(await width(page, ".pane-details")).toBe(250);
  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Open…" }).click();
  await page.locator(".file-browser li", { hasText: "labels.owl.ttl" }).click();
  await expect(page.locator(".file-name")).toContainText("labels.owl.ttl");
  expect(await width(page, ".pane-source")).toBe(0);
  expect(await width(page, ".pane-details")).toBe(250);
});
