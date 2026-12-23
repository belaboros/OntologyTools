// Spec 0025 AC-6: nothing in the app or its shipped guides offers an orthogonal line shape any more. The algorithm
// "Orthogonal" of spec 0030 comes from the package and is found by its property `rightAngled`, not by its name.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const APP = join(import.meta.dirname, "../../..");
const filesOf = (dir: string) => readdirSync(join(APP, dir), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));

it("no source file and no shipped guide has a line shape", () => {
  const files = [...filesOf("src"), ...filesOf("design-guides")];
  expect(files.length).toBeGreaterThan(50);
  // ELK's own option of that name only decides how much room it leaves between the shapes.
  const textOf = (file: string) => readFileSync(file, "utf8").replace('"elk.edgeRouting": "ORTHOGONAL"', "");
  expect(files.filter((file) => /line-?\s?shape|orthogonal/i.test(textOf(file)))).toEqual([]);
});
