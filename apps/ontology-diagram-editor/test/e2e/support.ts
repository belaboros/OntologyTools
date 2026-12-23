// End-to-end support: a temporary start folder with the fixtures, and the real command-line app
// started on a free port inside it (plan: Playwright against the real server).
import { spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { v5Level2File } from "../support/frames.ts";
import { largeOntology } from "../fixtures/generate-large.ts";

const FIXTURES = fileURLToPath(new URL("../fixtures", import.meta.url));
const MAIN = fileURLToPath(new URL("../../src/server/main.ts", import.meta.url));
export const NS = "http://analytical.platform.acme.org#";
/** The parts of the diagram as DiagramEditor draws them (spec 0025); each shape and arrow has its key in `data-id`. */
export const CANVAS = "svg.diagram-editor";
/** The shapes that are no frame, grid or bar. */
export const SHAPE = ':is(g[class="shape shape"], g.shape.heading)';
export const FRAME = ":is(g.shape.frame, g.shape.grid)";
/** Within a shape: the box or pill it is drawn with. */
export const OUTLINE = "rect:not(.selection-outline)";
export const SELECTED_SHAPE = `${SHAPE}:has(> .selection-outline)`;
export const SELECTED_EDGE = "g.edge:has(> .selection-outline)";

export interface RunningApp {
  url: string;
  port: number;
  stop(): Promise<void>;
}

export function makeRoot(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "ode-e2e-")));
  for (const name of readdirSync(FIXTURES).filter((n) => n.endsWith(".ttl"))) copyFileSync(join(FIXTURES, name), join(root, name));
  writeFileSync(join(root, "large.owl.ttl"), largeOntology().text);
  writeFileSync(join(root, "large-has-value.owl.ttl"), largeOntology({ hasValue: 20 }).text);
  return root;
}

