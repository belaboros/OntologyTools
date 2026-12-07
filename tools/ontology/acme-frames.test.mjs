// Tests of the frames of the committed ACME ontology (spec 0019): chosen in the layout files, not in the
// ontology. The frames come from the diagram editor's own code, started as a child process: tools import no
// app code (ADR-1022). Only the frames and members of the spec's table are fixed; the user may add others.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ONTOLOGY_DEFAULT, ROOT } from "./acme-check.mjs";

const PRINT_FRAMES = path.join(ROOT, "apps/ontology-diagram-editor/test/support/print-frames.ts");
const NS = "http://analytical.platform.acme.org#";

/** The table of spec 0019 FR-16: [owner, level, members, members added at level 3]. */
const TABLE = [
  ["PlatformResource", 1, ["DataProduct", "Dashboard", "AnalyticalApplication", "MLModel", "AIModel", "AIApplication"], ["TeamPlatformResource", "FundedPlatformResource", "PersonalPlatformResource"]],
  ["Environment", 2, ["LAB", "DEV", "ACC", "PRD"], []],
  ["Productionization", 2, ["LAB_to_DEV", "DEV_to_ACC", "ACC_to_PRD", "Approval1", "Approval2", "Approval3"], []],
  ["Budget", 3, ["WorkloadBudget", "CollectiveLabBudget", "PersonalEngineerBudget"], []],
  ["Department", 3, ["ProductDepartment", "PlatformDepartment"], []],
  ["Team", 3, ["ProductTeam", "PlatformTeam"], []],
];

const contains = (outer, inner) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

/** The memberships of the table that a level shows: [owner, member, level where it is defined]. */
const expectedAt = (level) =>
  TABLE.flatMap(([owner, at, members, later]) => [...members.map((m) => [owner, m, at]), ...later.map((m) => [owner, m, 3])]).filter(([, , at]) => at <= level);

describe("frames of the ACME ontology (spec 0019)", () => {
  it("AC-15: the ontology says nothing about frames", () => {
    assert.doesNotMatch(fs.readFileSync(ONTOLOGY_DEFAULT, "utf8"), /drawAs/);
  });

  it("AC-16: frames and members of the table", () => {
    const run = spawnSync(process.execPath, [PRINT_FRAMES, ONTOLOGY_DEFAULT], { cwd: ROOT, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const levels = new Map(Object.entries(JSON.parse(run.stdout)));
    for (const level of [1, 2, 3, 4]) {
      const frames = new Map(levels.get(String(level)).map((f) => [f.owner, f]));
      for (const [owner, at] of TABLE) assert.equal(frames.get(NS + owner)?.definedAt, at <= level ? at : undefined, `${owner} at level ${level}`);
      for (const [owner, member, at] of expectedAt(level)) {
        const frame = frames.get(NS + owner);
        const found = frame.members.find((m) => m.key === NS + member);
        assert.equal(found?.definedAt, at, `${member} in ${owner} at level ${level}`);
        assert.ok(contains(frame.box, found.box), `${member} lies inside ${owner} at level ${level}`);
      }
    }
  });
});
