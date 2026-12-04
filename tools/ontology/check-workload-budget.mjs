#!/usr/bin/env node
// Checks acme-analytical-platform-v3.owl.ttl against spec 0011 (docs/specs/0011-workload-budget),
// one function per acceptance criterion AC-1 … AC-8 (ADR-0020). It checks structure, IRIs, levels, status
// and that the scope notes exist, never the wording of labels, definitions or scope notes (FR-10).
// Usage: node tools/ontology/check-workload-budget.mjs [--v3 <file>]
// Exit codes: 0 all checks pass, 1 a check failed, 2 usage error.
import path from "node:path";
import { fileURLToPath } from "node:url";
import N3 from "n3";
import {
  ROOT, baselineSubjectsKept, exactObjects, iri, missingRestrictions, missingTriples, restrictionLevelFailures,
  runChecks, short,
} from "./acme-check.mjs";

/** The named subjects of v3 at commit 5ac9568, before spec 0011 (plan 0011, AC-1). */
const BASELINE = path.join(ROOT, "tools/ontology/fixtures/acme-v3-subjects-5ac9568.json");

/** The definitions at commit 5ac9568 that the user has since replaced (AC-1, idea Q23). */
const PLACEHOLDERS = {
  ":Approval1": "The review and approval a PlatformResource needs before it moves from LAB to DEV.",
  ":Approval2": "The review and approval a PlatformResource needs before it moves from DEV to ACC.",
  ":Approval3": "The review and approval a PlatformResource needs before it moves from ACC to PRD.",
  ...Object.fromEntries(["LAB", "DEV", "ACC", "PRD"].map((env) => [`:${env}`, `The ${env} environment of the AcmeAnalyticalPlatform.`])),
};

const LEVEL = { level: 3, status: ":CONFIRMED" };
const STEPS = [":LAB_to_DEV", ":DEV_to_ACC", ":ACC_to_PRD"];

/** The restrictions of spec 0011, by AC (FR-2, FR-5, FR-6); FR-9 gives each level 3 and status CONFIRMED. */
const RESTRICTIONS = [
  { ac: "AC-2", cls: ":WorkloadBudget", on: ":budgetOf", has: [["owl:qualifiedCardinality", '"1"^^xsd:nonNegativeInteger'], ["owl:onClass", ":ProductDepartment"]], ...LEVEL },
  { ac: "AC-2", cls: ":WorkloadBudget", on: ":budgetOf", has: [["owl:allValuesFrom", ":ProductDepartment"]], ...LEVEL },
  { ac: "AC-2", cls: ":WorkloadBudget", on: ":paysForResource", has: [["owl:someValuesFrom", ":PlatformResource"]], ...LEVEL },
  ...["LAB", "DEV", "ACC", "PRD"].map((env) => ({ ac: "AC-2", cls: ":WorkloadBudget", on: ":paysForEnvironment", has: [["owl:hasValue", `:${env}`]], ...LEVEL })),
  { ac: "AC-5", cls: ":FundedPlatformResource", via: "owl:equivalentClass", on: ":hasWorkloadBudget", has: [["owl:someValuesFrom", ":WorkloadBudget"]], ...LEVEL },
  ...STEPS.map((cls) => ({ ac: "AC-5", cls, on: ":promotes", has: [["owl:allValuesFrom", ":FundedPlatformResource"]], ...LEVEL })),
  { ac: "AC-6", cls: ":Approval1", on: ":approvesWorkloadBudget", has: [["owl:someValuesFrom", ":WorkloadBudget"]], ...LEVEL },
];

const restrictionsOf = (store, ac) => missingRestrictions(store, RESTRICTIONS.filter((r) => r.ac === ac));

/** `s` has exactly one `p`. */
function exactlyOne(store, s, p) {
  const n = store.countQuads(iri(s), iri(p), null, null);
  return n === 1 ? [] : [`${s} has ${n} ${p} (expected exactly 1)`];
}

/** Each of the seven IRIs has one label and one definition, and the definition is not its old placeholder. */
function userEditsKept(store) {
  return Object.entries(PLACEHOLDERS).flatMap(([s, old]) => {
    const failures = [...exactlyOne(store, s, "rdfs:label"), ...exactlyOne(store, s, "skos:definition")];
    const defs = store.getObjects(iri(s), iri("skos:definition"), null);
    return defs.some((d) => d.value === old) ? failures.concat(`${s} has the old placeholder definition again`) : failures;
  });
}

