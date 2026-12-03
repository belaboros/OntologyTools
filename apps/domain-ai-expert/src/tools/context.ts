// What every tool works on: the loaded ontology with its reasoning, and the scope of one chat turn
// (teacher level, "show technical", the elements the user named in the message).
import { levelOf, type Ontology } from "../graph/index.ts";
import type { Reasoning } from "../reasoner/index.ts";

export interface Evidence {
  ontology: Ontology;
  reasoning: Reasoning;
}

export interface ToolScope {
  /** Teacher level 1-3 (FR-14). */
  level: number;
  /** Include level-4 (technical) elements. */
  showTechnical: boolean;
  /** Elements the user named in the current message; exempt from the level filter. */
  named: ReadonlySet<string>;
}

export function createEvidence(ontology: Ontology, reasoning: Reasoning): Evidence {
  return { ontology, reasoning };
}

/** Whether an element may be returned to the model under this scope (FR-14). */
export function allowedElement(evidence: Evidence, scope: ToolScope, iri: string): boolean {
  if (scope.named.has(iri)) return true;
  const level = levelOf(evidence.ontology, iri);
  if (level >= 4) return scope.showTechnical;
  return level <= scope.level;
}

/** Chains go into tool results only when the scope shows technical detail (plan 0008, AC-13). */
export function includeChains(scope: ToolScope): boolean {
  return scope.showTechnical;
}
