// Ontology text + optional layout-file text -> a ready diagram document with a merge report
// (FR-16, FR-18, FR-22). Reload uses the in-memory layout instead of the file (FR-19).
import type { DiagramGraph, Layout } from "../model/index.ts";
import { readOntology, type ParseError } from "../reader/index.ts";
import type { DesignGuide } from "../guide/index.ts";
import { autoLayout, type ElkLike, type TextMeasurer } from "../autolayout/index.ts";
import { parseLayout } from "./layout-file.ts";
import { mergeLayout } from "./merge.ts";

export interface LoadReport {
  /** Nodes plus edges that had no saved layout entry. */
  added: number;
  /** Saved nodes plus edges that are no longer in the ontology. */
  removed: number;
  /** Why the layout file was ignored, if it was. */
  layoutProblem?: string;
}

export interface DiagramDocument {
  graph: DiagramGraph;
  layout: Layout;
  report: LoadReport;
}

export type LoadResult = DiagramDocument | { parseError: ParseError };

export interface LoadOptions {
  /** The design guide: box sizes, spacing and line shape (spec 0007). */
  guide: DesignGuide;
  measure: TextMeasurer;
  elk?: ElkLike;
}

function layoutOptions(options: LoadOptions) {
  const base = { guide: options.guide, measure: options.measure };
  return options.elk ? { ...base, elk: options.elk } : base;
}

export async function load(ttlText: string, layoutText: string | undefined, options: LoadOptions): Promise<LoadResult> {
  const read = readOntology(ttlText);
  if (!read.ok) return { parseError: read.error };
  const graph = read.graph;
  if (layoutText === undefined) return { graph, layout: await autoLayout(graph, layoutOptions(options)), report: { added: 0, removed: 0 } };
  const parsed = parseLayout(layoutText);
  if (!parsed.ok) {
    const layout = await autoLayout(graph, layoutOptions(options));
    return { graph, layout, report: { added: 0, removed: 0, layoutProblem: parsed.problem } };
  }
  const merged = mergeLayout(graph, parsed.layout, options);
  return { graph, layout: merged.layout, report: { added: merged.added, removed: merged.removed } };
}

export async function reload(ttlText: string, current: Layout, options: LoadOptions): Promise<LoadResult> {
  const read = readOntology(ttlText);
  if (!read.ok) return { parseError: read.error };
  const merged = mergeLayout(read.graph, current, options);
  return { graph: read.graph, layout: merged.layout, report: { added: merged.added, removed: merged.removed } };
}