/** AC-1 (FR-1): v3 parses, every subject of 5ac9568 is kept, and so are the user's labels and definitions. */
function checkKeptAc1(ctx) {
  if (!ctx.v3) return ctx.loadErrors;
  return [...baselineSubjectsKept(ctx.v3, BASELINE, "commit 5ac9568"), ...userEditsKept(ctx.v3)];
}

/** No amount, balance or currency: the properties on the budget classes are exactly the four of FR-2 … FR-4. */
function budgetProperties(store) {
  const want = [":paysForEnvironment", ":paysForResource", ":validFrom", ":validTo"];
  const props = [":Budget", ":CollectiveLabBudget", ":WorkloadBudget"].flatMap((cls) => store.getSubjects(iri("rdfs:domain"), iri(cls), null));
  const found = [...new Set(props.map(short))].sort();
  return found.join(" ") === want.join(" ") ? [] : [`properties with a budget domain are ${found.join(", ") || "none"} (expected ${want.join(", ")})`];
}

/** AC-2 (FR-2): WorkloadBudget, its seven super-classes, no instances, and no amount property. */
function checkWorkloadBudgetAc2({ v3 }) {
  const typed = v3.getSubjects(iri("rdf:type"), iri(":WorkloadBudget"), null).map((s) => `${short(s)} is typed :WorkloadBudget (no budget instances, FR-2)`);
  return [
    ...missingTriples(v3, ":WorkloadBudget a owl:Class ; rdfs:subClassOf :Budget ."),
    ...restrictionsOf(v3, "AC-2"),
    ...typed,
    ...budgetProperties(v3),
  ];
}

const UPPER_BOUNDS = ["owl:cardinality", "owl:maxCardinality", "owl:qualifiedCardinality", "owl:maxQualifiedCardinality"];

/** No restriction on `prop` has an upper cardinality bound. */
function noUpperBound(store, prop) {
  const nodes = store.getSubjects(iri("owl:onProperty"), iri(prop), null);
  const bounded = nodes.filter((n) => UPPER_BOUNDS.some((p) => store.countQuads(n, iri(p), null, null) > 0));
  return bounded.length ? [`a restriction on ${prop} has an upper cardinality bound`] : [];
}

/** `prop` is neither functional nor inverse functional. */
function notFunctional(store, prop) {
  return ["owl:FunctionalProperty", "owl:InverseFunctionalProperty"]
    .filter((t) => store.has(N3.DataFactory.quad(iri(prop), iri("rdf:type"), iri(t))))
    .map((t) => `${prop} is ${t}`);
}

/** AC-3 (FR-3): paysForResource with its inverse hasWorkloadBudget, neither functional nor bounded. */
function checkPaysForResourceAc3({ v3 }) {
  return [
    ...missingTriples(v3, ":paysForResource a owl:ObjectProperty ; owl:inverseOf :hasWorkloadBudget ."),
    ...exactObjects(v3, ":paysForResource", "rdfs:domain", [":WorkloadBudget"]),
    ...exactObjects(v3, ":paysForResource", "rdfs:range", [":PlatformResource"]),
    ...[":paysForResource", ":hasWorkloadBudget"].flatMap((p) => [...notFunctional(v3, p), ...noUpperBound(v3, p)]),
  ];
}

/** AC-4 (FR-4): validFrom and validTo, functional dates on any Budget. */
function checkValidityAc4({ v3 }) {
  return [":validFrom", ":validTo"].flatMap((p) => [
    ...missingTriples(v3, `${p} a owl:DatatypeProperty , owl:FunctionalProperty ; rdfs:range xsd:date .`),
    ...exactObjects(v3, p, "rdfs:domain", [":Budget"]),
  ]);
}

/** AC-5 (FR-5): FundedPlatformResource, its one equivalent class, and the restriction on each promotion step. */
function checkFundedAc5({ v3 }) {
  return [
    ...missingTriples(v3, ":FundedPlatformResource a owl:Class ; rdfs:subClassOf :PlatformResource ."),
    ...exactlyOne(v3, ":FundedPlatformResource", "owl:equivalentClass"),
    ...restrictionsOf(v3, "AC-5"),
  ];
}

