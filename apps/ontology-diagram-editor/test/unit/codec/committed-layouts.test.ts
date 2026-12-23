// Spec 0025 AC-8: the committed layout files of the ontologies in data/ open with every box and every valid route as
// saved, and with only the known levels unsaved.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { currentLayout, openSession, showLevel, unsavedLevels, type Level, type LevelFiles } from "../../../src/session/index.ts";
import type { Layout } from "../../../src/model/index.ts";
import { measureText, VARIANT_B } from "../../support/guide.ts";
import { invalidRoutes } from "../../support/edits.ts";

const DATA = join(import.meta.dirname, "../../../../../data");
const FILE = "ontology.owl.ttl";
const LEVELS: Level[] = [1, 2, 3, 4];
const options = { guide: VARIANT_B, measure: measureText };
/**
 * Levels that are unsaved on opening: in levels 2 and 3 of v4.0 AnalyticalApp is wider than the guide makes it, and level 4 of b-v1.0 lacks arrows that its ontology has.
 */
const UNSAVED: Readonly<Record<string, (level: Level) => Level[]>> = {
  "ontology-acme-analytical-platform-v4.0": (level) => (level === 2 || level === 3 ? [level] : []),
  "ontology-acme-analytical-platform-b-v1.0": (level) => (level === 4 ? [4] : []),
};
const RESIZED = "http://analytical.platform.acme.org#AnalyticalApp";
const ontologies = readdirSync(DATA).filter((dir) => existsSync(join(DATA, dir, `${FILE}.L1.json`)));

it("there are committed layouts to check", () => {
  expect(ontologies.length).toBeGreaterThan(0);
});

describe.each(ontologies)("%s", (dir) => {
  const read = (name: string) => readFileSync(join(DATA, dir, name), "utf8");
  const files: LevelFiles = Object.fromEntries(LEVELS.map((level) => [level, read(`${FILE}.L${level}.json`)]));

  it.each(LEVELS)("level %i opens as saved", async (level) => {
    const s = await showLevel(await openSession({ path: FILE, text: read(FILE), files }, options), level, options);
    const saved = JSON.parse(files[level]!) as Layout;
    const { nodes, edges } = currentLayout(s);
    const { [RESIZED]: resized, ...others } = saved.nodes;
    expect(nodes).toMatchObject(dir.endsWith("-v4.0") ? others : saved.nodes);
    if (resized) expect(nodes[RESIZED]).toMatchObject({ x: resized.x, y: resized.y });
    expect(edges).toMatchObject(saved.edges);
    expect(invalidRoutes({ nodes, edges })).toEqual([]);
    expect(unsavedLevels(s)).toEqual(UNSAVED[dir]?.(level) ?? []);
  });
});
