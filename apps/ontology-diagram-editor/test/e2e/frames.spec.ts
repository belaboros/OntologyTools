// Spec 0006: frames on screen (AC-6), resizing (AC-10) and selection (AC-11), on ACME v5 at level 2.
// Screen points on a frame's border band or its empty interior are found with elementFromPoint, so
// the tests do not depend on where auto-layout puts edges or on the zoom.
import type { Page } from "@playwright/test";
import { expect, geometry, openWithCli, test, type RunningApp } from "./support.ts";

const NS = "http://analytical.platform.acme.org#";
const P = `${NS}Productionization`;
const E = `${NS}Environment`;
const STEPS = ["LAB_to_DEV", "DEV_to_ACC", "ACC_to_PRD"].map((k) => NS + k);
const ENVS = ["LAB", "DEV", "ACC", "PRD"].map((k) => NS + k);
const PADDING = 16;
const LABEL_BAND = 40;

type Box = { x: number; y: number; w: number; h: number };
type Point = [number, number];

const frameLocator = (page: Page, key: string) => page.locator(`g.frame[data-key="${key}"]`);

// The design guide's boxes (spec 0007) make level 2 about 3000 px wide; a large window keeps the
// frames big enough on screen to find band and interior points after Fit.
test.use({ viewport: { width: 2400, height: 1400 } });

async function openV5Level2(page: Page, app: (args?: string[]) => Promise<RunningApp>): Promise<void> {
  await openWithCli(page, app, "acme-v5.owl.ttl");
  await page.locator("select.level").selectOption("2");
  await expect(page.locator("g.frame")).toHaveCount(2);
  await page.getByRole("button", { name: "Fit" }).click();
}

/** A frame's box in world coordinates, as drawn. */
function frameBox(page: Page, key: string): Promise<Box> {
  return frameLocator(page, key).evaluate((g) => {
    const [x, y] = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(g.getAttribute("transform")!)!.slice(1).map(Number) as [number, number];
    const rect = g.querySelector("rect.frame-box")!;
    return { x, y, w: Number(rect.getAttribute("width")), h: Number(rect.getAttribute("height")) };
  });
}

/** Screen box of a frame (its drawn rectangle). */
async function screenBox(page: Page, key: string): Promise<Box> {
  const b = (await frameLocator(page, key).locator("rect.frame-box").boundingBox())!;
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}

/**
 * The first screen point, scanning a grid over `area`, where the topmost element matches `want`
 * (evaluated in the page with the element and the frame key).
 */
function findPoint(page: Page, area: Box, key: string, want: "band" | "background", step = 3): Promise<Point | undefined> {
  return page.evaluate(
    ({ area, key, want, step }) => {
      const matches = (el: Element | null) => {
        if (!el) return false;
        if (want === "background") return el.classList.contains("background");
        return el.classList.contains("frame-hit") && el.closest("g.frame")?.getAttribute("data-key") === key;
      };
      for (let y = area.y; y <= area.y + area.h; y += step) {
        for (let x = area.x; x <= area.x + area.w; x += step) if (matches(document.elementFromPoint(x, y))) return [x, y] as [number, number];
      }
      return undefined;
    },
    { area, key, want, step },
  );
}

/** A point on the frame's border band, not covered by an edge or a node. */
async function bandPoint(page: Page, key: string): Promise<Point> {
  const b = await screenBox(page, key);
  const top = await findPoint(page, { x: b.x + 12, y: b.y - 1, w: b.w - 24, h: 2 }, key, "band", 2);
  const left = top ?? (await findPoint(page, { x: b.x - 1, y: b.y + 12, w: 2, h: b.h - 24 }, key, "band", 2));
  if (!left) throw new Error(`no free border point on ${key}`);
  return left;
}

/** A point in the frame's empty interior (the topmost element is the frame itself), nearest the given corner. */
async function interiorPoint(page: Page, key: string, corner: "top-left" | "bottom-right"): Promise<Point> {
  const b = await screenBox(page, key);
  const inner = { x: b.x + 12, y: b.y + 12, w: b.w - 24, h: b.h - 24 };
  const point = await page.evaluate(
    ({ inner, key, reverse }) => {
      const isFrame = (el: Element | null) => !!el && el.classList.contains("frame-hit") && el.closest("g.frame")?.getAttribute("data-key") === key;
      for (let i = 0; i <= inner.h; i += 3) {
        const y = reverse ? inner.y + inner.h - i : inner.y + i;
        for (let j = 0; j <= inner.w; j += 3) {
          const x = reverse ? inner.x + inner.w - j : inner.x + j;
          if (isFrame(document.elementFromPoint(x, y))) return [x, y] as [number, number];
        }
      }
      return undefined;
    },
    { inner, key, reverse: corner === "bottom-right" },
  );
  if (!point) throw new Error(`no free interior point in ${key}`);
  return point;
}

