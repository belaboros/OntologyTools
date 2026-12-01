// Spec 0006 AC-14 (FR-14): ACME v5 parses and holds the `drawAs` declaration and its two "container"
// annotations. The ontology files are edited by hand, so nothing pins their bytes or their other triples
// (idea 0006 Q30). They are git-ignored (ADR-0020, idea 0005 Q13), so the suite skips when v5 is absent.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadTurtle } from "./turtle.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "data/ontology-acme-analytical-platform");
const V5 = path.join(DIR, "acme-analytical-platform-v5.owl.ttl");

const ACME = "http://analytical.platform.acme.org#";
const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
const RDFS = "http://www.w3.org/2000/01/rdf-schema#";
const OWL = "http://www.w3.org/2002/07/owl#";
const XSD = "http://www.w3.org/2001/XMLSchema#";
const SKOS = "http://www.w3.org/2004/02/skos/core#";

const skip = fs.existsSync(V5) ? false : `${path.relative(ROOT, V5)} is absent (git-ignored data, ADR-0020)`;

const has = (store, s, p, o) => store.getQuads(s, p, o, null).length > 0;

describe("ACME ontology v5 (spec 0006, AC-14)", { skip }, () => {
  it("parses and holds the drawAs declaration and annotations of FR-14", () => {
    const v5 = loadTurtle(V5);
    const drawAs = `${ACME}drawAs`;
    const english = (p) => v5.getObjects(drawAs, p, null).some((o) => o.language === "en");
    assert.ok(has(v5, drawAs, `${RDF}type`, `${OWL}AnnotationProperty`), ":drawAs is an owl:AnnotationProperty");
    assert.ok(english(`${RDFS}label`), ":drawAs has an English rdfs:label");
    assert.ok(english(`${SKOS}definition`), ":drawAs has an English skos:definition");
    assert.ok(has(v5, drawAs, `${RDFS}range`, `${XSD}string`), ":drawAs has rdfs:range xsd:string");
    for (const subject of [`${ACME}hasStep`, `${ACME}Environment`]) {
      const values = v5.getObjects(subject, drawAs, null).map((o) => o.value);
      assert.deepEqual(values, ["container"], `${subject} :drawAs "container"`);
    }
  });
});