/** Starts the command-line app in `root`; `guideFile` sets DIAGRAM_EDITOR_GUIDE_FILE (default: the shipped guide). */
export function startApp(root: string, args: string[] = [], guideFile?: string): Promise<RunningApp> {
  const guide = guideFile ? { DIAGRAM_EDITOR_GUIDE_FILE: guideFile } : {};
  const child: ChildProcess = spawn(process.execPath, [MAIN, ...args], {
    cwd: root,
    env: { ...process.env, INIT_CWD: root, DIAGRAM_EDITOR_PORT: "0", DIAGRAM_EDITOR_OPEN_BROWSER: "false", ...guide },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return new Promise((resolve, reject) => {
    let out = "";
    child.stdout!.on("data", (chunk: Buffer) => {
      out += chunk.toString();
      const match = /ontology-diagram-editor: (http:\/\/127\.0\.0\.1:(\d+)\/\S*)/.exec(out);
      if (!match) return;
      resolve({
        url: match[1]!,
        port: Number(match[2]),
        stop: () =>
          new Promise<void>((done) => {
            if (child.exitCode !== null) return done();
            child.once("exit", () => done());
            child.kill("SIGTERM");
          }),
      });
    });
    child.stderr!.on("data", (chunk: Buffer) => (out += chunk.toString()));
    child.once("exit", (code) => reject(new Error(`app exited with ${code}: ${out}`)));
  });
}

interface Fixtures {
  root: string;
  app: (args?: string[]) => Promise<RunningApp>;
}

interface Options {
  /** The design guide file the app starts with; set with `test.use` in a spec file. */
  guideFile: string | undefined;
}

/** `root`: a fresh start folder per test; `app(args)`: starts the CLI there (stopped after the test). */
export const test = base.extend<Fixtures & Options>({
  guideFile: [undefined, { option: true }],
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures must destructure their dependencies; this one has none
  root: async ({}, use) => {
    const root = makeRoot();
    await use(root);
    rmSync(root, { recursive: true, force: true });
  },
  app: async ({ root, guideFile }, use) => {
    const running: RunningApp[] = [];
    await use(async (args = []) => {
      const app = await startApp(root, args, guideFile);
      running.push(app);
      return app;
    });
    for (const app of running) await app.stop();
  },
});

export { expect };

export const nodeLocator = (page: Page, iri: string): Locator => page.locator(`${SHAPE}[data-id="${iri}"]`);

/** Opens a file through the command line and waits for its diagram. */
export async function openWithCli(page: Page, app: (args?: string[]) => Promise<RunningApp>, file = "acme-v2.owl.ttl"): Promise<RunningApp> {
  const running = await app([file]);
  await page.goto(running.url);
  await expect(page.locator(SHAPE).first()).toBeVisible();
  return running;
}

/**
 * Opens acme-v5 at level 2 with its two frames, auto-laid out (spec 0019: frames come from the layout
 * file, so a level 2 file that only makes the frames is written first).
 */
export async function openV5AtLevel2(page: Page, app: (args?: string[]) => Promise<RunningApp>, root: string): Promise<void> {
  writeFileSync(join(root, "acme-v5.owl.ttl.L2.json"), v5Level2File());
  await openWithCli(page, app, "acme-v5.owl.ttl");
  await page.locator("select.level").selectOption("2");
  await expect(page.locator(FRAME)).toHaveCount(2);
  await page.getByRole("button", { name: "Layout Nodes 0" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  // The report of the placed shapes would take room from the diagram.
  await page.locator(".banner-merge").getByRole("button", { name: "Dismiss" }).click();
}

/** Bounding box of a locator, failing the test if it is not rendered. */
export async function box(locator: Locator) {
  const b = await locator.boundingBox();
  if (!b) throw new Error("element is not rendered");
  return b;
}

export interface Geometry {
  nodes: Record<string, { x: number; y: number; w: number; h: number }>;
  edges: Record<string, { points: [number, number][]; label?: [number, number] }>;
  scale: number;
}

/** A drawn shape, frame, grid or bar. */
export type Rect = Geometry["nodes"][string];

/** The boxes of all elements that match, by key, in world coordinates. */
export function boxesOf(page: Page, selector: string): Promise<Record<string, Rect>> {
  return page.locator(selector).evaluateAll((groups, outline) => {
    const numbers = (rect: Element) => ["x", "y", "width", "height"].map((name) => Number(rect.getAttribute(name))) as [number, number, number, number];
    return Object.fromEntries(
      groups.map((g) => {
        const [x, y, w, h] = numbers(g.querySelector(outline)!);
        return [g.getAttribute("data-id")!, { x, y, w, h }];
      }),
    );
  }, OUTLINE);
}

/** The diagram as drawn: the boxes of the plain shapes, route points and label positions, in world coordinates. */
export async function geometry(page: Page): Promise<Geometry> {
  const nodes = await boxesOf(page, SHAPE);
  const rest = await page.evaluate(() => {
    const edges: Geometry["edges"] = {};
    for (const g of document.querySelectorAll("g.edge")) {
      const d = g.querySelector("path.route")!.getAttribute("d")!;
      const points = d.slice(1).split(" L").map((p) => p.split(" ").map(Number) as [number, number]);
      const text = g.querySelector(".edge-label text");
      edges[g.getAttribute("data-id")!] = text ? { points, label: [Number(text.getAttribute("x")), Number(text.getAttribute("y"))] } : { points };
    }
    const transform = document.querySelector("g.viewport")!.getAttribute("transform")!;
    return { edges, scale: Number(/scale\(([\d.]+)\)/.exec(transform)![1]) };
  });
  return { nodes, ...rest };
}

/** True if a point is on the outline of a shape's box, or on a round corner of it: up to `radius` in from both sides. */
export function onBorder([x, y]: [number, number], b: Rect, radius = b.h / 2): boolean {
  const [across, down] = [Math.min(x - b.x, b.x + b.w - x), Math.min(y - b.y, b.y + b.h - y)];
  if (across < -1 || down < -1) return false;
  return Math.min(across, down) <= 1 || (across < radius && down < radius && Math.hypot(radius - across, radius - down) >= radius - 1);
}

/** Spec 0025 AC-3: after saving, the edit marks only the shown level as unsaved, and one undo takes all of it back. */
export async function expectOneUndo(page: Page, edit: () => Promise<void>): Promise<void> {
  const drawn = async () => ({ ...(await geometry(page)), frames: await boxesOf(page, ".shape") });
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".unsaved")).toHaveCount(0);
  const before = await drawn();
  await edit();
  await expect(page.locator(".unsaved.current")).toHaveText(/^\s*● unsaved\s*$/);
  expect(await drawn()).not.toEqual(before);
  await page.locator(CANVAS).focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(drawn).toEqual(before);
}

/**
 * Drags from the locator's centre by (dx, dy) screen pixels. With `exact`, Alt is held once the drag
 * has started, which turns grid snapping and guides off (spec 0002 FR-24, drawio-reference S19).
 */
export async function dragBy(page: Page, locator: Locator, dx: number, dy: number, options: { exact?: boolean } = {}): Promise<void> {
  const b = await box(locator);
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 });
  if (options.exact) await page.keyboard.down("Alt");
  await page.mouse.move(x + dx, y + dy, { steps: 3 });
  await page.mouse.up();
  if (options.exact) await page.keyboard.up("Alt");
}

