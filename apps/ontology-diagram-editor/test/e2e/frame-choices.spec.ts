// Spec 0019: the user makes frames in the diagram (AC-3) and finds them again after a restart (AC-11).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { box, dragBy, expect, geometry, nodeLocator, openWithCli, test, type RunningApp } from "./support.ts";

const N = "http://x#";
const [A, B, C, D, x] = ["A", "B", "C", "D", "x"].map((k) => N + k) as [string, string, string, string, string];
const FILE = "frames.owl.ttl";
const TTL = `@prefix : <${N}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:level a owl:AnnotationProperty .
:A a owl:Class ; rdfs:label "A" ; :level 1 .
:B a owl:Class ; rdfs:label "B" ; :level 1 ; rdfs:subClassOf :A .
:C a owl:Class ; rdfs:label "C" ; :level 1 .
:D a owl:Class ; rdfs:label "D" ; :level 1 .
:x a owl:NamedIndividual , :A ; rdfs:label "x" ; :level 1 .
:made a owl:ObjectProperty ; rdfs:label "made by" ; rdfs:domain :A ; rdfs:range :C ; :level 1 .
`;

const frame = (page: Page, key: string) => page.locator(`g.frame[data-key="${key}"]`);
const checkbox = (page: Page, key: string) => page.locator(`.frame-members li[data-key="${key}"] input`);

async function open(page: Page, app: (args?: string[]) => Promise<RunningApp>, root: string): Promise<RunningApp> {
  writeFileSync(join(root, FILE), TTL);
  return openWithCli(page, app, FILE);
}

async function frameBox(page: Page, key: string) {
  return frame(page, key).evaluate((g) => {
    const [fx, fy] = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(g.getAttribute("transform")!)!.slice(1).map(Number) as [number, number];
    const rect = g.querySelector("rect.frame-box")!;
    return { x: fx, y: fy, w: Number(rect.getAttribute("width")), h: Number(rect.getAttribute("height")) };
  });
}

async function isInside(page: Page, member: string, owner: string): Promise<boolean> {
  const f = await frameBox(page, owner);
  const m = (await geometry(page)).nodes[member]!;
  return m.x > f.x && m.y > f.y && m.x + m.w < f.x + f.w && m.y + m.h < f.y + f.h;
}

test("AC-3 checklist with mouse and keyboard", async ({ page, app, root }) => {
  await open(page, app, root);
  await nodeLocator(page, D).click();
  await expect(page.getByRole("button", { name: "Convert to frame" })).toBeDisabled();
  await expect(page.locator(".frame-section")).toContainText("No other shape has a link to D at this level.");

  await nodeLocator(page, A).click();
  await page.getByRole("button", { name: "Convert to frame" }).click();
  await expect(frame(page, A)).toBeVisible();
  await expect(page.locator("g.edge")).toHaveCount(3);
  await expect(page.locator(".frame-members li")).toHaveText(["B: subclass", "C: made by →", "x: instance"]);

  // With the mouse.
  await checkbox(page, B).check();
  await expect(page.locator("g.edge")).toHaveCount(2);
  expect(await isInside(page, B, A)).toBe(true);
  await checkbox(page, B).uncheck();
  await expect(page.locator("g.edge")).toHaveCount(3);
  expect(await isInside(page, B, A)).toBe(false);

  // With the keyboard alone, from the button on.
  await page.getByRole("button", { name: "Convert to shape" }).focus();
  await page.keyboard.press("Tab");
  await expect(checkbox(page, B)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(checkbox(page, B)).toBeChecked();
  await expect(checkbox(page, B)).toBeFocused();
  expect(await isInside(page, B, A)).toBe(true);
  await page.keyboard.press("Space");
  await expect(checkbox(page, B)).not.toBeChecked();
  expect(await isInside(page, B, A)).toBe(false);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(frame(page, A)).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(frame(page, A)).toBeVisible();

  // Several selected shapes: neither button nor checklist.
  await nodeLocator(page, B).click();
  await nodeLocator(page, C).click({ modifiers: ["Shift"] });
  await expect(page.locator(".selection-list li")).toHaveCount(2);
  await expect(page.locator(".frame-section")).toHaveCount(0);
});

test("AC-3 dragging changes no membership", async ({ page, app, root }) => {
  await open(page, app, root);
  await nodeLocator(page, A).click();
  await page.getByRole("button", { name: "Convert to frame" }).click();
  await checkbox(page, B).check();
  // B past the border: the frame grows and B stays a member.
  const before = await frameBox(page, A);
  await dragBy(page, nodeLocator(page, B).locator("rect.node-box"), 0, 200);
  expect((await frameBox(page, A)).h).toBeGreaterThan(before.h);
  expect(await isInside(page, B, A)).toBe(true);
  // D onto the frame: it lies there, but is no member.
  const [target, from] = [await box(nodeLocator(page, B)), await box(nodeLocator(page, D))];
  await dragBy(page, nodeLocator(page, D).locator("rect.node-box"), target.x - from.x, target.y - from.y - 60);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const saved = JSON.parse(readFileSync(join(root, `${FILE}.L1.json`), "utf8"));
  expect(saved.frames[A]).toMatchObject({ made: true, members: [B] });
});

test("AC-11 save and reopen", async ({ page, app, root }) => {
  const first = await open(page, app, root);
  const level = async (n: number) => {
    await page.locator("select.level").selectOption(String(n));
    await expect(nodeLocator(page, D)).toBeVisible();
  };
  await level(2);
  await nodeLocator(page, A).click();
  await page.getByRole("button", { name: "Convert to frame" }).click();
  await checkbox(page, B).check();
  await level(3);
  await expect(page.locator(".frame-section")).toContainText("Defined at level 2 (basic).");
  await expect(page.getByRole("button", { name: "Convert to shape" })).toBeDisabled();
  await expect(checkbox(page, B)).toBeDisabled();
  await checkbox(page, x).check();
  await page.getByRole("button", { name: "Fit" }).click();
  await dragBy(page, frame(page, A).locator("rect.frame-label-hit"), 60, 40);
  const picture = async () => ({ ...(await geometry(page)), scale: 0, frame: await frameBox(page, A) });
  const at3 = await picture();
  await level(2);
  const at2 = await picture();
  expect(at2.frame).not.toEqual(at3.frame);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const files = () => [1, 2, 3].map((n) => readFileSync(join(root, `${FILE}.L${n}.json`), "utf8"));
  const saved = files();
  await first.stop();

  await openWithCli(page, app, FILE);
  await expect(frame(page, A)).toHaveCount(0);
  await level(2);
  expect(await picture()).toEqual(at2);
  await level(3);
  expect(await picture()).toEqual(at3);
  await expect(page.locator(".unsaved")).toHaveCount(0);
  await expect(page.locator(".banner")).toHaveCount(0);
  // A move and back, then Save: the same bytes. The ontology is never written.
  await nodeLocator(page, D).click();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  expect(files()[2]).not.toBe(saved[2]);
  await nodeLocator(page, D).click();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  expect(files()).toEqual(saved);
  expect(readFileSync(join(root, FILE), "utf8")).toBe(TTL);
});
