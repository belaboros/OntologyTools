// Spec 0003 AC-8 (FR-9), task T11: the clipboard content of AC-1 loads in the reference draw.io
// desktop app (v32.7.4) and its SVG export contains every shape and edge label. Uses the app's
// command line, so it is skipped where draw.io desktop is not installed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { serializeLayout } from "../../src/codec/index.ts";
import { gridOf, gridTtl, individual, rule, VIA, W, withShapes } from "../support/grids.ts";
import { expect, nodeLocator, openV5AtLevel2, openWithCli, readClipboard, readCopied, useClipboard, test } from "./support.ts";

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
  await openV5AtLevel2(page, app, root);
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

// Spec 0021 AC-17: a copy with a crossing grid (class names, bars and a dot in a container) renders too.
test("AC-17 renders a copy with a grid", async ({ page, app, root, browserName }) => {
  test.skip(!existsSync(DRAWIO), `draw.io desktop is not installed at ${DRAWIO}`);
  test.setTimeout(90_000);
  await useClipboard(page, browserName);
  writeFileSync(join(root, "mine.owl.ttl"), gridTtl(`${VIA}${individual("X")}:r1 :via :c1 , :X .\n`));
  await openWithCli(page, app, "mine.owl.ttl");
  await nodeLocator(page, W).click();
  await page.getByRole("button", { name: "Convert to grid" }).click();
  await page.getByRole("radio", { name: "Grey text" }).check();
  await page.getByRole("button", { name: "Layout Nodes 0" }).click();
  await page.locator("rect.background").click({ position: { x: 5, y: 5 } });
  await page.getByRole("button", { name: "Copy for draw.io" }).click();
  await expect(page.locator(".banner-info")).toHaveText("Copied 9 shapes and 1 edge for draw.io");
  const input = join(root, "grid.drawio");
  const output = join(root, "grid.svg");
  writeFileSync(input, await readClipboard(page));
  execFileSync(DRAWIO, ["-x", "-f", "svg", "-o", output, input], { timeout: 60_000, stdio: "pipe" });
  const drawn = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    return { texts: [...doc.querySelectorAll("text, foreignObject")].map((t) => (t.textContent ?? "").trim()), dots: doc.querySelectorAll("ellipse").length };
  }, readFileSync(output, "utf8"));
  for (const label of ["C", "R", "c1", "c2", "r1", "r2", "r3", "via"]) expect(drawn.texts, label).toContain(label);
  expect(drawn.dots).toBe(1);
});

// Spec 0022 AC-14: the class shapes of a grid are native shapes in its container, and the row class is turned.
test("AC-14 renders a copy of a grid with class shapes", async ({ page, app, root, browserName }) => {
  test.skip(!existsSync(DRAWIO), `draw.io desktop is not installed at ${DRAWIO}`);
  test.setTimeout(90_000);
  await useClipboard(page, browserName);
  const text = gridTtl(`${VIA}:X a owl:Class ; rdfs:label "Outside" ; :level 1 .\n${rule("R", "via", "X")}:r1 :via :c1 .\n`).replace('rdfs:label "C"', 'rdfs:label "ColumnClass"').replace('rdfs:label "R"', 'rdfs:label "RowClass"');
  writeFileSync(join(root, "mine.owl.ttl"), text);
  writeFileSync(join(root, "mine.owl.ttl.L1.json"), serializeLayout({ nodes: { [W]: { x: 100, y: 100, w: 600, h: 450 } }, edges: {}, grids: { [W]: [] } }, withShapes(gridOf(1))[1]));
  await openWithCli(page, app, "mine.owl.ttl");
  await page.getByRole("button", { name: "Copy for draw.io" }).click();
  await expect(page.locator(".banner-info")).toHaveText("Copied 9 shapes and 1 edge for draw.io");
  const input = join(root, "headings.drawio");
  const output = join(root, "headings.svg");
  writeFileSync(input, await readClipboard(page));
  execFileSync(DRAWIO, ["-x", "-f", "svg", "-o", output, input], { timeout: 60_000, stdio: "pipe" });
  const labels = await page.evaluate((svg) => {
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    return [...doc.querySelectorAll("foreignObject")].map((f) => ({ text: (f.textContent ?? "").trim(), turned: (f.closest("g[transform*='rotate(-90']") ?? null) !== null }));
  }, readFileSync(output, "utf8"));
  const turned = (name: string) => labels.filter((l) => l.text.includes(name)).map((l) => l.turned);
  expect([turned("ColumnClass"), turned("RowClass"), turned("Outside")]).toEqual([[false], [true], [false]]);
});
