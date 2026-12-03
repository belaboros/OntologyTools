#!/usr/bin/env node
// Checks acme-analytical-platform-v3.owl.ttl against spec 0010 (docs/specs/0010-departments-and-lab-budget),
// one function per acceptance criterion AC-1 … AC-9 (ADR-0020). It checks structure, IRIs, the two synonyms
// and that the scope notes exist, never the wording of labels, definitions or scope notes (FR-10).
// Usage: node tools/ontology/check-departments.mjs [--v3 <file>]
// Exit codes: 0 all checks pass, 1 a check failed, 2 usage error.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs as parseCliArgs } from "node:util";
import N3 from "n3";
import { loadTurtle, readList } from "./turtle.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DATA = "data/ontology-acme-analytical-platform";
/** The named subjects of v3 at commit 689b1f0, before spec 0010 (plan 0010, AC-1). */
const BASELINE = path.join(ROOT, "tools/ontology/fixtures/acme-v3-subjects-689b1f0.json");

const PREFIXES = new Map([
  ["", "http://analytical.platform.acme.org#"],
  ["owl", "http://www.w3.org/2002/07/owl#"],
  ["rdf", "http://www.w3.org/1999/02/22-rdf-syntax-ns#"],
  ["rdfs", "http://www.w3.org/2000/01/rdf-schema#"],
  ["skos", "http://www.w3.org/2004/02/skos/core#"],
  ["xsd", "http://www.w3.org/2001/XMLSchema#"],
]);
const TURTLE_PREFIXES = [...PREFIXES].map(([p, ns]) => `@prefix ${p}: <${ns}> .`).join("\n");

/** @param {string} curie e.g. ":LAB" or "owl:Class" */
const iri = (curie) => {
  const [prefix, local] = curie.split(":");
  if (!PREFIXES.has(prefix)) throw new Error(`unknown prefix in ${curie}`);
  return N3.DataFactory.namedNode(PREFIXES.get(prefix) + local);
};

