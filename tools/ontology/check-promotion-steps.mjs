#!/usr/bin/env node
// Checks acme-analytical-platform-v4.owl.ttl against spec 0005 (docs/specs/0005-environment-promotion-steps),
// one function per acceptance criterion AC-1 … AC-8 (ADR-0020).
// Usage: node tools/ontology/check-promotion-steps.mjs [--v4 <file>] [--v3 <file>]
// Exit codes: 0 all checks pass, 1 a check failed, 2 usage error.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs as parseCliArgs } from "node:util";
import N3 from "n3";
import {
  blankTripleSignatures,
  hasBlankNode,
  loadTurtle,
  missingFromMultiset,
  namedSubjects,
  readList,
  sha256,
} from "./turtle.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DATA = "data/ontology-acme-analytical-platform";
const V3_SHA256 = "442556fbb4e5033665991aa25504495b10d8fd84eedd0951d907259bd420193f";

const PREFIXES = new Map([
  ["", "http://analytical.platform.acme.org#"],
  ["owl", "http://www.w3.org/2002/07/owl#"],
  ["rdf", "http://www.w3.org/1999/02/22-rdf-syntax-ns#"],
  ["rdfs", "http://www.w3.org/2000/01/rdf-schema#"],
  ["skos", "http://www.w3.org/2004/02/skos/core#"],
  ["xsd", "http://www.w3.org/2001/XMLSchema#"],
]);
const TURTLE_PREFIXES = [...PREFIXES].map(([p, ns]) => `@prefix ${p}: <${ns}> .`).join("\n");

const { namedNode, literal } = N3.DataFactory;
/** @param {string} curie e.g. ":LAB" or "owl:Class" */
const iri = (curie) => {
  const [prefix, local] = curie.split(":");
  if (!PREFIXES.has(prefix)) throw new Error(`unknown prefix in ${curie}`);
  return namedNode(PREFIXES.get(prefix) + local);
};

const RDF_TYPE = iri("rdf:type");
const LABEL = iri("rdfs:label");
const DEFINITION = iri("skos:definition");
const LEVEL = iri(":level");
const STATUS = iri(":status");
const LEVEL_2 = literal("2", iri("xsd:integer"));
const CONFIRMED = iri(":CONFIRMED");
const NEXT_STEP = iri(":nextStep");

/** The three steps of FR-5. */
const STEPS = [
  { step: ":LAB_to_DEV", from: ":LAB", to: ":DEV", approval: ":Approval1" },
  { step: ":DEV_to_ACC", from: ":DEV", to: ":ACC", approval: ":Approval2" },
  { step: ":ACC_to_PRD", from: ":ACC", to: ":PRD", approval: ":Approval3" },
];
/** The stated order of FR-7. */
const NEXT_PAIRS = [":LAB_to_DEV :DEV_to_ACC", ":DEV_to_ACC :ACC_to_PRD"];

/** Writes a term the way the Turtle file does, e.g. `:LAB`, `owl:Class`, `"part of"@en`. */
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
/** Writes the namespaces of a signature as prefixes, so a message reads like the Turtle file. */
const shortenIris = (text) => [...PREFIXES].reduce((t, [p, ns]) => t.replaceAll(ns, `${p}:`), text);
/** A file path relative to the repo root when it is inside it, else absolute. */
const showFile = (file) => (file.startsWith(`${ROOT}${path.sep}`) ? path.relative(ROOT, file) : file);

/** Lists the triples of a Turtle snippet (written with the PREFIXES) that the store lacks. */
function missingTriples(store, turtle) {
  const expected = new N3.Parser().parse(`${TURTLE_PREFIXES}\n${turtle}`);
  return expected.filter((q) => !store.has(q)).map((q) => `missing ${showQuad(q)}`);
}

/** Parses one Turtle term written with the PREFIXES, e.g. `:LAB` or `"environment of"@en`. */
function term(text) {
  return new N3.Parser().parse(`${TURTLE_PREFIXES}\n<urn:s> <urn:p> ${text} .`)[0].object;
}

/** Checks that `s p` has exactly the objects `expected` (Turtle terms), nothing more or less. */
function exactObjects(store, s, p, expected) {
  const actual = store.getObjects(iri(s), iri(p), null);
  const want = new Set(expected.map((t) => term(t).id));
  const same = actual.length === want.size && actual.every((o) => want.has(o.id));
  return same ? [] : [`${s} ${p} is ${showTerms(actual)} (expected exactly ${expected.join(", ")})`];
}

