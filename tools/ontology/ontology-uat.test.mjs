// The generic UAT suite (spec 0015 FR-9, FR-16; ADR-1024 point 4): finds every ONTOLOGY_DIRECTORY under data/,
// checks it is valid, runs each of its UAT files offline against its own ontology.owl.ttl through the
// domain-ai-expert eval command (ADR-1022 point 3), and runs its reasoner/ checks. No API key, no network.
// A new ontology directory is checked here with no new test code. Committed data is expected, so finding no
// ONTOLOGY_DIRECTORY at all is a failure, not a reason to skip.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { listOntologyDirs, requireOntologyDirs, uatFiles, validateOntologyDir } from "./ontology-dirs.mjs";
import { runReasonerChecks } from "./reasoner-checks.mjs";
import { ROOT, failedItems, runOffline } from "./uat-offline.mjs";

const dirs = listOntologyDirs(ROOT);

it("finds at least one ONTOLOGY_DIRECTORY under data/", () => {
  assert.doesNotThrow(() => requireOntologyDirs(ROOT));
});

for (const dir of dirs) {
  const abs = path.join(ROOT, dir);
  describe(dir, () => {
    it("is valid (ontology.owl.ttl parses, UAT/ has a UAT file)", () => {
      assert.deepEqual(validateOntologyDir(ROOT, dir), []);
    });

    for (const uat of uatFiles(abs)) {
      const rel = path.relative(abs, uat);
      it(`${rel} passes offline against ontology.owl.ttl`, () => {
        const { code, out } = runOffline({ golden: uat, ontology: path.join(abs, "ontology.owl.ttl") });
        assert.equal(code, 0, `${dir}: ${rel} failed: ${failedItems(out).join(", ") || "(see output)"}\n${out}`);
        assert.match(out, /^PASS /m, `${rel} has no item`);
      });
    }

    it("reasoner/ checks pass (golden files and mutations, offline)", () => {
      const failures = runReasonerChecks(abs, { label: dir }).filter((r) => !r.ok);
      assert.deepEqual(failures.map((f) => f.message), []);
    });
  });
}
