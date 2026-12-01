// Spec 0003 AC-8 (FR-9), task T11: the clipboard content of AC-1 loads in the reference draw.io
// desktop app (v32.7.4) and its SVG export contains every shape and edge label. Uses the app's
// command line, so it is skipped where draw.io desktop is not installed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, openWithCli, readClipboard, readCopied, test, useClipboard } from "./support.ts";

const DRAWIO = "/Applications/draw.io.app/Contents/MacOS/draw.io";

test("the clipboard content of AC-1 loads and exports in draw.io desktop", async ({ page, app, root, browserName }) => {
  test.skip(!existsSync(DRAWIO), `draw.io desktop is not installed at ${DRAWIO}`);
  test.setTimeout(90_000);
  await useClipboard(page, browserName);
  await openWithCli(page, app);
  await page.getByRole("button", { name: "Copy for draw.io" }).click();
  await expect(page.locator(".banner-info")).toContainText("for draw.io");
  const xml = await readClipboard(page);
  const copied = await readCopied(page, xml);
  const input = join(root, "copy.drawio");
  const output = join(root, "copy.svg");
  writeFileSync(input, xml);
  execFileSync(DRAWIO, ["-x", "-f", "svg", "-o", output, input], { timeout: 60_000, stdio: "pipe" });
  const svg = readFileSync(output, "utf8");
  const texts = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    // HTML labels are exported as foreignObject content, plain ones as text elements.
    return [...doc.querySelectorAll("text, foreignObject div")].map((t) => t.textContent ?? "").join("\n");
  }, svg);
  expect(copied.labels.length).toBeGreaterThan(copied.vertices.length);
  for (const label of copied.labels) expect(texts, label).toContain(label);
});

// Spec 0006 AC-13: a copy with frames (containers with child cells) renders in draw.io desktop too.
test("renders a copy with frames", async ({ page, app, root, browserName }) => {
  test.skip(!existsSync(DRAWIO), `draw.io desktop is not installed at ${DRAWIO}`);
  test.setTimeout(90_000);
  await useClipboard(page, browserName);
  await openWithCli(page, app, "acme-v5.owl.ttl");
  await page.locator("select.level").selectOption("2");
  await expect(page.locator("g.frame")).toHaveCount(2);
  await page.getByRole("button", { name: "Copy for draw.io" }).click();
  await expect(page.locator(".banner-info")).toContainText("for draw.io");
  const xml = await readClipboard(page);
  expect(xml).toContain("container=1");
  const input = join(root, "frames.drawio");
  const output = join(root, "frames.svg");
  writeFileSync(input, xml);
  execFileSync(DRAWIO, ["-x", "-f", "svg", "-o", output, input], { timeout: 60_000, stdio: "pipe" });
  const svg = readFileSync(output, "utf8");
  const texts = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    // A wrapping label (the frame style's whiteSpace=wrap) is exported as HTML in a <foreignObject>.
    return [...doc.querySelectorAll("text, foreignObject")].map((t) => t.textContent ?? "").join("\n");
  }, svg);
  for (const label of ["productionization", "Process", "Environment", "promotion LAB → DEV", "LAB environment"]) expect(texts, label).toContain(label);
});