/** Writes a term the way the Turtle file does, e.g. `:LAB`, `owl:Class`, `"LAB"@en`. */
function short(term) {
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
const showFile = (file) => (file.startsWith(`${ROOT}${path.sep}`) ? path.relative(ROOT, file) : file);

/** Parses one Turtle term written with the PREFIXES, e.g. `:LAB`, `3` or `"1"^^xsd:nonNegativeInteger`. */
function term(text) {
  return new N3.Parser().parse(`${TURTLE_PREFIXES}\n<urn:s> <urn:p> ${text} .`)[0].object;
}

/** Lists the triples of a Turtle snippet (written with the PREFIXES) that the store lacks. */
function missingTriples(store, turtle) {
  const expected = new N3.Parser().parse(`${TURTLE_PREFIXES}\n${turtle}`);
  return expected.filter((q) => !store.has(q)).map((q) => `missing ${showQuad(q)}`);
}

/** Checks that `s p` has exactly the objects `expected` (Turtle terms), nothing more or less. */
function exactObjects(store, s, p, expected) {
  const actual = store.getObjects(iri(s), iri(p), null);
  const want = new Set(expected.map((t) => term(t).id));
  const same = actual.length === want.size && actual.every((o) => want.has(o.id));
  return same ? [] : [`${s} ${p} is ${showTerms(actual)} (expected exactly ${expected.join(", ")})`];
}

/** Whether `list` is an RDF list whose items are exactly the set `curies`. */
function listIsExactly(store, list, curies) {
  const items = readList(store, list) ?? [];
  const want = new Set(curies.map((c) => iri(c).id));
  return items.length === want.size && items.every((t) => want.has(t.id));
}

/** Checks that one owl:AllDisjointClasses has exactly the `members`. */
function disjointGroup(store, members) {
  const groups = store.getSubjects(iri("rdf:type"), iri("owl:AllDisjointClasses"), null);
  const found = groups.some((g) => store.getObjects(g, iri("owl:members"), null).some((l) => listIsExactly(store, l, members)));
  return found ? [] : [`no owl:AllDisjointClasses with exactly the members ( ${members.join(" ")} )`];
}

/**
 * The restrictions of spec 0010: the class they restrict, the property, the other triples of the
 * restriction (Turtle terms) and the `:level` FR-9 gives them.
 */
const RESTRICTIONS = [
  { ac: "AC-5", cls: ":ProductTeam", on: ":belongsToDepartment", has: [["owl:qualifiedCardinality", '"1"^^xsd:nonNegativeInteger'], ["owl:onClass", ":ProductDepartment"]], level: 3 },
  { ac: "AC-5", cls: ":ProductTeam", on: ":belongsToDepartment", has: [["owl:allValuesFrom", ":ProductDepartment"]], level: 3 },
  { ac: "AC-5", cls: ":PlatformTeam", on: ":belongsToDepartment", has: [["owl:hasValue", ":AnalyticalDepartment"]], level: 4 },
  { ac: "AC-7", cls: ":CollectiveLabBudget", on: ":budgetOf", has: [["owl:qualifiedCardinality", '"1"^^xsd:nonNegativeInteger'], ["owl:onClass", ":ProductDepartment"]], level: 3 },
  { ac: "AC-7", cls: ":CollectiveLabBudget", on: ":budgetOf", has: [["owl:allValuesFrom", ":ProductDepartment"]], level: 3 },
  { ac: "AC-7", cls: ":CollectiveLabBudget", on: ":paysForEnvironment", has: [["owl:hasValue", ":LAB"]], level: 3 },
];

/** Describes a restriction the way the Turtle file writes it. */
const showRestriction = (r) => `${r.cls} rdfs:subClassOf [ owl:onProperty ${r.on} ; ${r.has.map(([p, o]) => `${p} ${o}`).join(" ; ")} ]`;

/** The blank nodes that are super-classes of `r.cls` and match the restriction `r`. */
function findRestrictions(store, r) {
  const triples = [["rdf:type", "owl:Restriction"], ["owl:onProperty", r.on], ...r.has];
  return store
    .getObjects(iri(r.cls), iri("rdfs:subClassOf"), null)
    .filter((node) => node.termType === "BlankNode")
    .filter((node) => triples.every(([p, o]) => store.has(N3.DataFactory.quad(node, iri(p), term(o)))));
}

/** Checks that each restriction of the AC is present. */
function restrictionsOf(store, ac) {
  return RESTRICTIONS.filter((r) => r.ac === ac)
    .filter((r) => findRestrictions(store, r).length === 0)
    .map((r) => `missing ${showRestriction(r)}`);
}

/** The placeholder definitions of the four environments before the user's edit (spec FR-1). */
const ENVIRONMENTS = [":LAB", ":DEV", ":ACC", ":PRD"];
const placeholder = (env) => `The ${env.slice(1)} environment of the AcmeAnalyticalPlatform.`;

/** The user's definitions of LAB, DEV, ACC and PRD are kept: each has one, and none is the old placeholder. */
function userDefinitionsKept(store) {
  return ENVIRONMENTS.flatMap((env) => {
    const defs = store.getObjects(iri(env), iri("skos:definition"), null);
    if (defs.length === 0) return [`${env} has no skos:definition`];
    return defs.some((d) => d.value === placeholder(env)) ? [`${env} has the old placeholder definition again`] : [];
  });
}

/** Every named subject of the 689b1f0 baseline is still a subject. */
function baselineSubjectsKept(store) {
  let subjects;
  try {
    subjects = JSON.parse(fs.readFileSync(BASELINE, "utf8"));
  } catch (err) {
    return [`${showFile(BASELINE)}: cannot read (${err.code ?? err.message})`];
  }
  return subjects
    .filter((s) => store.countQuads(N3.DataFactory.namedNode(s), null, null, null) === 0)
    .map((s) => `subject of the first version is gone: ${short(N3.DataFactory.namedNode(s))}`);
}

/** AC-1 (FR-1): v3 parses, every earlier subject is kept, and so are the user's environment definitions. */
function checkKeptAc1(ctx) {
  if (!ctx.v3) return ctx.loadErrors;
  return [...baselineSubjectsKept(ctx.v3), ...userDefinitionsKept(ctx.v3)];
}

/** Checks that `cls` has a super-class whose owl:unionOf is exactly `members`. */
function unionSuperClass(store, cls, members) {
  const supers = store.getObjects(iri(cls), iri("rdfs:subClassOf"), null).filter((s) => s.termType === "BlankNode");
  const found = supers.some((s) => store.getObjects(s, iri("owl:unionOf"), null).some((l) => listIsExactly(store, l, members)));
  return found ? [] : [`${cls} is not a sub-class of an owl:unionOf ( ${members.join(" ")} )`];
}

/** AC-2 (FR-2): Team, its two disjoint kinds, and the covering axiom. */
function checkTeamsAc2({ v3 }) {
  return [
    ...missingTriples(v3, ":Team a owl:Class . :ProductTeam rdfs:subClassOf :Team . :PlatformTeam rdfs:subClassOf :Team ."),
    ...unionSuperClass(v3, ":Team", [":ProductTeam", ":PlatformTeam"]),
    ...disjointGroup(v3, [":ProductTeam", ":PlatformTeam"]),
  ];
}

/** Nothing closes the set of PlatformDepartments: no owl:oneOf on it, directly or through owl:equivalentClass. */
function platformDepartmentsOpen(store) {
  const cls = iri(":PlatformDepartment");
  const nodes = [cls, ...store.getObjects(cls, iri("owl:equivalentClass"), null)];
  return nodes.some((n) => store.countQuads(n, iri("owl:oneOf"), null, null) > 0) ? [":PlatformDepartment is closed with owl:oneOf"] : [];
}

/** AC-3 (FR-3): the Department classes, the AnalyticalDepartment, and an open set of PlatformDepartments. */
function checkDepartmentsAc3({ v3 }) {
  return [
    ...missingTriples(
      v3,
      `:Department a owl:Class . :PlatformDepartment a owl:Class ; rdfs:subClassOf :Department .
       :ProductDepartment a owl:Class ; rdfs:subClassOf :Department ; skos:altLabel "non-platform department"@en .
       :AnalyticalDepartment a owl:NamedIndividual , :PlatformDepartment .`,
    ),
    ...disjointGroup(v3, [":PlatformDepartment", ":ProductDepartment"]),
    ...platformDepartmentsOpen(v3),
  ];
}

/** No owl:inverseOf links :hasProductTeam and :belongsToDepartment, in either direction. */
function noProductTeamInverse(store) {
  const a = iri(":hasProductTeam");
  const b = iri(":belongsToDepartment");
  const linked = store.countQuads(a, iri("owl:inverseOf"), b, null) + store.countQuads(b, iri("owl:inverseOf"), a, null);
  return linked ? [":hasProductTeam and :belongsToDepartment are linked by owl:inverseOf"] : [];
}

/** AC-4 (FR-4): the membership properties; only the typed sub-properties name :ProductTeam. */
function checkMembershipAc4({ v3 }) {
  return [
    ...missingTriples(
      v3,
      `:belongsToDepartment a owl:ObjectProperty , owl:FunctionalProperty ; owl:inverseOf :hasTeam .
       :hasProductTeam rdfs:subPropertyOf :hasTeam ; rdfs:domain :ProductDepartment ; rdfs:range :ProductTeam .
       :hasPlatformTeam rdfs:subPropertyOf :hasTeam ; rdfs:domain :PlatformDepartment ; rdfs:range :PlatformTeam .`,
    ),
    ...exactObjects(v3, ":belongsToDepartment", "rdfs:domain", [":Team"]),
    ...exactObjects(v3, ":belongsToDepartment", "rdfs:range", [":Department"]),
    ...exactObjects(v3, ":hasTeam", "rdfs:domain", []),
    ...exactObjects(v3, ":hasTeam", "rdfs:range", []),
    ...noProductTeamInverse(v3),
  ];
}

/** AC-5 (FR-5): the two ProductTeam restrictions and the PlatformTeam restriction. */
function checkMembershipRulesAc5({ v3 }) {
  return restrictionsOf(v3, "AC-5");
}

/** AC-6 (FR-6): Budget, hasBudget with its inverse, and paysForEnvironment. */
function checkBudgetsAc6({ v3 }) {
  return [
    ...missingTriples(
      v3,
      `:Budget a owl:Class .
       :hasBudget a owl:ObjectProperty ; rdfs:domain :Department ; rdfs:range :Budget ; owl:inverseOf :budgetOf .
       :paysForEnvironment a owl:ObjectProperty ; rdfs:domain :Budget ; rdfs:range :Environment .`,
    ),
    ...exactObjects(v3, ":hasBudget", "rdfs:domain", [":Department"]),
  ];
}

/** No individual of :CollectiveLabBudget, and no property on it besides validFrom and validTo (no amount). */
function noBudgetData(store) {
  const typed = store.getSubjects(iri("rdf:type"), iri(":CollectiveLabBudget"), null);
  const failures = typed.map((s) => `${short(s)} is typed :CollectiveLabBudget (no budget instances, FR-7)`);
  return failures.concat(exactObjects(store, ":validFrom", "rdfs:domain", [":CollectiveLabBudget"]), propertiesOn(store));
}

/** No amount, balance or currency: the properties on :Budget and :CollectiveLabBudget are exactly FR-6's and FR-7's. */
function propertiesOn(store) {
  const expected = { ":Budget": [":paysForEnvironment"], ":CollectiveLabBudget": [":validFrom", ":validTo"] };
  return Object.entries(expected).flatMap(([cls, want]) => {
    const props = store.getSubjects(iri("rdfs:domain"), iri(cls), null).map(short).sort();
    return props.join(" ") === want.join(" ") ? [] : [`properties with domain ${cls} are ${props.join(", ") || "none"} (expected ${want.join(", ")})`];
  });
}

/** AC-7 (FR-7): the CollectiveLabBudget, its restrictions, validFrom and validTo, and no instances. */
function checkLabBudgetAc7({ v3 }) {
  return [
    ...missingTriples(
      v3,
      `:CollectiveLabBudget a owl:Class ; rdfs:subClassOf :Budget .
       :validFrom a owl:DatatypeProperty , owl:FunctionalProperty ; rdfs:domain :CollectiveLabBudget ; rdfs:range xsd:date .
       :validTo a owl:DatatypeProperty , owl:FunctionalProperty ; rdfs:domain :CollectiveLabBudget ; rdfs:range xsd:date .`,
    ),
    ...restrictionsOf(v3, "AC-7"),
    ...noBudgetData(v3),
  ];
}

/** AC-8 (FR-8): the scope notes exist (their wording is the UAT's concern) and LAB's synonym. */
function checkRulesAsTextAc8({ v3 }) {
  const failures = [":CollectiveLabBudget", ":LAB"]
    .filter((s) => v3.countQuads(iri(s), iri("skos:scopeNote"), null, null) === 0)
    .map((s) => `${s} has no skos:scopeNote`);
  return failures.concat(missingTriples(v3, ':LAB skos:altLabel "experimentation"@en .'));
}

/** The level of each IRI that spec 0010 adds (FR-9); ProductTeam, PlatformTeam and LAB keep level 1. */
const LEVELS = {
  ":AnalyticalDepartment": 4,
  ...Object.fromEntries(
    [
      ":Team", ":Department", ":PlatformDepartment", ":ProductDepartment", ":belongsToDepartment", ":hasTeam",
      ":hasProductTeam", ":hasPlatformTeam", ":Budget", ":hasBudget", ":budgetOf", ":paysForEnvironment",
      ":CollectiveLabBudget", ":validFrom", ":validTo",
    ].map((s) => [s, 3]),
  ),
};
const UNCHANGED_LEVELS = { ":ProductTeam": 1, ":PlatformTeam": 1, ":LAB": 1 };

/** Checks the levels of the named IRIs and the status of the new ones. */
function iriLevels(store) {
  const levels = Object.entries({ ...LEVELS, ...UNCHANGED_LEVELS }).flatMap(([s, n]) => exactObjects(store, s, ":level", [String(n)]));
  const status = Object.keys(LEVELS).flatMap((s) => exactObjects(store, s, ":status", [":CONFIRMED"]));
  return levels.concat(status);
}

/** Checks that every restriction of spec 0010 has its level. */
function restrictionLevels(store) {
  return RESTRICTIONS.filter((r) => {
    const nodes = findRestrictions(store, r);
    return nodes.length > 0 && !nodes.every((n) => store.has(N3.DataFactory.quad(n, iri(":level"), term(String(r.level)))));
  }).map((r) => `${showRestriction(r)} does not have :level ${r.level}`);
}

/** AC-9 (FR-9): levels and status of every new element and restriction. */
function checkLevelsAc9({ v3 }) {
  return [...iriLevels(v3), ...restrictionLevels(v3)];
}

const CHECKS = [
  { id: "AC-1", title: "v3 parses; earlier subjects and the user's environment definitions are kept", run: checkKeptAc1, needsV3: false },
  { id: "AC-2", title: ":Team, its two disjoint kinds and the covering axiom", run: checkTeamsAc2, needsV3: true },
  { id: "AC-3", title: "the Department classes and :AnalyticalDepartment", run: checkDepartmentsAc3, needsV3: true },
  { id: "AC-4", title: ":belongsToDepartment, :hasTeam and the typed sub-properties", run: checkMembershipAc4, needsV3: true },
  { id: "AC-5", title: "the ProductTeam and PlatformTeam restrictions", run: checkMembershipRulesAc5, needsV3: true },
  { id: "AC-6", title: ":Budget, :hasBudget and :paysForEnvironment", run: checkBudgetsAc6, needsV3: true },
  { id: "AC-7", title: ":CollectiveLabBudget, its restrictions, :validFrom and :validTo", run: checkLabBudgetAc7, needsV3: true },
  { id: "AC-8", title: "the scope notes and the synonym \"experimentation\"", run: checkRulesAsTextAc8, needsV3: true },
  { id: "AC-9", title: "levels and status", run: checkLevelsAc9, needsV3: true },
];

/** Parses `--v3 <file>`; throws a usage message on anything else. */
export function parseArgs(argv) {
  const { values } = parseCliArgs({ args: argv, options: { v3: { type: "string" } }, strict: true, allowPositionals: false });
  return { v3: path.resolve(values.v3 ?? path.join(ROOT, DATA, "acme-analytical-platform-v3.owl.ttl")) };
}

/** Loads v3 into the context the checks share; a load error is reported by AC-1. */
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

/** Runs every check, prints PASS/FAIL lines and a summary, and returns the exit code. */
export function main(argv) {
  let files;
  try {
    files = parseArgs(argv);
  } catch (err) {
    console.error(`${err.message}\nusage: check-departments.mjs [--v3 <file>]`);
    return 2;
  }
  const ctx = loadContext(files.v3);
  let failed = 0;
  for (const check of CHECKS) {
    const failures = runCheck(ctx, check);
    if (failures.length === 0) console.log(`PASS ${check.id}  ${check.title}`);
    for (const f of failures) console.log(`FAIL ${check.id}  ${f}`);
    if (failures.length) failed++;
  }
  console.log(`${CHECKS.length - failed} of ${CHECKS.length} checks pass (v3: ${showFile(files.v3)})`);
  return failed ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