/** `cls` has no restriction on `prop` among its super-classes. */
function noRestrictionOn(store, cls, prop) {
  const supers = store.getObjects(iri(cls), iri("rdfs:subClassOf"), null);
  const found = supers.some((n) => store.has(N3.DataFactory.quad(n, iri("owl:onProperty"), iri(prop))));
  return found ? [`${cls} has a restriction on ${prop} (only :Approval1 may)`] : [];
}

/** AC-6 (FR-6): approvesWorkloadBudget, and only Approval1 is restricted on it. */
function checkApprovalAc6({ v3 }) {
  return [
    ...missingTriples(v3, ":approvesWorkloadBudget a owl:ObjectProperty ."),
    ...exactObjects(v3, ":approvesWorkloadBudget", "rdfs:domain", [":ReviewAndApproval"]),
    ...exactObjects(v3, ":approvesWorkloadBudget", "rdfs:range", [":WorkloadBudget"]),
    ...restrictionsOf(v3, "AC-6"),
    ...[":Approval2", ":Approval3"].flatMap((a) => noRestrictionOn(v3, a, ":approvesWorkloadBudget")),
  ];
}

/** AC-7 (FR-7, FR-8): the scope notes exist (their wording is the UAT's concern), and Budget names both kinds. */
function checkRulesAsTextAc7({ v3 }) {
  const notes = [":WorkloadBudget", ":LAB", ":CollectiveLabBudget"]
    .filter((s) => v3.countQuads(iri(s), iri("skos:scopeNote"), null, null) === 0)
    .map((s) => `${s} has no skos:scopeNote`);
  const defs = v3.getObjects(iri(":Budget"), iri("skos:definition"), null).map((d) => d.value).join(" ");
  const kinds = ["CollectiveLabBudget", "WorkloadBudget"].filter((k) => !defs.includes(k)).map((k) => `the skos:definition of :Budget does not mention ${k}`);
  return notes.concat(kinds);
}

const NEW_IRIS = [":WorkloadBudget", ":paysForResource", ":hasWorkloadBudget", ":FundedPlatformResource", ":approvesWorkloadBudget"];
/** The levels that spec 0011 leaves unchanged (FR-9). */
const UNCHANGED_LEVELS = {
  ":Budget": 3, ":validFrom": 3, ":validTo": 3, ":PlatformResource": 1, ":LAB": 1,
  ...Object.fromEntries([...STEPS, ":Approval1", ":Approval2", ":Approval3"].map((s) => [s, 2])),
};

/** AC-8 (FR-9): level 3 and CONFIRMED on every new IRI and restriction; the other levels unchanged. */
function checkLevelsAc8({ v3 }) {
  const iris = NEW_IRIS.flatMap((s) => [...exactObjects(v3, s, ":level", ["3"]), ...exactObjects(v3, s, ":status", [":CONFIRMED"])]);
  const unchanged = Object.entries(UNCHANGED_LEVELS).flatMap(([s, n]) => exactObjects(v3, s, ":level", [String(n)]));
  return [...iris, ...unchanged, ...restrictionLevelFailures(v3, RESTRICTIONS)];
}

const CHECKS = [
  { id: "AC-1", title: "v3 parses; earlier subjects and the user's labels and definitions are kept", run: checkKeptAc1, needsV3: false },
  { id: "AC-2", title: ":WorkloadBudget, its seven super-classes, no instances and no amount", run: checkWorkloadBudgetAc2, needsV3: true },
  { id: "AC-3", title: ":paysForResource and :hasWorkloadBudget, not functional, no upper bound", run: checkPaysForResourceAc3, needsV3: true },
  { id: "AC-4", title: ":validFrom and :validTo on :Budget", run: checkValidityAc4, needsV3: true },
  { id: "AC-5", title: ":FundedPlatformResource and the restriction on each promotion step", run: checkFundedAc5, needsV3: true },
  { id: "AC-6", title: ":approvesWorkloadBudget and its restriction on :Approval1", run: checkApprovalAc6, needsV3: true },
  { id: "AC-7", title: "the scope notes, and :Budget names both kinds", run: checkRulesAsTextAc7, needsV3: true },
  { id: "AC-8", title: "levels and status", run: checkLevelsAc8, needsV3: true },
];

/** Runs every check of spec 0011 and returns the exit code. */
export function main(argv) {
  return runChecks({ name: "check-workload-budget.mjs", checks: CHECKS, argv });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
