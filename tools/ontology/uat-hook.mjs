// The ontology-uat pre-commit hook (spec 0015 FR-4, FR-5; ADR-1024 point 3). Run from the repo root by
// pre-commit with the staged added, changed and renamed files as arguments; it adds the staged deletions
// itself. For every ONTOLOGY_DIRECTORY those files touch (and that still exists), it checks validity and runs
// each UAT offline against the directory's ontology.owl.ttl: reasoner only, no API key, no network. It runs
// no file under reasoner/. Exit codes: 0 every selected directory passes (or none is selected), 1 otherwise.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { nextMajorDir, selectStagedDirs, uatFiles, validateOntologyDir } from "./ontology-dirs.mjs";
import { failedItems, runOffline } from "./uat-offline.mjs";

const NAME = "ontology-uat";
const DOCS = 'See "Ontology directories" in data/README.md.';

/** The staged deletions of the repository in `root` (none outside a git repository). */
function stagedDeletions(root) {
  const r = spawnSync("git", ["diff", "--cached", "--name-only", "--diff-filter=D", "-z"], { cwd: root, encoding: "utf8" });
  return r.status === 0 ? r.stdout.split("\0").filter(Boolean) : [];
}

/** Runs every UAT of a valid directory offline; returns one line per failing UAT file. */
function failingUats(root, dir) {
  const abs = path.join(root, dir);
  const ontology = path.join(abs, "ontology.owl.ttl");
  return uatFiles(abs).flatMap((uat) => {
    const { code, out } = runOffline({ golden: uat, ontology });
    if (code === 0) return [];
    const failed = failedItems(out);
    const rel = path.relative(abs, uat).split(path.sep).join("/");
    return [`${NAME}: ${dir}: ${rel} failed: ${failed.length ? failed.join(", ") : `could not run (exit ${code})\n${out}`}`];
  });
}

/** The advice printed after a failing UAT (FR-5). */
function breakingChangeAdvice(dir) {
  return [
    "If an existing UAT now fails because of a deliberate breaking change, do not edit it here: create the next MAJOR",
    `version directory ${nextMajorDir(dir)}/ (copy this one), adapt the UATs there and commit that. ${DOCS}`,
  ].join("\n");
}

/** Checks one directory; returns the lines to print (empty when it passes). */
function checkDir(root, dir) {
  const problems = validateOntologyDir(root, dir);
  if (problems.length) return [...problems.map((p) => `${NAME}: ${dir}: ${p}`), `An ONTOLOGY_DIRECTORY needs ontology.owl.ttl that parses and a UAT file in UAT/. ${DOCS}`];
  const failing = failingUats(root, dir);
  return failing.length ? [...failing, breakingChangeAdvice(dir)] : [];
}

function main(staged) {
  const root = process.cwd();
  const dirs = selectStagedDirs({ root, staged, deleted: stagedDeletions(root) });
  const lines = dirs.flatMap((dir) => checkDir(root, dir));
  if (lines.length) console.error(lines.join("\n"));
  return lines.length ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
