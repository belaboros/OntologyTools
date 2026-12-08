// Spec 0023: dragging the ends of an arrow along the outlines of its shapes, in both line shapes (AC-1),
// and what stays after saving, reopening, moving a shape and a reset (AC-9, AC-13, AC-17).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FILE, Harness, PNS, writeLayout } from "./drawio-scenarios.ts";
import { dragBy, expect, nodeLocator, orthogonal, ORTHOGONAL_GUIDE, test } from "./support.ts";

const AB = `property ${PNS}A ${PNS}ab ${PNS}B`;

for (const [shape, guideFile] of [["straight", undefined], ["orthogonal", ORTHOGONAL_GUIDE]] as const) {
  test.describe(`${shape} lines`, () => {
    test.use({ guideFile });

    test("drag to each side", async ({ page, app, root }) => {
      const ttl = readFileSync(join(root, FILE));
      writeLayout(root);
      await page.setViewportSize({ width: 1600, height: 1000 });
      await page.goto((await app([FILE])).url);
      await expect(page.locator("svg.diagram g.node")).toHaveCount(5);
      const h = new Harness(page);
      await page.locator(`g.edge[data-key="${AB}"] text.edge-label`).click();
      await expect(page.locator(".end-handle")).toHaveCount(2);
      for (const [end, name] of [["target", "B"], ["source", "A"]] as const) {
        const b = await h.node(name);
        const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
        const sides: [number, number][] = [[cx, b.y], [b.x + b.w, cy], [cx, b.y + b.h], [b.x, cy]];
        for (const [x, y] of sides) {
          const before = (await h.geo()).edges[AB]!.points;
          const [from, kept] = end === "source" ? [before[0]!, before.at(-1)!] : [before.at(-1)!, before[0]!];
          // Beyond the side, and 3 px off its middle, so that the end snaps.
          const beyond = { x: x + Math.sign(x - cx) * 12 + (x === cx ? 3 : 0), y: y + Math.sign(y - cy) * 12 + (y === cy ? 3 : 0) };
          await h.drag(await h.screen(from[0], from[1]), await h.screen(beyond.x, beyond.y));
          const { points } = (await h.geo()).edges[AB]!;
          expect(end === "source" ? points[0] : points.at(-1)).toEqual([x, y]);
          expect(end === "source" ? points.at(-1) : points[0]).toEqual(kept);
          if (shape === "orthogonal") expect(orthogonal(points)).toBe(true);
        }
      }
      await expect(page.locator("g.edge.selected")).toHaveAttribute("data-key", AB);
      await expect(page.locator(".unsaved")).toBeVisible();
      expect(readFileSync(join(root, FILE)).equals(ttl)).toBe(true);
    });

    test("save and reopen, move a shape, reset", async ({ page, app, root }) => {
      const file = join(root, `${FILE}.L1.json`);
      const ttl = readFileSync(join(root, FILE));
      const reset = page.getByRole("button", { name: "Reset connection points" });
      const save = async () => {
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page.locator(".unsaved")).toHaveCount(0);
      };
      const open = async () => {
        const running = await app([FILE]);
        await page.goto(running.url);
        await expect(page.locator("svg.diagram g.node")).toHaveCount(5);
        return running;
      };
      const selectArrow = () => page.locator(`g.edge[data-key="${AB}"] text.edge-label`).click();
      writeLayout(root);
      await page.setViewportSize({ width: 1600, height: 1000 });
      const first = await open();
      const h = new Harness(page);
      const route = async () => (await h.geo()).edges[AB]!.points;
      const untouched = await route();
      await selectArrow();
      await expect(reset).toBeDisabled();

      // The source end goes to 25% of A's top; points are whole units.
      const a = await h.node("A");
      const [from] = untouched;
      await h.drag(await h.screen(from![0], from![1]), await h.screen(a.x + a.w / 4 + 2, a.y - 15));
      const placed = await route();
      expect(placed[0]).toEqual([Math.round(a.x + a.w / 4), a.y]);
      await expect(reset).toBeEnabled();
      await save();
      const bytes = readFileSync(file);
      expect(JSON.parse(bytes.toString()).edges[AB].placed).toEqual({ source: { side: "top", at: 0.25 } });
      await first.stop();

      await open();
      expect(await route()).toEqual(placed);
      await expect(page.locator(".unsaved")).toHaveCount(0);
      await page.getByRole("button", { name: "Save" }).click();
      expect(readFileSync(file).equals(bytes)).toBe(true);

      await dragBy(page, nodeLocator(page, `${PNS}A`).locator("rect.node-box"), 30, 60);
      const moved = await h.node("A");
      expect(moved).not.toEqual(a);
      expect((await route())[0]).toEqual([Math.round(moved.x + moved.w / 4), moved.y]);
      await page.getByRole("button", { name: "Undo" }).click();
      expect(await route()).toEqual(placed);

      await selectArrow();
      await reset.click();
      await expect(reset).toBeDisabled();
      expect(await route()).toEqual(untouched);
      await save();
      expect(JSON.parse(readFileSync(file, "utf8")).edges[AB].placed).toBeUndefined();
      expect(readFileSync(join(root, FILE)).equals(ttl)).toBe(true);
    });
  });
}
