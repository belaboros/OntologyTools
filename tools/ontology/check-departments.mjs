#!/usr/bin/env node
// Checks acme-analytical-platform-v3.owl.ttl against spec 0010 (docs/specs/0010-departments-and-lab-budget),
// one function per acceptance criterion AC-1 … AC-9 (ADR-0020). It checks structure, IRIs, the two synonyms
// and that the scope notes exist, never the wording of labels, definitions or scope notes (FR-10).
// Spec 0011 FR-4 supersedes spec 0010 FR-7 on the domain of :validFrom and :validTo (now :Budget), and spec 0011
// FR-2 adds :paysForResource on budgets, so AC-7 checks those (docs/specs/0011-workload-budget).
// Usage: node tools/ontology/check-departments.mjs [--v3 <file>]
// Exit codes: 0 all checks pass, 1 a check failed, 2 usage error.
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ROOT, baselineSubjectsKept, exactObjects, iri, listIsExactly, missingRestrictions, missingTriples,
  restrictionLevelFailures, runChecks, short,
} from "./acme-check.mjs";

/** The named subjects of v3 at commit 689b1f0, before spec 0010 (plan 0010, AC-1). */
const BASELINE = path.join(ROOT, "tools/ontology/fixtures/acme-v3-subjects-689b1f0.json");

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

/** Checks that each restriction of the AC is present. */
function restrictionsOf(store, ac) {
  return missingRestrictions(store, RESTRICTIONS.filter((r) => r.ac === ac));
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

/** AC-1 (FR-1): v3 parses, every earlier subject is kept, and so are the user's environment definitions. */
function checkKeptAc1(ctx) {
  if (!ctx.v3) return ctx.loadErrors;
  return [...baselineSubjectsKept(ctx.v3, BASELINE, "the first version"), ...userDefinitionsKept(ctx.v3)];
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

/** No individual of :CollectiveLabBudget, and no property on budgets besides the allowed ones (no amount). */
function noBudgetData(store) {
  const typed = store.getSubjects(iri("rdf:type"), iri(":CollectiveLabBudget"), null);
  const failures = typed.map((s) => `${short(s)} is typed :CollectiveLabBudget (no budget instances, FR-7)`);
  return failures.concat(exactObjects(store, ":validFrom", "rdfs:domain", [":Budget"]), propertiesOn(store));
}

/**
 * No amount, balance or currency: the properties with domain :Budget, :CollectiveLabBudget or :WorkloadBudget
 * are exactly those of spec 0010 FR-6 and FR-7 and spec 0011 FR-2 … FR-4.
 */
function propertiesOn(store) {
  const want = [":paysForEnvironment", ":paysForResource", ":validFrom", ":validTo"];
  const props = [":Budget", ":CollectiveLabBudget", ":WorkloadBudget"].flatMap((cls) => store.getSubjects(iri("rdfs:domain"), iri(cls), null));
  const found = [...new Set(props.map(short))].sort();
  return found.join(" ") === want.join(" ") ? [] : [`properties with a budget domain are ${found.join(", ") || "none"} (expected ${want.join(", ")})`];
}

/** AC-7 (FR-7): the CollectiveLabBudget, its restrictions, validFrom and validTo, and no instances. */
function checkLabBudgetAc7({ v3 }) {
  return [
    ...missingTriples(
      v3,
      `:CollectiveLabBudget a owl:Class ; rdfs:subClassOf :Budget .
       :validFrom a owl:DatatypeProperty , owl:FunctionalProperty ; rdfs:domain :Budget ; rdfs:range xsd:date .
       :validTo a owl:DatatypeProperty , owl:FunctionalProperty ; rdfs:domain :Budget ; rdfs:range xsd:date .`,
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

/** AC-9 (FR-9): levels and status of every new element and restriction. */
function checkLevelsAc9({ v3 }) {
  return [...iriLevels(v3), ...restrictionLevelFailures(v3, RESTRICTIONS)];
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

/** Runs every check of spec 0010 and returns the exit code. */
export function main(argv) {
  return runChecks({ name: "check-departments.mjs", checks: CHECKS, argv });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
