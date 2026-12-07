// The ONTOLOGY_DIRECTORY layout (spec 0015, ADR-1024), in one place: the name pattern, discovery, validity,
// the UAT and reasoner file lists, and which directories a set of staged files touches. The pre-commit hook
// (uat-hook.mjs) and the generic suite (ontology-uat.test.mjs) import it; 20_run_all_UAT.sh calls its
// command line, run from the repo root:
//   node tools/ontology/ontology-dirs.mjs list              one directory per line, exit 0 (even with none)
//   node tools/ontology/ontology-dirs.mjs validate <dir>…   "<dir>: <problem>" lines, exit 1 if any is invalid
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadTurtle } from "./turtle.mjs";

/** `ontology-<slug>-v<MAJOR>.<MINOR>` (FR-1); the slug is also checked to be kebab-case (see isOntologyDirName). */
const NAME = /^ontology-([a-z0-9-]+)-v(\d+)\.(\d+)$/;
const ONTOLOGY = "ontology.owl.ttl";
const YAML = /\.ya?ml$/;
const PATTERN_TEXT = "ontology-<slug>-v<MAJOR>.<MINOR>";

/** @param {string} name a base name @returns {boolean} whether it names an ONTOLOGY_DIRECTORY (FR-1). */
export function isOntologyDirName(name) {
  const slug = NAME.exec(name)?.[1];
  return slug !== undefined && !slug.startsWith("-") && !slug.endsWith("-") && !slug.includes("--");
}

/**
 * @param {string} dir an ONTOLOGY_DIRECTORY path, e.g. `data/ontology-acme-v4.1`
 * @returns {string} the directory of the next MAJOR version beside it, e.g. `data/ontology-acme-v5.0` (FR-5).
 */
export function nextMajorDir(dir) {
  const [, slug, major] = NAME.exec(path.basename(dir));
  return path.join(path.dirname(dir), `ontology-${slug}-v${Number(major) + 1}.0`);
}

/** Orders names by slug, then MAJOR and MINOR as numbers, so v10.0 comes after v9.0. */
function compareNames(a, b) {
  const [, sa, ma, na] = NAME.exec(a);
  const [, sb, mb, nb] = NAME.exec(b);
  if (sa !== sb) return sa < sb ? -1 : 1;
  return Number(ma) - Number(mb) || Number(na) - Number(nb);
}

/**
 * @param {string} root the repo root (or a test root) holding data/
 * @returns {string[]} the ONTOLOGY_DIRECTORIES under `<root>/data`, as `data/<name>` paths, sorted.
 */
export function listOntologyDirs(root) {
  let entries;
  try {
    entries = fs.readdirSync(path.join(root, "data"), { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((e) => e.isDirectory() && isOntologyDirName(e.name))
    .map((e) => e.name)
    .sort(compareNames)
    .map((name) => `data/${name}`);
}

/** Like listOntologyDirs, but throws when there is none (committed data is expected, ADR-1022). */
export function requireOntologyDirs(root) {
  const dirs = listOntologyDirs(root);
  if (dirs.length === 0) throw new Error(`no ONTOLOGY_DIRECTORY under data/ of ${root} (${PATTERN_TEXT})`);
  return dirs;
}

/** The sorted `*.yaml` / `*.yml` files of `folder`, as paths joined to it; none when it does not exist. */
function yamlFiles(folder) {
  let names;
  try {
    names = fs.readdirSync(folder, { withFileTypes: true });
  } catch {
    return [];
  }
  return names
    .filter((e) => e.isFile() && YAML.test(e.name))
    .map((e) => e.name)
    .sort()
    .map((name) => path.join(folder, name));
}

/** @param {string} dir an ONTOLOGY_DIRECTORY @returns {string[]} its UAT files (FR-2, FR-3). */
export function uatFiles(dir) {
  return yamlFiles(path.join(dir, "UAT"));
}

/**
 * @param {string} dir an ONTOLOGY_DIRECTORY
 * @returns {{ golden: string[], mutations: string | null }} its reasoner golden files and its mutations file (FR-16).
 */
export function reasonerFiles(dir) {
  const mutations = path.join(dir, "reasoner", "mutations.yaml");
  return {
    golden: yamlFiles(path.join(dir, "reasoner")).filter((f) => f !== mutations),
    mutations: fs.existsSync(mutations) ? mutations : null,
  };
}

/** Why `abs` is not an ONTOLOGY_DIRECTORY of `root`, or null when it is one. */
function notOntologyDir(root, abs) {
  const data = path.resolve(root, "data");
  if (path.dirname(abs) !== data || !isOntologyDirName(path.basename(abs))) return `not under data/ with a name like ${PATTERN_TEXT}`;
  if (!fs.statSync(abs, { throwIfNoEntry: false })?.isDirectory()) return "does not exist";
  return null;
}

/** The problem with `<abs>/ontology.owl.ttl`, or null when it parses. */
function ontologyProblem(abs) {
  const file = path.join(abs, ONTOLOGY);
  if (!fs.existsSync(file)) return `missing ${ONTOLOGY}`;
  try {
    loadTurtle(file);
    return null;
  } catch (err) {
    return `${ONTOLOGY} does not parse: ${err.cause?.message ?? err.message}`;
  }
}

/**
 * Checks FR-2: `ontology.owl.ttl` exists and parses, and `UAT/` has at least one UAT file.
 * @param {string} root
 * @param {string} dir relative to `root` (a trailing slash is fine) or absolute
 * @returns {string[]} the problems; empty when the directory is valid.
 */
export function validateOntologyDir(root, dir) {
  const abs = path.resolve(root, dir);
  const notDir = notOntologyDir(root, abs);
  if (notDir) return [`not an ONTOLOGY_DIRECTORY (${notDir})`];
  const problems = [];
  const ontology = ontologyProblem(abs);
  if (ontology) problems.push(ontology);
  if (uatFiles(abs).length === 0) problems.push("no UAT file in UAT/ (*.yaml, *.yml)");
  return problems;
}

/** The `data/<name>` ONTOLOGY_DIRECTORY a repo-relative path lies in, or null. */
function dirOf(file) {
  const [top, name, ...rest] = file.split(/[\\/]/);
  return top === "data" && rest.length > 0 && isOntologyDirName(name) ? `data/${name}` : null;
}

/**
 * The ONTOLOGY_DIRECTORIES a commit touches (FR-4): those holding a staged added, changed, renamed or
 * deleted file that still exist (a directory deleted entirely, or the old name of a rename, is dropped).
 * @param {{ root: string, staged: string[], deleted?: string[] }} options paths relative to `root`
 * @returns {string[]} `data/<name>` paths, sorted like listOntologyDirs.
 */
export function selectStagedDirs({ root, staged, deleted = [] }) {
  const touched = new Set([...staged, ...deleted].map(dirOf).filter(Boolean));
  return listOntologyDirs(root).filter((d) => touched.has(d));
}

/** The command line; returns the exit code. */
function main(argv) {
  const [command, ...dirs] = argv;
  const root = process.cwd();
  if (command === "list" && dirs.length === 0) {
    for (const d of listOntologyDirs(root)) console.log(d);
    return 0;
  }
  if (command === "validate" && dirs.length > 0) {
    let invalid = 0;
    for (const d of dirs) {
      const problems = validateOntologyDir(root, d);
      for (const p of problems) console.log(`${d.replace(/\/+$/, "")}: ${p}`);
      if (problems.length) invalid++;
    }
    return invalid ? 1 : 0;
  }
  console.error("usage: ontology-dirs.mjs list | validate <dir>…");
  return 64;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