/**
 * The first arrow label with nothing over its middle, and that point. Fonts decide which labels overlap, and
 * WebKit rounds the mouse to whole pixels, so a few pixels around the point have to be free too.
 */
export async function freeLabel(page: Page): Promise<{ key: string; x: number; y: number }> {
  const label = await page.locator("g.edge:has(.edge-label)").evaluateAll((edges) => {
    const around = [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3]] as const;
    for (const g of edges) {
      const r = g.querySelector(".edge-label text")!.getBoundingClientRect();
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
      const key = g.getAttribute("data-id");
      if (key && around.every(([dx, dy]) => g.contains(document.elementFromPoint(x + dx, y + dy)))) return { key, x, y };
    }
    return undefined;
  });
  if (!label) throw new Error("no free label in the layout");
  return label;
}

/**
 * Spec 0003: lets the page read and write the system clipboard. Playwright can grant clipboard
 * access only in Chromium, so clipboard tests are skipped in other browsers (Safari: manual check).
 */
export async function useClipboard(page: Page, browserName: string): Promise<void> {
  test.skip(browserName !== "chromium", "Playwright reads the clipboard only in Chromium");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
}

export const readClipboard = (page: Page): Promise<string> => page.evaluate(() => navigator.clipboard.readText());

export const writeClipboard = (page: Page, text: string): Promise<void> => page.evaluate((t) => navigator.clipboard.writeText(t), text);

export interface CopiedModel {
  vertices: { iri: string; x: number; y: number }[];
  connectors: number;
  labels: string[];
}

/** The vertices (data `iri`, position), connector count and labels of draw.io graph-model XML. */
export function readCopied(page: Page, xml: string): Promise<CopiedModel> {
  return page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.getElementsByTagName("parsererror").length || doc.documentElement.tagName !== "mxGraphModel") throw new Error("not a graph model");
    const objects = [...doc.querySelectorAll("root > object")];
    const vertices = objects
      .filter((o) => o.querySelector("mxCell")!.getAttribute("vertex") === "1")
      .map((o) => {
        const g = o.querySelector("mxGeometry")!;
        return { iri: o.getAttribute("iri")!, x: Number(g.getAttribute("x")), y: Number(g.getAttribute("y")) };
      });
    const connectors = objects.filter((o) => o.querySelector("mxCell")!.getAttribute("edge") === "1").length;
    // A two-line value is HTML (spec 0007 FR-9): each of its spans is one text line.
    const lines = (value: string) => (value.includes("<span") ? [...new DOMParser().parseFromString(value, "text/html").querySelectorAll("span")].map((s) => s.textContent ?? "") : [value]);
    const values = [...objects.map((o) => o.getAttribute("label") ?? ""), ...[...doc.querySelectorAll("root > mxCell[value]")].map((c) => c.getAttribute("value")!)];
    const labels = values.flatMap(lines).filter(Boolean);
    return { vertices, connectors, labels };
  }, xml);
}
