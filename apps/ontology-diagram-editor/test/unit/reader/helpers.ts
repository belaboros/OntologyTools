import { readFileSync } from "node:fs";
import type { DiagramGraph } from "../../../src/model/index.ts";
import { readOntology } from "../../../src/reader/index.ts";

export const ACME = "http://analytical.platform.acme.org#";
export const RDFS_SUBCLASS = "http://www.w3.org/2000/01/rdf-schema#subClassOf";
export const RDF_TYPE = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";

export function fixtureText(name: string): string {
  return readFileSync(new URL(`../../fixtures/${name}`, import.meta.url), "utf8");
}

export function readFixture(name: string): DiagramGraph {
  return readText(fixtureText(name));
}

export function readText(text: string): DiagramGraph {
  const result = readOntology(text);
  if (!result.ok) throw new Error(`parse failed: ${result.error.message}`);
  return result.graph;
}

export function node(graph: DiagramGraph, iri: string) {
  return graph.nodes.find((n) => n.key === iri);
}

export function edgesBetween(graph: DiagramGraph, source: string, target: string) {
  return graph.edges.filter((e) => e.source === source && e.target === target);
}