/** AC-1 (FR-1): v4 parses and v3's bytes are unchanged. */
function checkFilesAc1(ctx) {
  const failures = [...ctx.loadErrors];
  // A content fingerprint of a public file, not a secret, so a plain comparison is right here.
  const actual = ctx.v3 ? sha256(ctx.v3File) : V3_SHA256;
  if (actual !== V3_SHA256) failures.push(`${ctx.v3File}: SHA-256 is ${actual} (expected ${V3_SHA256})`);
  return failures;
}

/** AC-2 (FR-2): every v3 statement is in v4, except the old label of :environmentOf. */
function checkV3KeptAc2({ v3, v4 }) {
  const oldLabel = literal("part of", "en");
  const failures = v3
    .getQuads(null, null, null, null)
    .filter((q) => !hasBlankNode(q) && !v4.has(q))
    .filter((q) => !(q.subject.equals(iri(":environmentOf")) && q.predicate.equals(LABEL) && q.object.equals(oldLabel)))
    .map((q) => `v3 triple missing from v4: ${showQuad(q)}`);
  const lost = missingFromMultiset(blankTripleSignatures(v3), blankTripleSignatures(v4));
  return failures.concat(lost.map((m) => `v3 blank-node triple missing from v4: ${shortenIris(m)}`));
}

/** AC-3 (FR-3): the Environment class, the typed environments and the new label of :environmentOf. */
function checkEnvironmentsAc3({ v4 }) {
  return missingTriples(
    v4,
    `:Environment a owl:Class .
     :LAB a :Environment . :DEV a :Environment . :ACC a :Environment . :PRD a :Environment .`,
  ).concat(exactObjects(v4, ":environmentOf", "rdfs:label", ['"environment of"@en']));
}

/** AC-4 (FR-4): the step and approval classes and the three properties that link them. */
function checkStepVocabularyAc4({ v4 }) {
  return missingTriples(
    v4,
    `:PromotionStep a owl:Class . :ReviewAndApproval a owl:Class .
     :fromEnvironment a owl:ObjectProperty , owl:FunctionalProperty ;
         rdfs:domain :PromotionStep ; rdfs:range :Environment .
     :toEnvironment a owl:ObjectProperty , owl:FunctionalProperty ;
         rdfs:domain :PromotionStep ; rdfs:range :Environment .
     :requiresApproval a owl:ObjectProperty ; rdfs:domain :PromotionStep ; rdfs:range :ReviewAndApproval .`,
  );
}

/** Checks one step of FR-5: its type, and exactly one from, to and approval with the right values. */
function checkStep(v4, { step, from, to, approval }) {
  return [
    ...missingTriples(v4, `${step} a :PromotionStep . ${approval} a :ReviewAndApproval .`),
    ...exactObjects(v4, step, ":fromEnvironment", [from]),
    ...exactObjects(v4, step, ":toEnvironment", [to]),
    ...exactObjects(v4, step, ":requiresApproval", [approval]),
  ];
}

/** AC-5 (FR-5): the three steps, each with its own approval. */
function checkStepsAc5({ v4 }) {
  const failures = STEPS.flatMap((s) => checkStep(v4, s));
  const approvals = STEPS.flatMap((s) => v4.getObjects(iri(s.step), iri(":requiresApproval"), null));
  if (new Set(approvals.map((a) => a.id)).size !== approvals.length) {
    failures.push(`two steps share an approval: ${showTerms(approvals)}`);
  }
  return failures;
}

/** AC-6 (FR-6): the Productionization process and its three steps. */
function checkProcessAc6({ v4 }) {
  return missingTriples(
    v4,
    `:Process a owl:Class . :Productionization a :Process .
     :hasStep a owl:ObjectProperty ; rdfs:subPropertyOf :hasPart ; rdfs:domain :Process ; rdfs:range :PromotionStep .`,
  ).concat(
    exactObjects(
      v4,
      ":Productionization",
      ":hasStep",
      STEPS.map((s) => s.step),
    ),
  );
}

/** The chain of :nextStep must be exactly ( :toEnvironment [ owl:inverseOf :fromEnvironment ] ). */
function checkChain(v4) {
  const heads = v4.getObjects(NEXT_STEP, iri("owl:propertyChainAxiom"), null);
  if (heads.length !== 1) return [`:nextStep has ${heads.length} owl:propertyChainAxiom (expected exactly 1)`];
  const items = readList(v4, heads[0]);
  const wrong = [`:nextStep chain is not ( :toEnvironment [ owl:inverseOf :fromEnvironment ] )`];
  if (!items || items.length !== 2 || !items[0].equals(iri(":toEnvironment"))) return wrong;
  const inverse = items[1];
  const triples = inverse.termType === "BlankNode" ? v4.getQuads(inverse, null, null, null) : [];
  const ok =
    triples.length === 1 &&
    triples[0].predicate.equals(iri("owl:inverseOf")) &&
    triples[0].object.equals(iri(":fromEnvironment"));
  return ok ? [] : wrong;
}

