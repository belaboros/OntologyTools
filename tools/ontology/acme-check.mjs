// Building blocks shared by the ACME ontology checks (check-departments.mjs, check-workload-budget.mjs,
// check-personal-engineer-budget.mjs; ADR-1020):
// prefixes and term helpers, triple and restriction matchers, and the runner that prints PASS/FAIL lines.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs as parseCliArgs } from "node:util";
import N3 from "n3";
import { loadTurtle, readList } from "./turtle.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
/** The default ontology: the ACME ONTOLOGY_DIRECTORY v4.0 (spec 0015). It moves with the ontology's version. */
export const ONTOLOGY_DEFAULT = path.join(ROOT, "data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl");

export const PREFIXES = new Map([
  ["", "http://analytical.platform.acme.org#"],
  ["owl", "http://www.w3.org/2002/07/owl#"],
  ["rdf", "http://www.w3.org/1999/02/22-rdf-syntax-ns#"],
  ["rdfs", "http://www.w3.org/2000/01/rdf-schema#"],
  ["skos", "http://www.w3.org/2004/02/skos/core#"],
  ["xsd", "http://www.w3.org/2001/XMLSchema#"],
]);
const TURTLE_PREFIXES = [...PREFIXES].map(([p, ns]) => `@prefix ${p}: <${ns}> .`).join("\n");

/** @param {string} curie e.g. ":LAB" or "owl:Class" */
export const iri = (curie) => {
  const [prefix, local] = curie.split(":");
  if (!PREFIXES.has(prefix)) throw new Error(`unknown prefix in ${curie}`);
  return N3.DataFactory.namedNode(PREFIXES.get(prefix) + local);
};

/** Writes a term the way the Turtle file does, e.g. `:LAB`, `owl:Class`, `"LAB"@en`. */
export function short(term) {
  if (term.termType === "Literal") return term.language ? `"${term.value}"@${term.language}` : `"${term.value}"`;
  if (term.termType === "BlankNode") return "[]";
  for (const [prefix, ns] of PREFIXES) {
    if (term.value.startsWith(ns)) return `${prefix}:${term.value.slice(ns.length)}`;
  }
  return `<${term.value}>`;
}

const showQuad = (q) => `${short(q.subject)} ${short(q.predicate)} ${short(q.object)}`;
const showTerms = (terms) => (terms.length ? terms.map(short).join(", ") : "nothing");
/** A file path relative to the repo root when it is inside it, else absolute. */
export const showFile = (file) => (file.startsWith(`${ROOT}${path.sep}`) ? path.relative(ROOT, file) : file);

/** Parses one Turtle term written with the PREFIXES, e.g. `:LAB`, `3` or `"1"^^xsd:nonNegativeInteger`. */
export function term(text) {
  return new N3.Parser().parse(`${TURTLE_PREFIXES}\n<urn:s> <urn:p> ${text} .`)[0].object;
}

/** Lists the triples of a Turtle snippet (written with the PREFIXES) that the store lacks. */
export function missingTriples(store, turtle) {
  const expected = new N3.Parser().parse(`${TURTLE_PREFIXES}\n${turtle}`);
  return expected.filter((q) => !store.has(q)).map((q) => `missing ${showQuad(q)}`);
}

/** Checks that `s p` has exactly the objects `expected` (Turtle terms), nothing more or less. */
export function exactObjects(store, s, p, expected) {
  const actual = store.getObjects(iri(s), iri(p), null);
  const want = new Set(expected.map((t) => term(t).id));
  const same = actual.length === want.size && actual.every((o) => want.has(o.id));
  return same ? [] : [`${s} ${p} is ${showTerms(actual)} (expected exactly ${expected.join(", ")})`];
}

/** Whether `list` is an RDF list whose items are exactly the set `curies`. */
export function listIsExactly(store, list, curies) {
  const items = readList(store, list) ?? [];
  const want = new Set(curies.map((c) => iri(c).id));
  return items.length === want.size && items.every((t) => want.has(t.id));
}

/** Every named subject of a baseline file (a JSON array of IRIs) is still a subject of `store`. */
export function baselineSubjectsKept(store, baselineFile, what) {
  let subjects;
  try {
    subjects = JSON.parse(fs.readFileSync(baselineFile, "utf8"));
  } catch (err) {
    return [`${showFile(baselineFile)}: cannot read (${err.code ?? err.message})`];
  }
  return subjects
    .filter((s) => store.countQuads(N3.DataFactory.namedNode(s), null, null, null) === 0)
    .map((s) => `subject of ${what} is gone: ${short(N3.DataFactory.namedNode(s))}`);
}

/**
 * A restriction a check expects: the class it is attached to (`cls`), how (`via`, default `rdfs:subClassOf`),
 * the property (`on`), its other triples as Turtle terms (`has`), and optionally its `level` and `status`.
 * @typedef {{ cls: string, on: string, has: string[][], via?: string, level?: number, status?: string }} Restriction
 */

/** Describes a restriction the way the Turtle file writes it. */
export const showRestriction = (r) =>
  `${r.cls} ${r.via ?? "rdfs:subClassOf"} [ owl:onProperty ${r.on} ; ${r.has.map(([p, o]) => `${p} ${o}`).join(" ; ")} ]`;

/** The blank nodes attached to `r.cls` (through `r.via`) that match the restriction `r`. */
export function findRestrictions(store, r) {
  const triples = [["rdf:type", "owl:Restriction"], ["owl:onProperty", r.on], ...r.has];
  return store
    .getObjects(iri(r.cls), iri(r.via ?? "rdfs:subClassOf"), null)
    .filter((node) => node.termType === "BlankNode")
    .filter((node) => triples.every(([p, o]) => store.has(N3.DataFactory.quad(node, iri(p), term(o)))));
}

