#!/usr/bin/env node
// Checks the ACME ontology (default data/ontology-acme-analytical-platform-v4.0/ontology.owl.ttl, spec 0015) against spec 0013 (docs/specs/0013-personal-engineer-budget),
// one function per acceptance criterion AC-1 … AC-8 (ADR-1020). It checks structure, IRIs, the synonym, levels,
// status and that the scope notes exist, never the wording of labels, definitions or scope notes (FR-9).
// Usage: node tools/ontology/check-personal-engineer-budget.mjs [--ontology <file>]   (--v3 <file> is an alias)
// Exit codes: 0 all checks pass, 1 a check failed, 2 usage error.
import path from "node:path";
import { fileURLToPath } from "node:url";
import N3 from "n3";
import {
  ROOT, baselineSubjectsKept, disjointGroup, exactObjects, iri, listIsExactly, missingRestrictions, missingTriples,
  noUpperBound, notFunctional, restrictionLevelFailures, runChecks, short, unionSuperClass,
} from "./acme-check.mjs";

/** The named subjects of v3 at commit be7fbbc, before spec 0013 (plan 0013, AC-1). */
const BASELINE = path.join(ROOT, "tools/ontology/fixtures/acme-v3-subjects-be7fbbc.json");

const LEVEL = { level: 3, status: ":CONFIRMED" };
const ONE = ["owl:qualifiedCardinality", '"1"^^xsd:nonNegativeInteger'];
const exactlyOneOf = (cls) => [ONE, ["owl:onClass", cls]];

/** The restrictions of spec 0013, by AC (FR-2 … FR-5); FR-8 gives each level 3 and status CONFIRMED. */
const RESTRICTIONS = [
  { ac: "AC-2", cls: ":Engineer", on: ":worksInDepartment", has: exactlyOneOf(":Department"), ...LEVEL },
  { ac: "AC-2", cls: ":Engineer", on: ":memberOf", has: [["owl:someValuesFrom", ":Team"]], ...LEVEL },
  { ac: "AC-3", cls: ":TeamPlatformResource", on: ":createdBy", has: exactlyOneOf(":ProductTeam"), ...LEVEL },
  { ac: "AC-3", cls: ":TeamPlatformResource", on: ":ownedBy", has: exactlyOneOf(":ProductTeam"), ...LEVEL },
  { ac: "AC-4", cls: ":PersonalPlatformResource", on: ":createdBy", has: exactlyOneOf(":Engineer"), ...LEVEL },
  { ac: "AC-4", cls: ":PersonalPlatformResource", on: ":ownedBy", has: exactlyOneOf(":Engineer"), ...LEVEL },
  { ac: "AC-4", cls: ":PersonalPlatformResource", on: ":paidByPersonalEngineerBudget", has: [["owl:someValuesFrom", ":PersonalEngineerBudget"]], ...LEVEL },
  { ac: "AC-5", cls: ":PersonalEngineerBudget", on: ":budgetOf", has: exactlyOneOf(":Department"), ...LEVEL },
  { ac: "AC-5", cls: ":PersonalEngineerBudget", on: ":allocatedTo", has: exactlyOneOf(":Engineer"), ...LEVEL },
  { ac: "AC-5", cls: ":PersonalEngineerBudget", on: ":paysForEnvironment", has: [["owl:hasValue", ":LAB"]], ...LEVEL },
];

const restrictionsOf = (store, ac) => missingRestrictions(store, RESTRICTIONS.filter((r) => r.ac === ac));

/** Whether `s p o` (CURIEs) is in the store. */
const has = (store, s, p, o) => store.has(N3.DataFactory.quad(iri(s), iri(p), iri(o)));

/** Checks that `s` is an object property with exactly the domain, range and inverse given, functional or not. */
function objectProperty(store, s, { domain, range, inverse, functional }) {
  const failures = [
    ...missingTriples(store, `${s} a owl:ObjectProperty ; owl:inverseOf ${inverse} .`),
    ...exactObjects(store, s, "rdfs:domain", [domain]),
    ...exactObjects(store, s, "rdfs:range", [range]),
  ];
  if (functional) return failures.concat(missingTriples(store, `${s} a owl:FunctionalProperty .`));
  return failures.concat(notFunctional(store, s));
}

/** AC-1 (FR-1): v3 parses, and every subject of be7fbbc is kept. */
function checkKeptAc1(ctx) {
  if (!ctx.v3) return ctx.loadErrors;
  return baselineSubjectsKept(ctx.v3, BASELINE, "commit be7fbbc");
}

/** `:Engineer` and `:Team` are disjoint, through an owl:AllDisjointClasses or owl:disjointWith. */
function engineerNotTeam(store) {
  if (has(store, ":Engineer", "owl:disjointWith", ":Team") || has(store, ":Team", "owl:disjointWith", ":Engineer")) return [];
  return disjointGroup(store, [":Engineer", ":Team"]);
}

