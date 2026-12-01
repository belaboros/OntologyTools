// Turtle text -> drawable graph with details and source ranges, or a parse error (FR-4 - FR-9,
// FR-21, FR-22), element levels (spec 0002 FR-1) and drawAs frame-link candidates (spec 0006). Each extraction step lives in its own module.
import type { DiagramGraph } from "../model/index.ts";
import { addExternalNodes, startBuild } from "./build.ts";
import { addClasses } from "./classes.ts";
import { collectDetails } from "./details.ts";
import { markFrameLinks } from "./draw-as.ts";
import { addIndividuals } from "./individuals.ts";
import { addPropertyEdges } from "./properties.ts";
import { addClassRestrictions } from "./restrictions.ts";
import { parseTurtle, type ParseError } from "./parse.ts";
import { highlight } from "./highlight.ts";
import { applyLevels, collectLevels } from "./levels.ts";
import { buildSourceMap } from "./sourcemap.ts";
import { TripleIndex } from "./triples.ts";

export type ReadResult = { ok: true; graph: DiagramGraph } | { ok: false; error: ParseError };

const byKey = <T extends { key: string }>(a: T, b: T) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

export function readOntology(text: string): ReadResult {
  const parsed = parseTurtle(text);
  if (!parsed.ok) return parsed;
  const build = startBuild(new TripleIndex(parsed.quads), parsed.prefixes);
  addClasses(build);
  const undrawnProperties = addPropertyEdges(build);
  addClassRestrictions(build);
  addIndividuals(build);
  addExternalNodes(build);
  markFrameLinks(build);
  const levels = collectLevels(build);
  applyLevels(build, levels);
  const { details, ontology } = collectDetails(build);
  const sourceMap = buildSourceMap(text);
  return {
    ok: true,
    graph: {
      nodes: [...build.nodes.values()].sort(byKey),
      edges: [...build.edges.values()].sort(byKey),
      ontology: { ...ontology, undrawnProperties },
      details,
      ranges: sourceMap.ranges,
      lineIndex: sourceMap.lineIndex,
      highlight: highlight(text),
      levels,
    },
  };
}
