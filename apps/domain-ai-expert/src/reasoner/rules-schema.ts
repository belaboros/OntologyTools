// RDFS and OWL 2 RL schema and class-axiom rules (W3C OWL 2 RL names), FR-3.
import { OWL, RDF_TYPE, RDFS } from "../graph/index.ts";
import { patternRule } from "./pattern.ts";
import type { Rule } from "./types.ts";

const SCO = RDFS.subClassOf;
const SPO = RDFS.subPropertyOf;
const EQC = OWL.equivalentClass;
const EQP = OWL.equivalentProperty;

export const SCHEMA_RULES: Rule[] = [
  patternRule({ name: "scm-sco", premises: [["?c1", SCO, "?c2"], ["?c2", SCO, "?c3"]], conclusions: [["?c1", SCO, "?c3"]] }),
  patternRule({ name: "scm-spo", premises: [["?p1", SPO, "?p2"], ["?p2", SPO, "?p3"]], conclusions: [["?p1", SPO, "?p3"]] }),
  patternRule({ name: "scm-eqc1", premises: [["?c1", EQC, "?c2"]], conclusions: [["?c1", SCO, "?c2"], ["?c2", SCO, "?c1"]] }),
  patternRule({ name: "scm-eqc2", premises: [["?c1", SCO, "?c2"], ["?c2", SCO, "?c1"]], conclusions: [["?c1", EQC, "?c2"]] }),
  patternRule({ name: "scm-eqp1", premises: [["?p1", EQP, "?p2"]], conclusions: [["?p1", SPO, "?p2"], ["?p2", SPO, "?p1"]] }),
  patternRule({ name: "scm-eqp2", premises: [["?p1", SPO, "?p2"], ["?p2", SPO, "?p1"]], conclusions: [["?p1", EQP, "?p2"]] }),
  patternRule({ name: "scm-dom1", premises: [["?p", RDFS.domain, "?c1"], ["?c1", SCO, "?c2"]], conclusions: [["?p", RDFS.domain, "?c2"]] }),
  patternRule({ name: "scm-dom2", premises: [["?p2", RDFS.domain, "?c"], ["?p1", SPO, "?p2"]], conclusions: [["?p1", RDFS.domain, "?c"]] }),
  patternRule({ name: "scm-rng1", premises: [["?p", RDFS.range, "?c1"], ["?c1", SCO, "?c2"]], conclusions: [["?p", RDFS.range, "?c2"]] }),
  patternRule({ name: "scm-rng2", premises: [["?p2", RDFS.range, "?c"], ["?p1", SPO, "?p2"]], conclusions: [["?p1", RDFS.range, "?c"]] }),
  patternRule({ name: "cax-sco", premises: [["?c1", SCO, "?c2"], ["?x", RDF_TYPE, "?c1"]], conclusions: [["?x", RDF_TYPE, "?c2"]] }),
  patternRule({ name: "cax-eqc1", premises: [["?c1", EQC, "?c2"], ["?x", RDF_TYPE, "?c1"]], conclusions: [["?x", RDF_TYPE, "?c2"]] }),
  patternRule({ name: "cax-eqc2", premises: [["?c1", EQC, "?c2"], ["?x", RDF_TYPE, "?c2"]], conclusions: [["?x", RDF_TYPE, "?c1"]] }),
  patternRule({ name: "prp-dom", premises: [["?p", RDFS.domain, "?c"], ["?x", "?p", "?y"]], conclusions: [["?x", RDF_TYPE, "?c"]] }),
  patternRule({ name: "prp-rng", premises: [["?p", RDFS.range, "?c"], ["?x", "?p", "?y"]], conclusions: [["?y", RDF_TYPE, "?c"]] }),
  patternRule({ name: "prp-spo1", premises: [["?p1", SPO, "?p2"], ["?x", "?p1", "?y"]], conclusions: [["?x", "?p2", "?y"]] }),
];
