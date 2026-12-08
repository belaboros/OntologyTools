// Test of the committed diagram of ACME B (spec 0021 FR-18, spec 0022 FR-15): the platform is drawn as one crossing
// grid with class shapes, made at level 1 and inherited by the others, and nothing overlaps. The grid comes from the diagram editor's own code, started as a child
// process: tools import no app code (ADR-1022). Further environments and services may join the grid.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./acme-check.mjs";

const SUPPORT = path.join(ROOT, "apps/ontology-diagram-editor/test/support");
const NS = "http://analytical.platform.acme.org#";
const COLUMNS = ["LAB", "DEV", "ACC", "PRD"].map((k) => NS + k);
const ROWS = ["AWS", "Databricks", "PowerBI"].map((k) => NS + k);

/** The newest version of the ontology: data/ontology-acme-analytical-platform-b-v<MAJOR>.<MINOR>. */
function newestDirectory() {
  const versions = fs.readdirSync(path.join(ROOT, "data")).flatMap((name) => {
    const match = /^ontology-acme-analytical-platform-b-v(\d+)\.(\d+)$/.exec(name);
    return match ? [{ name, major: Number(match[1]), minor: Number(match[2]) }] : [];
  });
  versions.sort((a, b) => b.major - a.major || b.minor - a.minor);
  assert.ok(versions[0], "no directory of ACME B");
  return path.join(ROOT, "data", versions[0].name);
}

const contains = (outer, inner) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

/** What a print script of the diagram editor says about the newest version: level -> list. */
function print(script) {
  const run = spawnSync(process.execPath, [path.join(SUPPORT, script), path.join(newestDirectory(), "ontology.owl.ttl")], { cwd: ROOT, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  return new Map(Object.entries(JSON.parse(run.stdout)));
}

const platformAt = (levels, level) => levels.get(String(level)).find((g) => g.owner === `${NS}AcmeAnalyticalPlatform`);

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("the grid of ACME B (spec 0021)", () => {
  it("AC-18 grid of FR-18", () => {
    const levels = print("print-grids.ts");
    for (const level of [1, 2, 3, 4]) {
      const grid = platformAt(levels, level);
      assert.ok(grid, `the platform is a grid at level ${level}`);
      assert.equal(grid.definedAt, 1);
      assert.deepEqual([grid.columnClass, grid.rowClass], [`${NS}Environment`, `${NS}PlatformService`]);
      const known = (bars, names) => bars.map((b) => b.key).filter((key) => names.includes(key));
      assert.deepEqual(known(grid.columns, COLUMNS), COLUMNS, `columns at level ${level}`);
      assert.deepEqual(known(grid.rows, ROWS), ROWS, `rows at level ${level}`);
      for (const bar of [...grid.columns, ...grid.rows]) assert.ok(contains(grid.box, bar.box), `${bar.key} lies inside the grid at level ${level}`);
    }
  });
});

describe("the class shapes of ACME B (spec 0022)", () => {
  it("AC-15 class shapes at all levels", () => {
    const levels = print("print-grids.ts");
    for (const level of [1, 2, 3, 4]) {
      const grid = platformAt(levels, level);
      assert.equal(grid?.definedAt, 1);
      assert.ok(grid.headings, `class shapes at level ${level}`);
      assert.deepEqual([grid.headings.columns.key, grid.headings.rows.key], [`${NS}Environment`, `${NS}PlatformService`]);
      for (const { key, box } of Object.values(grid.headings)) assert.ok(contains(grid.box, box), `${key} lies inside the grid at level ${level}`);
    }
  });

  it("AC-15 no overlaps", () => {
    for (const [level, all] of print("print-boxes.ts")) {
      const parents = new Map(all.map((b) => [b.key, b.parent]));
      const isInside = (key, outer) => {
        for (let at = parents.get(key); at !== undefined; at = parents.get(at)) if (at === outer) return true;
        return false;
      };
      const drawn = all.filter((b) => b.kind !== "bar");
      assert.ok(drawn.length > 1);
      drawn.forEach((a, i) => {
        for (const b of drawn.slice(i + 1)) {
          if (!isInside(a.key, b.key) && !isInside(b.key, a.key)) assert.ok(!overlap(a.box, b.box), `${a.key} and ${b.key} overlap at level ${level}`);
        }
      });
    }
  });
});