/** AC-2 (FR-2): Engineer, disjoint with Team, its two restrictions, worksInDepartment and memberOf. */
function checkEngineerAc2({ v3 }) {
  return [
    ...missingTriples(v3, ":Engineer a owl:Class ."),
    ...engineerNotTeam(v3),
    ...restrictionsOf(v3, "AC-2"),
    ...objectProperty(v3, ":worksInDepartment", { domain: ":Engineer", range: ":Department", inverse: ":hasEngineer", functional: true }),
    ...objectProperty(v3, ":memberOf", { domain: ":Engineer", range: ":Team", inverse: ":hasMember", functional: false }),
    ...exactObjects(v3, ":belongsToDepartment", "rdfs:domain", [":Team"]),
  ];
}

const RESOURCE_KINDS = [":TeamPlatformResource", ":PersonalPlatformResource"];
const PLATFORM_RESOURCE_KINDS = [":DataProduct", ":Dashboard", ":MLModel", ":AnalyticalApplication", ":AIModel", ":AIApplication"];

/** `:PlatformResource` has no restriction with owl:onClass :ProductTeam (they moved to :TeamPlatformResource). */
function noProductTeamOnPlatformResource(store) {
  const supers = store.getObjects(iri(":PlatformResource"), iri("rdfs:subClassOf"), null);
  const found = supers.filter((n) => store.has(N3.DataFactory.quad(n, iri("owl:onClass"), iri(":ProductTeam"))));
  return found.map((n) => `:PlatformResource still has a restriction on ${store.getObjects(n, iri("owl:onProperty"), null).map(short).join(", ")} with owl:onClass :ProductTeam`);
}

/** The restrictions that stay on `:PlatformResource` (FR-3). */
const KEPT_ON_PLATFORM_RESOURCE = [
  { cls: ":PlatformResource", on: ":createdWith", has: [["owl:someValuesFrom", ":PlatformService"]] },
  { cls: ":PlatformResource", on: ":createdIn", has: [["owl:hasValue", ":LAB"]] },
];

/** AC-3 (FR-3): the two disjoint kinds that cover PlatformResource, and where the ProductTeam restrictions are. */
function checkSplitAc3({ v3 }) {
  return [
    ...missingTriples(v3, RESOURCE_KINDS.map((k) => `${k} a owl:Class ; rdfs:subClassOf :PlatformResource .`).join("\n")),
    ...disjointGroup(v3, RESOURCE_KINDS),
    ...unionSuperClass(v3, ":PlatformResource", RESOURCE_KINDS),
    ...restrictionsOf(v3, "AC-3"),
    ...noProductTeamOnPlatformResource(v3),
    ...missingRestrictions(v3, KEPT_ON_PLATFORM_RESOURCE),
    ...missingTriples(v3, ":FundedPlatformResource rdfs:subClassOf :TeamPlatformResource ."),
    ...missingTriples(v3, PLATFORM_RESOURCE_KINDS.map((k) => `${k} rdfs:subClassOf :PlatformResource .`).join("\n")),
  ];
}

/** `:createdBy` has exactly one range, a union of exactly :ProductTeam and :Engineer. */
function createdByRange(store) {
  const ranges = store.getObjects(iri(":createdBy"), iri("rdfs:range"), null);
  const isUnion = (r) => store.getObjects(r, iri("owl:unionOf"), null).some((l) => listIsExactly(store, l, [":ProductTeam", ":Engineer"]));
  if (ranges.length === 1 && isUnion(ranges[0])) return [];
  return [`:createdBy rdfs:range is ${ranges.map(short).join(", ") || "nothing"} (expected exactly one owl:unionOf ( :ProductTeam :Engineer ))`];
}

/** AC-4 (FR-4): the restrictions of PersonalPlatformResource and the widened range of createdBy. */
function checkPersonalResourceAc4({ v3 }) {
  return [...restrictionsOf(v3, "AC-4"), ...createdByRange(v3)];
}

/** No restriction on `:PersonalEngineerBudget` gives `:paysForEnvironment` the value DEV, ACC or PRD. */
function labOnly(store) {
  return [":DEV", ":ACC", ":PRD"]
    .filter((env) => missingRestrictions(store, [{ cls: ":PersonalEngineerBudget", on: ":paysForEnvironment", has: [["owl:hasValue", env]] }]).length === 0)
    .map((env) => `:PersonalEngineerBudget has a restriction on :paysForEnvironment with owl:hasValue ${env} (LAB only)`);
}

/** No amount, balance or currency: the properties with domain :PersonalEngineerBudget are exactly the two of FR-5, FR-6. */
function personalBudgetProperties(store) {
  const want = [":allocatedTo", ":paysForPersonalResource"];
  const found = [...new Set(store.getSubjects(iri("rdfs:domain"), iri(":PersonalEngineerBudget"), null).map(short))].sort();
  return found.join(" ") === want.join(" ") ? [] : [`properties with domain :PersonalEngineerBudget are ${found.join(", ") || "none"} (expected ${want.join(", ")})`];
}

