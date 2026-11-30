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
    return [...doc.querySelectorAll("text")].map((t) => t.textContent ?? "");
  }, svg);
  expect(copied.labels.length).toBeGreaterThan(copied.vertices.length);
  for (const label of copied.labels) expect(texts, label).toContain(label);
});