async function dragMouse(page: Page, [x0, y0]: Point, [x1, y1]: Point): Promise<void> {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 3 });
  await page.mouse.move(x1, y1, { steps: 3 });
  await page.mouse.up();
}

const inside = (outer: Box, inner: Box, pad = 0, bottomPad = pad) =>
  inner.x - outer.x >= pad && inner.y - outer.y >= pad && outer.x + outer.w - (inner.x + inner.w) >= pad && outer.y + outer.h - (inner.y + inner.h) >= bottomPad;

const onBorder = ([x, y]: Point, b: Box) =>
  ((x === b.x || x === b.x + b.w) && y >= b.y && y <= b.y + b.h) || ((y === b.y || y === b.y + b.h) && x >= b.x && x <= b.x + b.w);

test.describe("frames (spec 0006)", () => {
  test("AC-6: v5 level 2 draws two frames", async ({ page, app }) => {
    await openV5Level2(page, app);
    const g = await geometry(page);
    for (const [frame, members, type] of [[P, STEPS, "Process"], [E, ENVS, "class"]] as const) {
      const fb = await frameBox(page, frame);
      for (const m of members) expect(inside(fb, g.nodes[m]!, PADDING, PADDING + LABEL_BAND), m).toBe(true);
      // Name and type line inside the frame, in its bottom-left quarter.
      const sb = await screenBox(page, frame);
      for (const cls of ["frame-name", "frame-type"]) {
        const t = (await frameLocator(page, frame).locator(`text.${cls}`).boundingBox())!;
        expect(t.x).toBeGreaterThan(sb.x);
        expect(t.x).toBeLessThan(sb.x + sb.w / 2);
        expect(t.y).toBeGreaterThan(sb.y + sb.h / 2);
        expect(t.y + t.height).toBeLessThan(sb.y + sb.h);
      }
      await expect(frameLocator(page, frame).locator("text.frame-type")).toHaveText(type);
      await expect(page.locator(`g.node[data-key="${frame}"]`)).toHaveCount(0);
    }
    await expect(frameLocator(page, P).locator("text.frame-name")).toHaveText("productionization");
    // The facts are frames, not edges; the class-level hasStep property edge stays (FR-2, idea 0006 Q18, Q19).
    await expect(page.locator(`g.edge[data-key^="assertion ${P} ${NS}hasStep "]`)).toHaveCount(0);
    await expect(page.locator(`g.edge[data-key^="type "][data-key$=" ${E}"]`)).toHaveCount(0);
    // fromEnvironment / toEnvironment edges end on the environment nodes inside the frame.
    const envEdges = Object.entries(g.edges).filter(([k]) => /^assertion \S+ http:\S+#(from|to)Environment /.test(k));
    expect(envEdges.length).toBe(6);
    for (const [k, route] of envEdges) {
      const target = k.split(" ")[3]!;
      expect(ENVS, k).toContain(target);
      expect(onBorder(route.points.at(-1)!, g.nodes[target]!), k).toBe(true);
    }
  });

  test("AC-6: screenshot of the two frames at level 2", async ({ page, app, browserName }) => {
    test.skip(process.platform !== "darwin" || browserName !== "chromium", "the baseline is for Chromium on macOS (plan 0006)");
    await openV5Level2(page, app);
    const a = await screenBox(page, P);
    const b = await screenBox(page, E);
    const x = Math.floor(Math.min(a.x, b.x)) - 8;
    const y = Math.floor(Math.min(a.y, b.y)) - 8;
    const clip = { x, y, width: Math.ceil(Math.max(a.x + a.w, b.x + b.w)) + 8 - x, height: Math.ceil(Math.max(a.y + a.h, b.y + b.h)) + 8 - y };
    await expect(page).toHaveScreenshot("frames-level2.png", { clip, maxDiffPixelRatio: 0.01 });
  });

  test("AC-10: resize handle", async ({ page, app }) => {
    await openV5Level2(page, app);
    await frameLocator(page, P).locator("rect.frame-label-hit").click();
    const handles = page.locator(`g.resize-handles[data-key="${P}"] rect`);
    await expect(handles).toHaveCount(8);
    const original = await frameBox(page, P);
    const dragHandle = async (name: string, dx: number, dy: number) => {
      const h = (await page.locator(`g.resize-handles[data-key="${P}"] rect[data-handle="${name}"]`).boundingBox())!;
      const [x, y] = [h.x + h.width / 2, h.y + h.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 });
      await page.mouse.move(x + dx, y + dy, { steps: 3 });
      await page.mouse.up();
    };
    await dragHandle("se", 60, 40);
    const grown = await frameBox(page, P);
    expect(grown.w).toBeGreaterThan(original.w);
    expect(grown.h).toBeGreaterThan(original.h);
    expect([grown.x, grown.y]).toEqual([original.x, original.y]);

    await dragHandle("se", -3000, -3000);
    const shrunk = await frameBox(page, P);
    const g = await geometry(page);
    const right = Math.max(...STEPS.map((m) => g.nodes[m]!.x + g.nodes[m]!.w));
    const bottom = Math.max(...STEPS.map((m) => g.nodes[m]!.y + g.nodes[m]!.h));
    expect(shrunk.y + shrunk.h).toBe(bottom + PADDING + LABEL_BAND);
    expect(shrunk.x + shrunk.w).toBeGreaterThanOrEqual(right + PADDING);
    expect(shrunk.w).toBeLessThan(grown.w);
    for (const m of STEPS) expect(inside(shrunk, g.nodes[m]!, PADDING), m).toBe(true);

    await page.locator("svg.diagram").focus();
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => frameBox(page, P)).toEqual(grown);
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => frameBox(page, P)).toEqual(original);
  });

  test("AC-11: frame selection", async ({ page, app }) => {
    await openV5Level2(page, app);
    // The border band selects the owner and highlights its source lines.
    const [bx, by] = await bandPoint(page, E);
    await page.mouse.click(bx, by);
    await expect(frameLocator(page, E)).toHaveClass(/selected/);
    await expect(page.locator(".line.hl").first()).toContainText(":Environment a owl:Class");

    // A click on the canvas clears the selection; one on the empty interior selects the owner (idea 0006 Q31).
    const sb0 = await screenBox(page, E);
    const free = await findPoint(page, { x: sb0.x - 40, y: sb0.y - 40, w: 30, h: 30 }, E, "background");
    if (!free) throw new Error("no free canvas point above-left of the frame");
    await page.mouse.click(free[0], free[1]);
    await expect(page.locator("g.frame.selected, g.node.selected")).toHaveCount(0);
    const [ix, iy] = await interiorPoint(page, E, "top-left");
    await page.mouse.click(ix, iy);
    await expect(frameLocator(page, E)).toHaveClass(/selected/);
    await expect(page.locator("g.node.selected")).toHaveCount(0);

    // A click on a member inside selects the member, not the frame.
    await page.locator(`g.node[data-key="${ENVS[0]}"]`).click();
    await expect(page.locator(`g.node[data-key="${ENVS[0]}"]`)).toHaveClass(/selected/);
    await expect(frameLocator(page, E)).not.toHaveClass(/selected/);

    // An Alt+drag started in the interior is an intersect rubberband: it selects the members it
    // touches (and the frame it lies in) and moves nothing.
    const before = await frameBox(page, E);
    const [ex, ey] = await interiorPoint(page, E, "bottom-right");
    await page.keyboard.down("Alt");
    await dragMouse(page, [ix, iy], [ex, ey]);
    await page.keyboard.up("Alt");
    const selected = await page.locator("g.node.selected").evaluateAll((gs) => gs.map((g) => g.getAttribute("data-key")));
    expect(selected.length).toBeGreaterThan(0);
    for (const k of selected) expect(ENVS).toContain(k);
    expect(await frameBox(page, E)).toEqual(before);

    // A rubberband that fully encloses the frame selects it.
    const sb = await screenBox(page, E);
    const start = await findPoint(page, { x: sb.x - 40, y: sb.y - 40, w: 30, h: 30 }, E, "background");
    if (!start) throw new Error("no free canvas point above-left of the frame");
    await page.mouse.move(start[0], start[1]);
    await page.mouse.down();
    await page.mouse.move(sb.x + sb.w / 2, sb.y + sb.h / 2, { steps: 3 });
    await page.mouse.move(sb.x + sb.w + 10, sb.y + sb.h + 10, { steps: 3 });
    await page.mouse.up();
    await expect(frameLocator(page, E)).toHaveClass(/selected/);

    // A drag started in the interior moves the frame and its members by the same amount.
    const g0 = await geometry(page);
    const f0 = await frameBox(page, E);
    const [mx, my] = await interiorPoint(page, E, "bottom-right");
    await dragMouse(page, [mx, my], [mx + 60, my + 40]);
    await expect.poll(async () => (await frameBox(page, E)).x).not.toBe(f0.x);
    const f1 = await frameBox(page, E);
    const g1 = await geometry(page);
    const [dx, dy] = [f1.x - f0.x, f1.y - f0.y];
    expect(dx).toBeGreaterThan(0);
    expect(dy).toBeGreaterThan(0);
    for (const m of ENVS) expect([g1.nodes[m]!.x - g0.nodes[m]!.x, g1.nodes[m]!.y - g0.nodes[m]!.y], m).toEqual([dx, dy]);
  });
});