/** The pairs (s1, s2) where s1 ends in the environment s2 starts from, as "s1 s2" CURIE strings. */
function impliedNextPairs(v4) {
  const pairs = [];
  for (const q1 of v4.getQuads(null, iri(":toEnvironment"), null, null)) {
    for (const s2 of v4.getSubjects(iri(":fromEnvironment"), q1.object, null)) {
      pairs.push(`${short(q1.subject)} ${short(s2)}`);
    }
  }
  return pairs.sort();
}

/** The stated :nextStep triples are exactly FR-7's and agree with what the chain implies. */
function checkStatedOrder(v4) {
  const stated = v4
    .getQuads(null, NEXT_STEP, null, null)
    .map((q) => `${short(q.subject)} ${short(q.object)}`)
    .sort();
  const expected = [...NEXT_PAIRS].sort();
  const failures = [];
  if (stated.join("|") !== expected.join("|")) {
    failures.push(`stated :nextStep is [${stated.join("; ")}] (expected [${expected.join("; ")}])`);
  }
  const implied = impliedNextPairs(v4);
  if (stated.join("|") !== implied.join("|")) {
    failures.push(`stated :nextStep [${stated.join("; ")}] differs from the chain's [${implied.join("; ")}]`);
  }
  return failures;
}

/** OWL 2 DL: a property defined by a chain is not simple, so none of these may apply to :nextStep. */
function checkNextStepIsSimpleSafe(v4) {
  const forbidden = ["FunctionalProperty", "InverseFunctionalProperty", "IrreflexiveProperty", "AsymmetricProperty"];
  const failures = forbidden
    .filter((t) => v4.has(N3.DataFactory.quad(NEXT_STEP, RDF_TYPE, iri(`owl:${t}`))))
    .map((t) => `:nextStep must not be owl:${t}`);
  const disjoint = iri("owl:propertyDisjointWith");
  if (v4.countQuads(NEXT_STEP, disjoint, null, null) + v4.countQuads(null, disjoint, NEXT_STEP, null) > 0) {
    failures.push(":nextStep must not be in owl:propertyDisjointWith");
  }
  for (const list of v4.getObjects(null, iri("owl:members"), null)) {
    if ((readList(v4, list) ?? []).some((m) => m.equals(NEXT_STEP))) failures.push(":nextStep must not be in an owl:AllDisjointProperties");
  }
  return failures.concat(checkNoCardinality(v4));
}

/** :nextStep must not be used in a cardinality restriction, directly or as `[ owl:inverseOf :nextStep ]`. */
function checkNoCardinality(v4) {
  const cardinality = /#(min|max|minQualified|maxQualified|qualified)?Cardinality$/i;
  const inverses = v4.getSubjects(iri("owl:inverseOf"), NEXT_STEP, null);
  return [NEXT_STEP, ...inverses]
    .flatMap((p) => v4.getSubjects(iri("owl:onProperty"), p, null))
    .filter((r) => v4.getQuads(r, null, null, null).some((q) => cardinality.test(q.predicate.value)))
    .map(() => ":nextStep must not be used in a cardinality restriction");
}

/** AC-7 (FR-7, NFR): :nextStep, its chain, the stated order, and nothing that breaks OWL 2 DL. */
function checkNextStepAc7({ v4 }) {
  return [
    ...missingTriples(v4, ":nextStep a owl:ObjectProperty ; rdfs:domain :PromotionStep ; rdfs:range :PromotionStep ."),
    ...checkChain(v4),
    ...checkStatedOrder(v4),
    ...checkNextStepIsSimpleSafe(v4),
  ];
}

/** Checks the annotations FR-8 asks of one new element. */
function checkAnnotations(v4, subject) {
  const failures = [];
  const name = short(subject);
  const hasEnglish = (p) => v4.getObjects(subject, p, null).some((o) => o.termType === "Literal" && o.language === "en");
  if (!hasEnglish(LABEL)) failures.push(`${name} has no rdfs:label in English`);
  if (!hasEnglish(DEFINITION)) failures.push(`${name} has no skos:definition in English`);
  const levels = v4.getObjects(subject, LEVEL, null);
  if (levels.length !== 1 || !levels[0].equals(LEVEL_2)) failures.push(`${name} :level is ${showTerms(levels)} (expected exactly 2)`);
  const statuses = v4.getObjects(subject, STATUS, null);
  if (statuses.length !== 1 || !statuses[0].equals(CONFIRMED)) failures.push(`${name} :status is ${showTerms(statuses)} (expected exactly :CONFIRMED)`);
  return failures;
}

