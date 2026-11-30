// Spec 0002 AC-24 / AC-25 (FR-22): replays every row of the draw.io scenario table
// (docs/specs/0002-…/drawio-reference.md, data in drawio-scenarios.ts) and the excepted gestures.
import type { Page } from "@playwright/test";
import { EXCEPTED, FILE, Harness, SCENARIOS, writeLayout, type Scenario } from "./drawio-scenarios.ts";
import { expect, test, type RunningApp } from "./support.ts";

async function open(page: Page, root: string, app: (args?: string[]) => Promise<RunningApp>): Promise<Harness> {
  writeLayout(root);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const running = await app([FILE]);
  await page.goto(running.url);
  await expect(page.locator("svg.diagram g.node")).toHaveCount(5);
  await page.getByRole("button", { name: "Hide the source pane" }).click();
  await page.getByRole("button", { name: "Fit" }).click();
  const h = new Harness(page);
  expect(await h.scale()).toBe(1);
  return h;
}

function replay(rows: Scenario[]) {
  for (const row of rows) {
    test(`${row.id}: ${row.title}`, async ({ page, root, app }) => {
      const mac = await page.evaluate(() => /Mac/.test(navigator.platform));
      test.skip(Boolean(row.macOnly) && !mac, "macOS key conventions only");
      await row.run(await open(page, root, app));
    });
  }
}

test.describe("draw.io parity: recorded scenarios (AC-24)", () => replay(SCENARIOS));
test.describe("draw.io parity: excepted gestures change nothing (AC-25)", () => replay(EXCEPTED));
