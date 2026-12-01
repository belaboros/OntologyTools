// AC-20, AC-21: diagram <-> source selection, details panel.
import { NS, box, expect, nodeLocator, openWithCli, test } from "./support.ts";

test("click :PlatformService highlights and scrolls its lines", async ({ page, app }) => {
  await openWithCli(page, app);
  await nodeLocator(page, `${NS}PlatformService`).locator("rect.node-box").click();
  const first = page.locator(".source .line.hl").first();
  await expect(first).toContainText(":PlatformService a owl:Class");
  await expect(first).toBeInViewport();
  await expect(page.locator(".details")).toContainText(`${NS}PlatformService`);
});

test("click line `:Dashboard a owl:Class ;` selects and centres :Dashboard", async ({ page, app }) => {
  await openWithCli(page, app);
  const line = page.locator(".source .line", { hasText: ":Dashboard a owl:Class ;" });
  await line.scrollIntoViewIfNeeded();
  await line.click();
  const node = nodeLocator(page, `${NS}Dashboard`);
  await expect(node).toHaveClass(/selected/);
  const pane = await box(page.locator(".pane-diagram"));
  const b = await box(node.locator("rect.node-box"));
  expect(Math.abs(b.x + b.width / 2 - (pane.x + pane.width / 2))).toBeLessThan(4);
  expect(Math.abs(b.y + b.height / 2 - (pane.y + pane.height / 2))).toBeLessThan(4);
});

test("ontology panel lists :ownedBy; selecting it shows its details; none of them is a node or edge", async ({ page, app }) => {
  await openWithCli(page, app);
  await page.locator(".details .undrawn-property", { hasText: "owned by" }).click();
  const details = page.locator(".details");
  await expect(details).toContainText(`${NS}ownedBy`);
  await expect(details).toContainText("owned by");
  await expect(details).toContainText("The team that is accountable for an element.");
  await expect(details.locator(".fact", { hasText: "Level or learnability" })).toContainText("1");
  await expect(details.locator(".fact", { hasText: "status" })).toContainText(":DRAFT");
  await expect(nodeLocator(page, `${NS}ownedBy`)).toHaveCount(0);
  const predicates = await page.locator("g.edge").evaluateAll((edges) => edges.map((e) => e.getAttribute("data-key")!.split(" ")[2]));
  for (const p of [`${NS}level`, `${NS}status`, "http://www.w3.org/2004/02/skos/core#definition"]) expect(predicates).not.toContain(p);
});