/** Lists the restrictions of `list` that are missing from the store. */
export function missingRestrictions(store, list) {
  return list.filter((r) => findRestrictions(store, r).length === 0).map((r) => `missing ${showRestriction(r)}`);
}

/** Whether every node has the triple `p o`. */
const allHave = (store, nodes, p, o) => nodes.every((n) => store.has(N3.DataFactory.quad(n, iri(p), term(o))));

/** Checks that each present restriction of `list` has its `:level` (and its `:status`, when given). */
export function restrictionLevelFailures(store, list) {
  return list.flatMap((r) => {
    const nodes = findRestrictions(store, r);
    if (nodes.length === 0) return [];
    const failures = [];
    if (r.level !== undefined && !allHave(store, nodes, ":level", String(r.level))) failures.push(`${showRestriction(r)} does not have :level ${r.level}`);
    if (r.status !== undefined && !allHave(store, nodes, ":status", r.status)) failures.push(`${showRestriction(r)} does not have :status ${r.status}`);
    return failures;
  });
}

/** Checks that one owl:AllDisjointClasses has exactly the `members`. */
export function disjointGroup(store, members) {
  const groups = store.getSubjects(iri("rdf:type"), iri("owl:AllDisjointClasses"), null);
  const found = groups.some((g) => store.getObjects(g, iri("owl:members"), null).some((l) => listIsExactly(store, l, members)));
  return found ? [] : [`no owl:AllDisjointClasses with exactly the members ( ${members.join(" ")} )`];
}

/** Checks that `cls` has a super-class whose owl:unionOf is exactly `members`. */
export function unionSuperClass(store, cls, members) {
  const supers = store.getObjects(iri(cls), iri("rdfs:subClassOf"), null).filter((s) => s.termType === "BlankNode");
  const found = supers.some((s) => store.getObjects(s, iri("owl:unionOf"), null).some((l) => listIsExactly(store, l, members)));
  return found ? [] : [`${cls} is not a sub-class of an owl:unionOf ( ${members.join(" ")} )`];
}

/** `s` has exactly one `p`. */
export function exactlyOne(store, s, p) {
  const n = store.countQuads(iri(s), iri(p), null, null);
  return n === 1 ? [] : [`${s} has ${n} ${p} (expected exactly 1)`];
}

const UPPER_BOUNDS = ["owl:cardinality", "owl:maxCardinality", "owl:qualifiedCardinality", "owl:maxQualifiedCardinality"];

/** No restriction on `prop` has an upper cardinality bound. */
export function noUpperBound(store, prop) {
  const nodes = store.getSubjects(iri("owl:onProperty"), iri(prop), null);
  const bounded = nodes.filter((n) => UPPER_BOUNDS.some((p) => store.countQuads(n, iri(p), null, null) > 0));
  return bounded.length ? [`a restriction on ${prop} has an upper cardinality bound`] : [];
}

/** `prop` is neither functional nor inverse functional. */
export function notFunctional(store, prop) {
  return ["owl:FunctionalProperty", "owl:InverseFunctionalProperty"]
    .filter((t) => store.has(N3.DataFactory.quad(iri(prop), iri("rdf:type"), iri(t))))
    .map((t) => `${prop} is ${t}`);
}

/** Parses `--ontology <file>` (or its alias `--v3 <file>`); throws a usage message on anything else. */
function parseOntologyArgs(argv) {
  const options = { ontology: { type: "string" }, v3: { type: "string" } };
  const { values } = parseCliArgs({ args: argv, options, strict: true, allowPositionals: false });
  if (values.ontology !== undefined && values.v3 !== undefined) throw new Error("give --ontology or --v3, not both");
  return { v3: path.resolve(values.ontology ?? values.v3 ?? ONTOLOGY_DEFAULT) };
}

/** Loads the ontology (called v3 in the checks' context) into the context the checks share; a load error is reported by the check that does not need v3. */
function loadContext(file) {
  try {
    return { v3File: file, v3: loadTurtle(file), loadErrors: [] };
  } catch (err) {
    return { v3File: file, v3: null, loadErrors: [err.message] };
  }
}

/** Runs one check; a check that needs v3 fails without running when it did not load. */
function runCheck(ctx, check) {
  if (check.needsV3 && !ctx.v3) return [`not run: ${showFile(ctx.v3File)} did not load`];
  return check.run(ctx);
}

/**
 * The command line of an ACME check: parses `[--ontology <file>]` (alias `--v3`), loads it, runs every check, prints one
 * PASS/FAIL line per check (or failure) and a summary, and returns the exit code (0 pass, 1 fail, 2 usage).
 * @param {{ name: string, checks: { id: string, title: string, run: Function, needsV3: boolean }[], argv: string[] }} options
 */
export function runChecks({ name, checks, argv }) {
  let files;
  try {
    files = parseOntologyArgs(argv);
  } catch (err) {
    console.error(`${err.message}\nusage: ${name} [--ontology <file>]   (--v3 <file> is an alias)`);
    return 2;
  }
  const ctx = loadContext(files.v3);
  let failed = 0;
  for (const check of checks) {
    const failures = runCheck(ctx, check);
    if (failures.length === 0) console.log(`PASS ${check.id}  ${check.title}`);
    for (const f of failures) console.log(`FAIL ${check.id}  ${f}`);
    if (failures.length) failed++;
  }
  console.log(`${checks.length - failed} of ${checks.length} checks pass (ontology: ${showFile(files.v3)})`);
  return failed ? 1 : 0;
}
