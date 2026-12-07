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
/** Variant-b with orthogonal lines (spec 0007), for tests that drag route segments. */
export const ORTHOGONAL_GUIDE = fileURLToPath(new URL("../fixtures/guides/orthogonal.yaml", import.meta.url));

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
  /** The design guide file the app starts with; `test.use({ guideFile: ORTHOGONAL_GUIDE })` in a spec file. */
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

export const nodeLocator = (page: Page, iri: string): Locator => page.locator(`g.node[data-key="${iri}"]`);

/** Opens a file through the command line and waits for its diagram. */
export async function openWithCli(page: Page, app: (args?: string[]) => Promise<RunningApp>, file = "acme-v2.owl.ttl"): Promise<RunningApp> {
  const running = await app([file]);
  await page.goto(running.url);
  await expect(page.locator("svg.diagram g.node").first()).toBeVisible();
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
  await expect(page.locator("g.frame")).toHaveCount(2);
  await page.getByRole("button", { name: "Auto-layout" }).click();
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

/** The diagram as drawn: node boxes, route points and label positions, in world coordinates. */
export function geometry(page: Page): Promise<Geometry> {
  return page.evaluate(() => {
    const nodes: Geometry["nodes"] = {};
    for (const g of document.querySelectorAll("g.node")) {
      const [x, y] = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(g.getAttribute("transform")!)!.slice(1).map(Number) as [number, number];
      const rect = g.querySelector("rect.node-box")!;
      nodes[g.getAttribute("data-key")!] = { x, y, w: Number(rect.getAttribute("width")), h: Number(rect.getAttribute("height")) };
    }
    const edges: Geometry["edges"] = {};
    for (const g of document.querySelectorAll("g.edge")) {
      const d = g.querySelector("path.route")!.getAttribute("d")!;
      const points = d.slice(1).split(" L").map((p) => p.split(" ").map(Number) as [number, number]);
      const text = g.querySelector("text.edge-label");
      edges[g.getAttribute("data-key")!] = text ? { points, label: [Number(text.getAttribute("x")), Number(text.getAttribute("y"))] } : { points };
    }
    const transform = document.querySelector("g.viewport")!.getAttribute("transform")!;
    return { nodes, edges, scale: Number(/scale\(([\d.]+)\)/.exec(transform)![1]) };
  });
}

/** True if every segment is horizontal or vertical. */
export function orthogonal(points: [number, number][]): boolean {
  return points.every((p, i) => i === 0 || p[0] === points[i - 1]![0] || p[1] === points[i - 1]![1]);
}

/** Drags with the mouse from the centre of a locator by (dx, dy) screen pixels. */
/**
 * Drags from the locator's centre by (dx, dy) screen pixels. With `exact`, Alt is held once the drag
 * has started, which turns grid snapping and guides off (spec 0002 FR-24, drawio-reference S19);
 * Alt at the press would start a rubberband instead (S7).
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