/** AC-5 (FR-5): PersonalEngineerBudget, its synonym and super-classes, allocatedTo, no instances and no amount. */
function checkPersonalBudgetAc5({ v3 }) {
  const typed = v3.getSubjects(iri("rdf:type"), iri(":PersonalEngineerBudget"), null).map((s) => `${short(s)} is typed :PersonalEngineerBudget (no budget instances, FR-5)`);
  return [
    ...missingTriples(v3, ':PersonalEngineerBudget a owl:Class ; rdfs:subClassOf :Budget ; skos:altLabel "LearningBudget"@en .'),
    ...restrictionsOf(v3, "AC-5"),
    ...labOnly(v3),
    ...objectProperty(v3, ":allocatedTo", { domain: ":PersonalEngineerBudget", range: ":Engineer", inverse: ":hasPersonalEngineerBudget", functional: true }),
    ...notFunctional(v3, ":hasPersonalEngineerBudget"),
    ...typed,
    ...personalBudgetProperties(v3),
  ];
}

/** AC-6 (FR-6): paysForPersonalResource with its inverse, neither functional nor bounded; the budget kinds disjoint. */
function checkPaysForPersonalAc6({ v3 }) {
  return [
    ...objectProperty(v3, ":paysForPersonalResource", { domain: ":PersonalEngineerBudget", range: ":PersonalPlatformResource", inverse: ":paidByPersonalEngineerBudget", functional: false }),
    ...notFunctional(v3, ":paidByPersonalEngineerBudget"),
    ...[":paysForPersonalResource", ":paidByPersonalEngineerBudget"].flatMap((p) => noUpperBound(v3, p)),
    ...disjointGroup(v3, [":CollectiveLabBudget", ":WorkloadBudget", ":PersonalEngineerBudget"]),
  ];
}

/** AC-7 (FR-7): the scope notes exist (their wording is the UAT's concern), and Budget names the three kinds. */
function checkRulesAsTextAc7({ v3 }) {
  const notes = [":PersonalEngineerBudget", ":PersonalPlatformResource", ":Engineer", ":LAB", ":CollectiveLabBudget"]
    .filter((s) => v3.countQuads(iri(s), iri("skos:scopeNote"), null, null) === 0)
    .map((s) => `${s} has no skos:scopeNote`);
  const defs = v3.getObjects(iri(":Budget"), iri("skos:definition"), null).map((d) => d.value).join(" ");
  const kinds = ["CollectiveLabBudget", "WorkloadBudget", "PersonalEngineerBudget"]
    .filter((k) => !defs.includes(k))
    .map((k) => `the skos:definition of :Budget does not mention ${k}`);
  return notes.concat(kinds);
}

const NEW_IRIS = [
  ":Engineer", ":worksInDepartment", ":hasEngineer", ":memberOf", ":hasMember", ":TeamPlatformResource",
  ":PersonalPlatformResource", ":PersonalEngineerBudget", ":allocatedTo", ":hasPersonalEngineerBudget",
  ":paysForPersonalResource", ":paidByPersonalEngineerBudget",
];
/** The levels that spec 0013 leaves unchanged (FR-8). */
const UNCHANGED_LEVELS = {
  ":PlatformResource": 1, ":createdBy": 1, ":ownedBy": 1, ":LAB": 1,
  ":Budget": 3, ":CollectiveLabBudget": 3, ":FundedPlatformResource": 3,
};

/** AC-8 (FR-8): level 3 and CONFIRMED on every new IRI and restriction; the other levels unchanged. */
function checkLevelsAc8({ v3 }) {
  const iris = NEW_IRIS.flatMap((s) => [...exactObjects(v3, s, ":level", ["3"]), ...exactObjects(v3, s, ":status", [":CONFIRMED"])]);
  const unchanged = Object.entries(UNCHANGED_LEVELS).flatMap(([s, n]) => exactObjects(v3, s, ":level", [String(n)]));
  return [...iris, ...unchanged, ...restrictionLevelFailures(v3, RESTRICTIONS)];
}

const CHECKS = [
  { id: "AC-1", title: "v3 parses; the subjects of be7fbbc are kept", run: checkKeptAc1, needsV3: false },
  { id: "AC-2", title: ":Engineer, disjoint with :Team, :worksInDepartment and :memberOf", run: checkEngineerAc2, needsV3: true },
  { id: "AC-3", title: ":TeamPlatformResource and :PersonalPlatformResource split :PlatformResource", run: checkSplitAc3, needsV3: true },
  { id: "AC-4", title: ":PersonalPlatformResource's restrictions and the range of :createdBy", run: checkPersonalResourceAc4, needsV3: true },
  { id: "AC-5", title: ":PersonalEngineerBudget, LearningBudget, :allocatedTo, LAB only, no instances", run: checkPersonalBudgetAc5, needsV3: true },
  { id: "AC-6", title: ":paysForPersonalResource and :paidByPersonalEngineerBudget, not functional, no upper bound; disjoint budget kinds", run: checkPaysForPersonalAc6, needsV3: true },
  { id: "AC-7", title: "the scope notes, and :Budget names the three kinds", run: checkRulesAsTextAc7, needsV3: true },
  { id: "AC-8", title: "levels and status", run: checkLevelsAc8, needsV3: true },
];

/** Runs every check of spec 0013 and returns the exit code. */
export function main(argv) {
  return runChecks({ name: "check-personal-engineer-budget.mjs", checks: CHECKS, argv });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
