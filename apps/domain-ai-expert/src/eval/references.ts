// Checks a golden set against an ontology with the reasoner alone, without Claude (spec 0010, FR-12):
// every requiredIris and forbiddenCitations entry names an element of the ontology, and each item's
// reference hypotheses give its expected verdicts through check_statement.
import { parseOntology, type Ontology } from "../graph/index.ts";
import { reason } from "../reasoner/index.ts";
import { createEvidence, runTool, type Evidence, type ToolScope } from "../tools/index.ts";
import type { GoldenItem } from "./golden.ts";

export interface ReferenceResult {
  id: string;
  pass: boolean;
  reasons: string[];
}

/** Every element, at every level, technical ones included. */
const FULL_SCOPE: ToolScope = { level: 3, showTechnical: true, named: new Set() };

function missingIris(item: GoldenItem, ontology: Ontology): string[] {
  const expand = (name: string) => (name.startsWith(":") ? (ontology.prefixes[""] ?? "") + name.slice(1) : name);
  return [...item.requiredIris, ...item.forbiddenCitations].filter((name) => !ontology.elements.has(expand(name))).map((name) => `no element ${name}`);
}

function verdictMismatch(item: GoldenItem, evidence: Evidence): string[] {
  if (!item.reference || !item.expect) return [];
  const run = runTool(evidence, FULL_SCOPE, "check_statement", { parts: item.reference.map((r, n) => ({ text: `part ${n + 1}`, ...r })) });
  if (!run.ok) return [`check_statement: ${run.error}`];
  const result = run.output as { overall: string; parts: { verdict: string }[] };
  const parts = result.parts.map((p) => p.verdict);
  const same = result.overall === item.expect.overall && parts.join() === item.expect.parts.join();
  return same ? [] : [`verdict ${result.overall} [${parts.join(", ")}], expected ${item.expect.overall} [${item.expect.parts.join(", ")}]`];
}

export function checkReferences(items: GoldenItem[], ontologyText: string): { ok: true; results: ReferenceResult[] } | { ok: false; error: string } {
  const parsed = parseOntology(ontologyText);
  if (!parsed.ok) return { ok: false, error: `line ${parsed.error.line}: ${parsed.error.message}` };
  const evidence = createEvidence(parsed.ontology, reason(parsed.ontology.store));
  const results = items.map((item) => {
    const reasons = [...missingIris(item, parsed.ontology), ...verdictMismatch(item, evidence)];
    return { id: item.id, pass: reasons.length === 0, reasons };
  });
  return { ok: true, results };
}
