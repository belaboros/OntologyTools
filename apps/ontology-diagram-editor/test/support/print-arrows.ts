// Prints the arrows the editor draws for one object property at each level, as JSON (spec 0017 FR-6):
//   node apps/ontology-diagram-editor/test/support/print-arrows.ts <file.ttl> <property IRI>
// The caller names the file and the property, so the app knows no particular ontology (root ADR-1022).
// Started as a child process by tools/ontology/uses-platform-service.test.mjs.
import fs from "node:fs";
import { LEVELS, visibleGraph, type DiagramGraph, type Level } from "../../src/model/index.ts";
import { readOntology } from "../../src/reader/index.ts";

function readGraph(file: string): DiagramGraph {
  const result = readOntology(fs.readFileSync(file, "utf8"));
  if (!result.ok) throw new Error(`${file}: ${JSON.stringify(result.error)}`);
  return result.graph;
}

function arrowsAt(graph: DiagramGraph, level: Level, property: string) {
  return visibleGraph(graph, level)
    .edges.filter((e) => e.kind === "property" && e.definedBy === property)
    .map(({ source, label, target }) => ({ source, label, target }));
}

try {
  const [file, property] = process.argv.slice(2);
  if (!file || !property) throw new Error("usage: print-arrows.ts <file.ttl> <property IRI>");
  const graph = readGraph(file);
  console.log(JSON.stringify(Object.fromEntries(LEVELS.map(({ level }) => [level, arrowsAt(graph, level, property)]))));
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
