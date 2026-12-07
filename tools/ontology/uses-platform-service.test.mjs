// Tests of :usesPlatformService in the committed ACME ontology (spec 0017). The arrows (AC-5) come from the
// diagram editor's own reader and level filter, started as a child process: tools import no app code (ADR-1022).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { exactObjects, iri, listIsExactly, ONTOLOGY_DEFAULT, ROOT } from "./acme-check.mjs";
import { loadTurtle } from "./turtle.mjs";

const PRINT_ARROWS = path.join(ROOT, "apps/ontology-diagram-editor/test/support/print-arrows.ts");
const USES = ":usesPlatformService";
const store = loadTurtle(ONTOLOGY_DEFAULT);
const objects = (s, p) => store.getObjects(iri(s), iri(p), null);

/** Runs print-arrows.ts with `args`. */
const printArrows = (...args) => spawnSync(process.execPath, [PRINT_ARROWS, ...args], { cwd: ROOT, encoding: "utf8" });

describe("usesPlatformService in the ACME ontology (spec 0017)", () => {
  it("AC-1: the property, its label, domain, range, level and status", () => {
    const expected = [
      ["rdf:type", ["owl:ObjectProperty"]],
      ["rdfs:label", ['"uses platform service"@en']],
      ["rdfs:range", [":PlatformService"]],
      [":level", ["1"]],
      [":status", [":CONFIRMED"]],
    ];
    assert.deepEqual(expected.flatMap(([p, terms]) => exactObjects(store, USES, p, terms)), []);
    const domains = objects(USES, "rdfs:domain");
    assert.equal(domains.length, 1);
    const unions = store.getObjects(domains[0], iri("owl:unionOf"), null);
    assert.equal(unions.length, 1);
    assert.ok(listIsExactly(store, unions[0], [":ProductTeam", ":Engineer"]), "the domain is the union of ProductTeam and Engineer");
  });

  it("AC-3: the three definitions name ProductTeam and Engineer", () => {
    const words = { [USES]: ["create", "manage", "use"], ":PlatformService": [], ":allowsCreating": [] };
    for (const [term, extra] of Object.entries(words)) {
      const definitions = objects(term, "skos:definition");
      assert.equal(definitions.length, 1, `${term} has one definition`);
      for (const word of ["ProductTeam", "Engineer", ...extra]) {
        assert.match(definitions[0].value, new RegExp(`\\b${word}s?\\b`), `${term} mentions ${word}`);
      }
    }
  });

  // A property defined by a chain is not simple, and OWL 2 DL allows these constructs only on simple properties.
  it("AC-4: usesPlatformService stays within OWL 2 DL", () => {
    const types = objects(USES, "rdf:type").map((t) => t.id);
    for (const kind of ["Functional", "InverseFunctional", "Irreflexive", "Asymmetric"]) {
      assert.ok(!types.includes(iri(`owl:${kind}Property`).id), `not ${kind}`);
    }
    const disjoint = iri("owl:propertyDisjointWith");
    assert.equal(store.countQuads(iri(USES), disjoint, null, null) + store.countQuads(null, disjoint, iri(USES), null), 0);
    const inList = store.getSubjects(iri("rdf:first"), iri(USES), null);
    assert.deepEqual(inList, [], "in no list, so in no owl:AllDisjointProperties");
    const restrictions = store.getSubjects(iri("owl:onProperty"), iri(USES), null);
    const cardinalities = restrictions.flatMap((r) => store.getPredicates(r, null, null)).filter((p) => /cardinality$/i.test(p.value));
    assert.deepEqual(cardinalities, [], "in no cardinality restriction");
  });

  it("AC-5: the editor's arrows at levels 1 to 4", () => {
    const { status, stdout, stderr } = printArrows(ONTOLOGY_DEFAULT, iri(USES).value);
    assert.equal(status, 0, stderr);
    const arrow = (source) => ({ source: iri(source).value, label: "uses platform service", target: iri(":PlatformService").value });
    const team = [arrow(":ProductTeam")];
    const both = [arrow(":Engineer"), arrow(":ProductTeam")];
    assert.deepEqual(JSON.parse(stdout), { 1: team, 2: team, 3: both, 4: both });
  });

  it("AC-6: the UAT README lists the set", () => {
    const readme = fs.readFileSync(path.join(path.dirname(ONTOLOGY_DEFAULT), "UAT/README.md"), "utf8");
    assert.match(readme, /^\| \[uat-0017-uses-platform-service\.yaml\]\(uat-0017-uses-platform-service\.yaml\) \|/m);
  });

  it("print-arrows.ts exits 1 with a message on a missing argument, a missing file or a parse error", () => {
    for (const args of [[ONTOLOGY_DEFAULT], ["no-such-file.ttl", "urn:p"], [path.join(ROOT, "package.json"), "urn:p"]]) {
      const { status, stdout, stderr } = printArrows(...args);
      assert.equal(status, 1, args.join(" "));
      assert.equal(stdout, "");
      assert.notEqual(stderr, "");
    }
  });
});