/** AC-8 (FR-8): every element new in v4 has an English label and definition, :level 2 and :status :CONFIRMED. */
function checkNewElementsAc8({ v3, v4 }) {
  const before = namedSubjects(v3);
  const added = [...namedSubjects(v4)].filter((s) => !before.has(s)).sort();
  if (added.length === 0) return ["v4 has no element that v3 lacks"];
  return added.flatMap((s) => checkAnnotations(v4, namedNode(s)));
}

const CHECKS = [
  { id: "AC-1", title: "v4 parses; v3 SHA-256 unchanged", run: checkFilesAc1, needs: [] },
  { id: "AC-2", title: "every v3 statement is kept, except the old :environmentOf label", run: checkV3KeptAc2, needs: ["v3", "v4"] },
  { id: "AC-3", title: ":Environment, typed environments, :environmentOf label", run: checkEnvironmentsAc3, needs: ["v4"] },
  { id: "AC-4", title: ":PromotionStep, :ReviewAndApproval and their properties", run: checkStepVocabularyAc4, needs: ["v4"] },
  { id: "AC-5", title: "three promotion steps, each with its own approval", run: checkStepsAc5, needs: ["v4"] },
  { id: "AC-6", title: ":Productionization and its three steps", run: checkProcessAc6, needs: ["v4"] },
  { id: "AC-7", title: ":nextStep, its chain and the stated order", run: checkNextStepAc7, needs: ["v4"] },
  { id: "AC-8", title: "every new element is labelled, defined, level 2, confirmed", run: checkNewElementsAc8, needs: ["v3", "v4"] },
];

/** Parses `--v4 <file>` and `--v3 <file>`; throws a usage message on anything else. */
export function parseArgs(argv) {
  const { values } = parseCliArgs({
    args: argv,
    options: { v3: { type: "string" }, v4: { type: "string" } },
    strict: true,
    allowPositionals: false,
  });
  return {
    v3: path.resolve(values.v3 ?? path.join(ROOT, DATA, "acme-analytical-platform-v3.owl.ttl")),
    v4: path.resolve(values.v4 ?? path.join(ROOT, DATA, "acme-analytical-platform-v4.owl.ttl")),
  };
}

/** Loads one file; on failure records the error (reported by AC-1) and returns null. */
function tryLoad(file, loadErrors) {
  try {
    return loadTurtle(file);
  } catch (err) {
    loadErrors.push(err.message);
    return null;
  }
}

/** Loads both files into the context the checks share. */
function loadContext(files) {
  const loadErrors = [];
  const v4 = tryLoad(files.v4, loadErrors);
  const v3 = tryLoad(files.v3, loadErrors);
  return { v3File: files.v3, v4File: files.v4, v3, v4, loadErrors };
}

/** Runs one check; a check whose file did not load fails without running. */
function runCheck(ctx, check) {
  const inputs = new Map([
    ["v3", { store: ctx.v3, file: ctx.v3File }],
    ["v4", { store: ctx.v4, file: ctx.v4File }],
  ]);
  const unloaded = check.needs.map((k) => inputs.get(k)).filter((input) => !input.store);
  if (unloaded.length) return [`not run: ${unloaded.map((u) => showFile(u.file)).join(", ")} did not load`];
  return check.run(ctx);
}

/** Runs every check, prints PASS/FAIL lines and a summary, and returns the exit code. */
export function main(argv) {
  let files;
  try {
    files = parseArgs(argv);
  } catch (err) {
    console.error(`${err.message}\nusage: check-promotion-steps.mjs [--v4 <file>] [--v3 <file>]`);
    return 2;
  }
  const ctx = loadContext(files);
  let failed = 0;
  for (const check of CHECKS) {
    const failures = runCheck(ctx, check);
    if (failures.length === 0) console.log(`PASS ${check.id}  ${check.title}`);
    for (const f of failures) console.log(`FAIL ${check.id}  ${f}`);
    if (failures.length) failed++;
  }
  console.log(`${CHECKS.length - failed} of ${CHECKS.length} checks pass (v4: ${showFile(files.v4)})`);
  return failed ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
