// The reasoner checks of one ONTOLOGY_DIRECTORY (spec 0015 FR-16, ADR-1024 point 4), run offline only:
// - every reasoner/*.yaml|yml other than mutations.yaml is a golden file in the UAT format that must pass;
// - reasoner/mutations.yaml lists mutations: remove these exact texts (each must occur once) from a copy of
//   ontology.owl.ttl, run this UAT of the directory on it, and these items must FAIL.
// The generic suite (ontology-uat.test.mjs) runs them; the pre-commit hook and 20_run_all_UAT.sh do not.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import YAML from "yaml";
import { reasonerFiles } from "./ontology-dirs.mjs";
import { failedItems, runOffline } from "./uat-offline.mjs";

const ONTOLOGY = "ontology.owl.ttl";

/** @typedef {{ name: string, ok: boolean, message: string }} CheckResult */
/** @typedef {{ id: string, uat: string, remove: string[], mustFail: string[] }} Mutation */

/**
 * Removes each text from `text`; a text that does not occur exactly once is a problem and is not removed.
 * @param {string} text the ontology
 * @param {string[]} remove
 * @returns {{ text: string, problems: string[] }}
 */
export function applyMutation(text, remove) {
  const problems = [];
  let result = text;
  remove.forEach((needle, i) => {
    const n = text.split(needle).length - 1;
    if (n === 1) result = result.replace(needle, () => "");
    else problems.push(`text ${i + 1} of remove occurs ${n} times in ${ONTOLOGY} (expected once)`);
  });
  return { text: result, problems };
}

const isText = (x) => typeof x === "string" && x.length > 0;
const isTextList = (x) => Array.isArray(x) && x.length > 0 && x.every(isText);

/** Checks one parsed mutation entry; returns a problem or null. */
function mutationProblem(m, i) {
  if (m === null || typeof m !== "object") return `entry ${i + 1} is not a mapping`;
  const missing = [["id", m.id], ["uat", m.uat]].filter(([, v]) => !isText(v)).map(([k]) => k);
  if (!(isText(m.remove) || isTextList(m.remove))) missing.push("remove");
  if (!isTextList(m.mustFail)) missing.push("mustFail");
  return missing.length ? `entry ${i + 1}${isText(m.id) ? ` (${m.id})` : ""} needs ${missing.join(", ")}` : null;
}

/**
 * Parses reasoner/mutations.yaml.
 * @param {string} file
 * @returns {Mutation[]}
 * @throws {Error} on a YAML error or an entry without id, uat, remove or mustFail.
 */
export function parseMutations(file) {
  const doc = YAML.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(doc)) throw new Error("expected a list of mutations");
  const problems = doc.map(mutationProblem).filter(Boolean);
  if (problems.length) throw new Error(problems.join("; "));
  return doc.map((m) => ({ id: m.id, uat: m.uat, remove: [m.remove].flat(), mustFail: m.mustFail }));
}

/** Runs one golden file offline against the directory's ontology. */
function goldenCheck(dir, label, file) {
  const rel = path.relative(dir, file);
  const { code, out } = runOffline({ golden: file, ontology: path.join(dir, ONTOLOGY) });
  if (code === 0) return { name: `${label} ${rel}`, ok: true, message: "" };
  const failed = failedItems(out);
  const why = failed.length ? `failed: ${failed.join(", ")}` : `could not run (exit ${code})\n${out}`;
  return { name: `${label} ${rel}`, ok: false, message: `${label} ${rel} ${why}` };
}

/** Runs the mutation's UAT on `mutated` (an ontology text) and lists the mustFail items that did not fail. */
function survivors(dir, m, mutated) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mutation-"));
  try {
    const ontology = path.join(tmp, ONTOLOGY);
    fs.writeFileSync(ontology, mutated);
    const { out } = runOffline({ golden: path.join(dir, m.uat), ontology });
    const failed = new Set(failedItems(out));
    return m.mustFail.filter((id) => !failed.has(id));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** Checks one mutation: its texts occur once, its UAT exists, and every mustFail item fails without the texts. */
function mutationCheck(dir, label, m, text) {
  const name = `${label} mutation ${m.id}`;
  const fail = (why) => ({ name, ok: false, message: `${name}: ${why}` });
  const { text: mutated, problems } = applyMutation(text, m.remove);
  if (problems.length) return fail(problems.map((p) => `${p}; update or delete this mutation`).join("\n"));
  if (!fs.existsSync(path.join(dir, m.uat))) return fail(`its uat ${m.uat} does not exist; update or delete this mutation`);
  const left = survivors(dir, m, mutated);
  return left.length ? fail(left.map((id) => `${id} still passes without the removed text`).join("\n")) : { name, ok: true, message: "" };
}

/** Runs every mutation of the file, or reports the file when it does not parse. */
function mutationChecks(dir, label, file) {
  let mutations;
  try {
    mutations = parseMutations(file);
  } catch (err) {
    return [{ name: `${label} reasoner/mutations.yaml`, ok: false, message: `${label} reasoner/mutations.yaml: ${err.message}` }];
  }
  const text = fs.readFileSync(path.join(dir, ONTOLOGY), "utf8");
  return mutations.map((m) => mutationCheck(dir, label, m, text));
}

/**
 * Runs the reasoner checks of one ONTOLOGY_DIRECTORY, offline.
 * @param {string} dir the directory (absolute, or relative to the working directory)
 * @param {{ label?: string }} [options] how messages name the directory (default: `dir`)
 * @returns {CheckResult[]} one result per golden file and per mutation (or one for an unparsable mutations file).
 */
export function runReasonerChecks(dir, { label = dir } = {}) {
  const abs = path.resolve(dir);
  const { golden, mutations } = reasonerFiles(abs);
  return [...golden.map((f) => goldenCheck(abs, label, f)), ...(mutations ? mutationChecks(abs, label, mutations) : [])];
}
